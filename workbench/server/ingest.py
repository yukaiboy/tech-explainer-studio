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
import base64
import io
import json
import logging
import os
import re
import shutil
import subprocess
import time
import uuid
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx
import trafilatura
from bs4 import BeautifulSoup
from docx import Document as DocxDocument
from pypdf import PdfReader
from youtube_transcript_api import YouTubeTranscriptApi

logger = logging.getLogger(__name__)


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


def _parse_webpage_html(html: str, url: str, default_title: str) -> tuple[str, str]:
    """在背景執行緒執行同步的 BeautifulSoup / trafilatura 解析，避免阻塞 event loop"""
    title = default_title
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
        for tag in soup(["script", "style", "noscript", "svg", "footer", "nav"]):
            tag.decompose()
        fallback_text = re.sub(r"\n{3,}", "\n\n", soup.get_text("\n", strip=True))
        if len(fallback_text) > len(extracted_body):
            extracted_body = fallback_text

    return title, extracted_body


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
            logger.warning("抓取網頁 %s 失敗: %s", url, exc)

    title = urlparse(url).hostname or url
    extracted_body = ""

    if html:
        title, extracted_body = await asyncio.to_thread(_parse_webpage_html, html, url, title)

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


def _parse_html_bytes(raw_bytes: bytes) -> str:
    """從本地 HTML 檔去除 script/style/svg 雜訊，乾淨萃取標題、段落、程式碼與表格"""
    raw_html = _decode_bytes_fallback(raw_bytes)
    soup = BeautifulSoup(raw_html, "html.parser")
    page_title = soup.title.get_text(" ", strip=True) if soup.title else ""

    for tag in soup(["script", "style", "noscript", "template", "iframe"]):
        tag.decompose()

    # 保留有意義的圖片 alt 說明文字，避免文字脈絡斷裂
    for img in soup.find_all("img"):
        alt = (img.get("alt") or img.get("title") or "").strip()
        if alt and len(alt) >= 2:
            img.replace_with(f"\n[圖片：{alt}]\n")

    # 將表格轉為易讀的 Markdown/管線列，避免儲存格文字黏在一起
    for table in soup.find_all("table"):
        row_lines: list[str] = []
        for tr in table.find_all("tr"):
            cells = [
                " ".join(td.get_text(" ", strip=True).split())
                for td in tr.find_all(["th", "td"])
            ]
            if any(cells):
                row_lines.append(" | ".join(cells))
        if row_lines:
            table.replace_with("\n" + "\n".join(row_lines) + "\n")

    root = soup.body or soup
    raw_text = root.get_text("\n", strip=True)
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    body = "\n".join(lines)
    if page_title and page_title not in body[:120]:
        return f"## {page_title}\n\n{body}"
    return body


_MIME_TO_EXT = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/bmp": ".bmp",
}
_RASTER_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}


def _natural_sort_key(text: str) -> list[Any]:
    return [int(tok) if tok.isdigit() else tok.lower() for tok in re.split(r"(\d+)", text)]


