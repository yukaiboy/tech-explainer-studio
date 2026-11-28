"""
五大來源即時解析與智慧降級引擎：
1. URL 網頁：trafilatura + BeautifulSoup 擷取乾淨 Markdown，動態網頁字數過少時自動標記交由 Antigravity 補讀
2. YouTube 連結：oEmbed 取得標題＋youtube-transcript-api 抓字幕；無 CC 字幕時自動呼叫本機 gemini CLI 解析影片重點
3. 本地文件：支援 .md / .txt / .pdf (pypdf) / .docx (python-docx)，保留原檔路徑供多模態讀取
4. 純文字／逐字稿：直接建立結構化文字來源卡並預估口播長度
5. 圖片／螢幕截圖：儲存原圖並保留絕對路徑供 Antigravity 多模態讀取
"""

from __future__ import annotations

import asyncio
import io
import json
import os
import re
import subprocess
import time
import uuid
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx
import trafilatura
from bs4 import BeautifulSoup
from docx import Document as DocxDocument
from pypdf import PdfReader
from youtube_transcript_api import YouTubeTranscriptApi


YOUTUBE_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "www.youtu.be",
}


def extract_youtube_id(url: str) -> str | None:
    try:
        parsed = urlparse(url.strip())
        host = (parsed.hostname or "").lower()
        if host not in YOUTUBE_HOSTS:
            return None
        if "youtu.be" in host:
            vid = parsed.path.lstrip("/").split("/")[0]
            return vid or None
        if parsed.path.startswith("/watch"):
            qs = parse_qs(parsed.query)
            return (qs.get("v") or [None])[0]
        for prefix in ("/shorts/", "/embed/", "/live/"):
            if parsed.path.startswith(prefix):
                vid = parsed.path[len(prefix) :].split("/")[0]
                return vid or None
    except Exception:
        return None
    return None


def is_youtube_url(url: str) -> bool:
    return extract_youtube_id(url) is not None


def _estimate_speak_sec(char_count: int) -> int:
    return max(1, round(char_count / 4.3))


def _fetch_youtube_transcript_sync(video_id: str) -> tuple[str, str]:
    """回傳 (transcript_text, lang_label)"""
    preferred_langs = ["zh-TW", "zh-Hant", "zh", "zh-Hans", "en", "en-US", "ja"]
    ytt = YouTubeTranscriptApi()

    # 相容 youtube-transcript-api 1.x 與舊版介面
    if hasattr(ytt, "list"):
        transcript_list = ytt.list(video_id)
        chosen = None
        try:
            chosen = transcript_list.find_manually_created_transcript(preferred_langs)
        except Exception:
            try:
                chosen = transcript_list.find_generated_transcript(preferred_langs)
            except Exception:
                for tr in transcript_list:
                    chosen = tr
                    break
        if chosen is not None:
            fetched = chosen.fetch()
            lines: list[str] = []
            for item in fetched:
                txt = (
                    item.text
                    if hasattr(item, "text")
                    else item.get("text", "")  # type: ignore[union-attr]
                )
                cleaned = txt.strip()
                if cleaned:
                    lines.append(cleaned)
            return "\n".join(lines), getattr(chosen, "language", "auto")

    if hasattr(YouTubeTranscriptApi, "get_transcript"):
        raw = YouTubeTranscriptApi.get_transcript(video_id, languages=preferred_langs)  # type: ignore[attr-defined]
        lines = [seg.get("text", "").strip() for seg in raw if seg.get("text")]
        return "\n".join(lines), "auto"

    raise RuntimeError("找不到可用的 CC 或自動字幕")


async def _fallback_gemini_youtube_summary(url: str, title: str) -> str | None:
    """無 CC 字幕時呼叫本機已安裝的 Gemini CLI 萃取影片結構化重點"""
    prompt = (
        f"請觀看並解析這部 YouTube 影片（{url}），使用繁體中文（台灣用語）整理出：\n"
        "1. 核心主題與痛點\n"
        "2. 關鍵技術概念、架構或步驟拆解\n"
        "3. 重要結論與數據亮點\n"
        "請直接輸出結構化 Markdown 筆記，不要加寒暄。"
    )

    def _run_cli() -> str | None:
        gemini_cmd = "gemini.cmd" if os.name == "nt" else "gemini"
        try:
            proc = subprocess.run(
                [gemini_cmd, "-p", prompt],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=75,
            )
            out = (proc.stdout or "").strip()
            if proc.returncode == 0 and len(out) >= 80:
                return out
        except Exception:
            return None
        return None

    return await asyncio.to_thread(_run_cli)