def _find_headless_browser() -> str | None:
    """尋找本機可用的 Chrome / Edge 執行檔（供 HTML 整頁視覺截圖使用）"""
    candidates = [
        shutil.which("chrome"),
        shutil.which("google-chrome"),
        shutil.which("msedge"),
        shutil.which("chromium"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return None


def _render_html_screenshot_sync(html_path: str, out_png_path: str) -> bool:
    """使用本機無頭瀏覽器將本地 HTML 檔渲染為 1440×1080 PNG 視覺截圖"""
    browser = _find_headless_browser()
    if not browser:
        return False

    file_url = Path(os.path.abspath(html_path)).as_uri()
    os.makedirs(os.path.dirname(out_png_path), exist_ok=True)

    for headless_flag in ("--headless=new", "--headless"):
        try:
            if os.path.exists(out_png_path):
                os.remove(out_png_path)
            cmd = [
                browser,
                headless_flag,
                "--disable-gpu",
                "--no-sandbox",
                "--hide-scrollbars",
                "--disable-extensions",
                "--window-size=1440,1080",
                "--virtual-time-budget=2500",
                f"--screenshot={out_png_path}",
                file_url,
            ]
            subprocess.run(
                cmd,
                capture_output=True,
                timeout=20,
                check=False,
            )
            if os.path.isfile(out_png_path) and os.path.getsize(out_png_path) >= 4096:
                return True
        except Exception:
            continue
    return False


async def _extract_html_images(
    raw_bytes: bytes,
    html_path: str,
    media_dir: str,
    max_images: int = 8,
) -> list[dict[str, Any]]:
    """
    從本地 HTML 檔擷取視覺素材：
    1. 整頁無頭渲染截圖（捕捉 CSS 排版、SVG 圖表、Canvas 與設計稿視覺）
    2. <img src="data:image/...;base64,..."> 內嵌圖片
    3. <img src="https://..."> 外部圖片（自動下載並過濾極小追蹤像素）
    """
    os.makedirs(media_dir, exist_ok=True)
    extracted: list[dict[str, Any]] = []

    # 1. 整頁視覺截圖（放在第 1 張，讓 AI 先看完整版面設計）
    screenshot_name = "html_page_preview.png"
    screenshot_path = os.path.join(media_dir, screenshot_name)
    ok_shot = await asyncio.to_thread(
        _render_html_screenshot_sync, html_path, screenshot_path
    )
    if ok_shot:
        extracted.append({
            "filename": screenshot_name,
            "path": screenshot_path,
            "label": "HTML 整頁視覺截圖",
            "kind": "screenshot",
        })

    # 2. 掃描 <img> 標籤（Base64 內嵌圖 & 外部 HTTP 圖片）
    raw_html = _decode_bytes_fallback(raw_bytes)
    soup = BeautifulSoup(raw_html, "html.parser")
    remote_candidates: list[tuple[str, str]] = []
    seen_srcs: set[str] = set()
    img_idx = 1

    for img in soup.find_all("img"):
        if len(extracted) >= max_images:
            break
        src = (img.get("src") or "").strip()
        if not src or src in seen_srcs:
            continue
        seen_srcs.add(src)
        alt = (img.get("alt") or img.get("title") or "").strip()[:60]

        # Base64 Data URI 內嵌圖
        m_data = re.match(
            r"^data:(image/(?:png|jpeg|jpg|webp|gif|bmp));base64,(.+)$",
            src,
            flags=re.IGNORECASE | re.DOTALL,
        )
        if m_data:
            mime = m_data.group(1).lower()
            b64_payload = re.sub(r"\s+", "", m_data.group(2))
            ext = _MIME_TO_EXT.get(mime, ".png")
            try:
                img_bytes = base64.b64decode(b64_payload, validate=False)
            except Exception:
                continue
            # 略過小於 2KB 的 1x1 像素或極小 icon，單張上限 10MB
            if len(img_bytes) < 2048 or len(img_bytes) > 10 * 1024 * 1024:
                continue
            fname = f"html_img_{img_idx:02d}{ext}"
            out_path = os.path.join(media_dir, fname)
            with open(out_path, "wb") as f:
                f.write(img_bytes)
            extracted.append({
                "filename": fname,
                "path": out_path,
                "label": alt or f"HTML 內嵌圖片 #{img_idx}",
                "kind": "embedded",
            })
            img_idx += 1
        elif src.startswith(("http://", "https://")):
            lower_url = src.lower().split("?")[0]
            if lower_url.endswith((".ico", ".svg")):
                continue
            remote_candidates.append((src, alt))

    # 3. 真正並發下載外部圖片（Semaphore 控管並發，補滿至 max_images）
    remaining = max_images - len(extracted)
    if remaining > 0 and remote_candidates:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            )
        }
        sem = asyncio.Semaphore(4)

        async def _download_one(
            client: httpx.AsyncClient, url: str, alt: str
        ) -> tuple[str, bytes, str] | None:
            async with sem:
                try:
                    resp = await client.get(url)
                    if resp.status_code != 200:
                        return None
                    ctype = (resp.headers.get("content-type") or "").split(";")[0].strip().lower()
                    ext = _MIME_TO_EXT.get(ctype)
                    if not ext:
                        url_ext = os.path.splitext(urlparse(url).path)[1].lower()
                        if url_ext in _RASTER_EXTS:
                            ext = url_ext
                        else:
                            return None
                    data = resp.content
                    if len(data) < 3072 or len(data) > 10 * 1024 * 1024:
                        return None
                    return ext, data, alt
                except Exception as exc:
                    logger.debug("下載 HTML 外部圖片 %s 失敗: %s", url, exc)
                    return None

        async with httpx.AsyncClient(
            timeout=8.0, follow_redirects=True, headers=headers
        ) as client:
            results = await asyncio.gather(
                *(_download_one(client, url, alt) for url, alt in remote_candidates[: remaining + 4])
            )
            for res in results:
                if len(extracted) >= max_images:
                    break
                if res is None:
                    continue
                ext, data, alt = res
                fname = f"html_img_{img_idx:02d}{ext}"
                out_path = os.path.join(media_dir, fname)
                with open(out_path, "wb") as f:
                    f.write(data)
                extracted.append({
                    "filename": fname,
                    "path": out_path,
                    "label": alt or f"HTML 外部圖片 #{img_idx}",
                    "kind": "remote",
                })
                img_idx += 1

    return extracted