async def ingest_youtube(url: str, source_dir: str) -> dict[str, Any]:
    video_id = extract_youtube_id(url)
    if not video_id:
        raise ValueError("無法解析 YouTube 影片 ID")

    os.makedirs(source_dir, exist_ok=True)
    title = f"YouTube 影片 ({video_id})"
    author = ""

    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
        try:
            oembed = await client.get(
                "https://www.youtube.com/oembed",
                params={"url": f"https://www.youtube.com/watch?v={video_id}", "format": "json"},
            )
            if oembed.status_code == 200:
                data = oembed.json()
                title = data.get("title") or title
                author = data.get("author_name") or ""
        except Exception:
            pass

    status = "ready"
    warning = ""
    needs_agent_fetch = False
    extraction_method = "youtube-cc"

    try:
        transcript_text, lang_label = await asyncio.to_thread(
            _fetch_youtube_transcript_sync, video_id
        )
        header = f"# {title}\n- 頻道：{author or '未知'}\n- 連結：{url}\n- 字幕語系：{lang_label}\n\n"
        content = header + transcript_text
    except Exception:
        # 智慧降級：嘗試本機 Gemini CLI 直接解析影片連結
        gemini_notes = await _fallback_gemini_youtube_summary(url, title)
        if gemini_notes:
            extraction_method = "gemini-cli-fallback"
            warning = "此影片無公開 CC 字幕，已自動透過本機 Gemini CLI 萃取影片重點大綱"
            content = (
                f"# {title}\n- 頻道：{author or '未知'}\n- 連結：{url}\n"
                "- 解析方式：Gemini CLI 無字幕智慧摘要\n\n"
                + gemini_notes
            )
        else:
            status = "partial"
            needs_agent_fetch = True
            extraction_method = "metadata-only"
            warning = "此影片無公開 CC 字幕，已記錄連結交由 Antigravity 代理補讀（亦可點開卡片手動補貼重點）"
            content = (
                f"# {title}\n- 頻道：{author or '未知'}\n- 連結：{url}\n\n"
                "（此 YouTube 影片未開啟公開 CC 字幕，請參考連結或手動補充摘要）"
            )

    md_path = os.path.join(source_dir, "extracted.md")
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(content)

    return {
        "kind": "youtube",
        "title": title,
        "url": url,
        "videoId": video_id,
        "thumbnailUrl": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
        "status": status,
        "warning": warning,
        "extractionMethod": extraction_method,
        "needsAgentFetch": needs_agent_fetch,
        "charCount": len(content),
        "estimatedSec": _estimate_speak_sec(len(content)),
        "content": content,
        "extractedPath": md_path,
    }


async def ingest_webpage(url: str, source_dir: str) -> dict[str, Any]:
    os.makedirs(source_dir, exist_ok=True)
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    }

    html = ""
    fetch_err = ""
    async with httpx.AsyncClient(
        timeout=18.0, follow_redirects=True, headers=headers
    ) as client:
        try:
            resp = await client.get(url)
            resp.raise_for_status()
            html = resp.text
        except Exception as exc:
            fetch_err = str(exc)

    title = urlparse(url).hostname or url
    extracted_body = ""

    if html:
        soup = BeautifulSoup(html, "html.parser")
        if soup.title and soup.title.string:
            title = soup.title.string.strip()

        extracted_body = (
            trafilatura.extract(
                html,
                url=url,
                output_format="markdown",
                include_links=False,
                include_tables=True,
            )
            or ""
        ).strip()

        if len(extracted_body) < 120:
            # BeautifulSoup 純文字備援
            for tag in soup(["script", "style", "noscript", "svg", "footer", "nav"]):
                tag.decompose()
            fallback_text = re.sub(r"\n{3,}", "\n\n", soup.get_text("\n", strip=True))
            if len(fallback_text) > len(extracted_body):
                extracted_body = fallback_text

    status = "ready"
    warning = ""
    needs_agent_fetch = False

    if not extracted_body or len(extracted_body) < 120:
        status = "partial"
        needs_agent_fetch = True
        if fetch_err:
            warning = f"網頁直接抓取受限（{fetch_err[:60]}），已標記交由 Antigravity 代理補讀，亦可點開補貼內文"
        else:
            warning = "此網頁可能需動態 JS 渲染，擷取內文較短；送出時將一併交由 Antigravity 代理補讀"

    content = f"# {title}\n- 原始網址：{url}\n\n{extracted_body or '（待代理動態讀取或手動補充）'}"
    md_path = os.path.join(source_dir, "extracted.md")
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(content)

    return {
        "kind": "url",
        "title": title,
        "url": url,
        "status": status,
        "warning": warning,
        "extractionMethod": "trafilatura",
        "needsAgentFetch": needs_agent_fetch,
        "charCount": len(extracted_body),
        "estimatedSec": _estimate_speak_sec(len(extracted_body)),
        "content": content,
        "extractedPath": md_path,
    }


def _decode_bytes_fallback(raw: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "cp950", "gb18030", "latin-1"):
        try:
            return raw.decode(enc)
        except Exception:
            continue
    return raw.decode("utf-8", errors="replace")


async def ingest_uploaded_file(
    filename: str,
    raw_bytes: bytes,
    source_dir: str,
    note: str = "",
) -> dict[str, Any]:
    os.makedirs(source_dir, exist_ok=True)
    safe_name = re.sub(r'[<>:"/\\|?*]+', "_", os.path.basename(filename)) or "upload.bin"
    raw_path = os.path.join(source_dir, safe_name)
    with open(raw_path, "wb") as f:
        f.write(raw_bytes)

    ext = os.path.splitext(safe_name)[1].lower()
    image_exts = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg"}

    if ext in image_exts:
        desc = note.strip() or f"圖片素材：{safe_name}（由 Antigravity 多模態視覺直接讀取畫面架構與細節）"
        md_path = os.path.join(source_dir, "extracted.md")
        with open(md_path, "w", encoding="utf-8") as mf:
            mf.write(f"# 圖片素材：{safe_name}\n- 檔案路徑：{raw_path}\n\n{desc}\n")
        return {
            "kind": "image",
            "title": safe_name,
            "filename": safe_name,
            "status": "ready",
            "warning": "",
            "extractionMethod": "multimodal-image",
            "needsAgentFetch": False,
            "keepOriginalForMultimodal": True,
            "originalPath": raw_path,
            "extractedPath": md_path,
            "charCount": len(desc),
            "estimatedSec": 15,
            "content": desc,
        }

    extracted_text = ""
    warning = ""
    keep_multimodal = False

    if ext == ".pdf":
        keep_multimodal = True

        def _parse_pdf() -> str:
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = []
            for idx, page in enumerate(reader.pages, start=1):
                txt = (page.extract_text() or "").strip()
                if txt:
                    pages.append(f"## 第 {idx} 頁\n{txt}")
            return "\n\n".join(pages)

        extracted_text = await asyncio.to_thread(_parse_pdf)
        if len(extracted_text.strip()) < 40:
            warning = "此 PDF 為圖片／掃描排版，已完整保留原始 PDF 供 Antigravity 多模態直讀"
            extracted_text = "（圖像型／簡報型 PDF，請直接讀取原始 PDF 檔案視覺內容）"

    elif ext == ".docx":
        def _parse_docx() -> str:
            doc = DocxDocument(io.BytesIO(raw_bytes))
            blocks = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    cells = [c.text.strip().replace("\n", " ") for c in row.cells]
                    if any(cells):
                        blocks.append(" | ".join(cells))
            return "\n\n".join(blocks)

        extracted_text = await asyncio.to_thread(_parse_docx)

    else:
        extracted_text = _decode_bytes_fallback(raw_bytes).strip()

    content = f"# 文件：{safe_name}\n"
    if note.strip():
        content += f"- 備註：{note.strip()}\n"
    content += f"\n{extracted_text}"

    md_path = os.path.join(source_dir, "extracted.md")
    with open(md_path, "w", encoding="utf-8") as mf:
        mf.write(content)

    return {
        "kind": "file",
        "title": safe_name,
        "filename": safe_name,
        "status": "ready",
        "warning": warning,
        "extractionMethod": f"file-{ext.lstrip('.') or 'text'}",
        "needsAgentFetch": False,
        "keepOriginalForMultimodal": keep_multimodal,
        "originalPath": raw_path,
        "extractedPath": md_path,
        "charCount": len(extracted_text),
        "estimatedSec": _estimate_speak_sec(len(extracted_text)),
        "content": content,
    }


def ingest_plain_text(title: str, text: str, source_dir: str) -> dict[str, Any]:
    os.makedirs(source_dir, exist_ok=True)
    clean_text = text.strip()
    auto_title = title.strip()
    if not auto_title:
        first_line = clean_text.splitlines()[0].strip("# ").strip() if clean_text else "文字素材"
        auto_title = (first_line[:28] + "…") if len(first_line) > 28 else (first_line or "文字素材")

    md_path = os.path.join(source_dir, "extracted.md")
    with open(md_path, "w", encoding="utf-8") as mf:
        mf.write(f"# {auto_title}\n\n{clean_text}\n")

    return {
        "kind": "text",
        "title": auto_title,
        "status": "ready",
        "warning": "",
        "extractionMethod": "plain-text",
        "needsAgentFetch": False,
        "keepOriginalForMultimodal": False,
        "extractedPath": md_path,
        "charCount": len(clean_text),
        "estimatedSec": _estimate_speak_sec(len(clean_text)),
        "content": clean_text,
    }


def make_source_record(payload: dict[str, Any], source_id: str | None = None) -> dict[str, Any]:
    sid = source_id or f"src-{uuid.uuid4().hex[:8]}"
    return {
        "id": sid,
        "enabled": True,
        "createdAt": int(time.time() * 1000),
        **payload,
    }