def _extract_office_media_images(
    raw_bytes: bytes,
    media_dir: str,
    media_prefix: str,
    doc_label: str,
    max_images: int = 8,
) -> list[dict[str, Any]]:
    """從 DOCX (word/media/) 或 PPTX (ppt/media/) ZIP 壓縮包萃取內嵌點陣圖片"""
    extracted: list[dict[str, Any]] = []
    try:
        with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
            media_entries = [
                name
                for name in zf.namelist()
                if name.startswith(media_prefix)
                and os.path.splitext(name)[1].lower() in _RASTER_EXTS
            ]
            media_entries.sort(key=_natural_sort_key)

            if not media_entries:
                return []

            os.makedirs(media_dir, exist_ok=True)
            img_idx = 1
            for entry in media_entries:
                if len(extracted) >= max_images:
                    break
                try:
                    data = zf.read(entry)
                except Exception:
                    continue
                # 跳過小於 3KB 的裝飾小圖示／分隔線，單張上限 10MB
                if len(data) < 3072 or len(data) > 10 * 1024 * 1024:
                    continue
                orig_base = os.path.basename(entry)
                ext = os.path.splitext(orig_base)[1].lower() or ".png"
                fname = f"{doc_label.lower()}_img_{img_idx:02d}{ext}"
                out_path = os.path.join(media_dir, fname)
                with open(out_path, "wb") as f:
                    f.write(data)
                extracted.append({
                    "filename": fname,
                    "path": out_path,
                    "label": f"{doc_label} 內嵌圖 #{img_idx} ({orig_base})",
                    "kind": "embedded",
                })
                img_idx += 1
    except Exception:
        return extracted
    return extracted


def _extract_xml_paragraphs(xml_bytes: bytes) -> list[str]:
    """從 PPTX Slide / Notes XML 萃取段落與表格文字（不重複抓取表格儲存格）"""
    root = ET.fromstring(xml_bytes)
    a_ns = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
    blocks: list[str] = []

    table_elems: set[ET.Element] = set()
    for tbl in root.iter(f"{a_ns}tbl"):
        for desc in tbl.iter():
            table_elems.add(desc)
        for tr in tbl.findall(f"{a_ns}tr"):
            row_cells: list[str] = []
            for tc in tr.findall(f"{a_ns}tc"):
                cell_txt = " ".join(
                    t.text.strip()
                    for t in tc.iter(f"{a_ns}t")
                    if t.text and t.text.strip()
                )
                row_cells.append(cell_txt)
            if any(row_cells):
                blocks.append(" | ".join(row_cells))

    for p in root.iter(f"{a_ns}p"):
        if p in table_elems:
            continue
        line = "".join(t.text for t in p.iter(f"{a_ns}t") if t.text).strip()
        if line:
            blocks.append(line)

    return blocks


def _parse_pptx_bytes(raw_bytes: bytes) -> str:
    """使用內建 zipfile + ElementTree 逐頁萃取 PPTX 投影片文字、表格與講者備忘稿"""
    slides_out: list[str] = []
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        names = set(zf.namelist())
        slide_entries: list[tuple[int, str]] = []
        for name in names:
            m = re.match(r"^ppt/slides/slide(\d+)\.xml$", name)
            if m:
                slide_entries.append((int(m.group(1)), name))
        slide_entries.sort(key=lambda item: item[0])

        for slide_num, slide_path in slide_entries:
            lines = _extract_xml_paragraphs(zf.read(slide_path))
            notes_path = f"ppt/notesSlides/notesSlide{slide_num}.xml"
            note_lines: list[str] = []
            if notes_path in names:
                try:
                    raw_notes = _extract_xml_paragraphs(zf.read(notes_path))
                    # 過濾掉只有頁碼的純數字行
                    note_lines = [ln for ln in raw_notes if not ln.isdigit()]
                except Exception:
                    note_lines = []

            if lines or note_lines:
                section = [f"## 第 {slide_num} 頁"]
                if lines:
                    section.append("\n".join(lines))
                if note_lines:
                    section.append("> 講者備忘：" + " ".join(note_lines))
                slides_out.append("\n".join(section))

    return "\n\n".join(slides_out)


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
    extracted_images: list[dict[str, Any]] = []
    media_dir = os.path.join(source_dir, "media")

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
        extracted_images = await asyncio.to_thread(
            _extract_office_media_images,
            raw_bytes,
            media_dir,
            "word/media/",
            "DOCX",
        )

    elif ext == ".pptx":
        try:
            extracted_text = await asyncio.to_thread(_parse_pptx_bytes, raw_bytes)
        except Exception as exc:
            warning = f"PPTX 結構解析異常（{str(exc)[:60]}），已保留原始檔案供代理讀取"
            extracted_text = ""
        extracted_images = await asyncio.to_thread(
            _extract_office_media_images,
            raw_bytes,
            media_dir,
            "ppt/media/",
            "PPTX",
        )
        if len(extracted_text.strip()) < 20:
            if extracted_images:
                if not extracted_text.strip():
                    extracted_text = f"（圖片型 PPTX 簡報，已自動萃取 {len(extracted_images)} 張內嵌圖片供 AI 多模態視覺讀取）"
            else:
                keep_multimodal = True
                if not warning:
                    warning = "此 PPTX 多為圖片排版、文字較少，已保留原始檔案供代理參考"
                if not extracted_text.strip():
                    extracted_text = "（純圖片型 PPTX 簡報，請參考原始簡報檔案內容）"

    elif ext in (".html", ".htm"):
        extracted_text = await asyncio.to_thread(_parse_html_bytes, raw_bytes)
        extracted_images = await _extract_html_images(
            raw_bytes, raw_path, media_dir
        )

    else:
        extracted_text = _decode_bytes_fallback(raw_bytes).strip()

    content = f"# 文件：{safe_name}\n"
    if note.strip():
        content += f"- 備註：{note.strip()}\n"
    if extracted_images:
        img_labels = "、".join(img["label"] for img in extracted_images[:6])
        content += f"- 已自動萃取視覺圖片（共 {len(extracted_images)} 張，將一併送入 AI 多模態參考）：{img_labels}\n"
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
        "extractedImages": extracted_images,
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
