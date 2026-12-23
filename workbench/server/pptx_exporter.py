"""Tech Explainer Studio — 群創公版 PPTX 雙軌匯出引擎

支援兩條路線：
1. screenshot（群創白底快出簡報版，0 Token）：
   載入內建群創 16:9 白底公版母片，產生可編輯封面頁，並以 innoluxLight（群創淺色白底主題）
   批次擷取各段無角標、無進度條的乾淨主視覺畫面，智慧裁切留白後無縫置入公版安全區，
   並將旁白全文寫入 PowerPoint 備忘稿。
2. agent_innolux（AI Agent 1:1 忠實群創可編輯版 — generate-innolux-ppt）：
   自動產生「1:1 逐幕群創 40 版型映射表」，預設將複雜 custom-svg 頁以 innoluxLight 白底模式
   擷取為乾淨圖片（供 V5 版型無縫嵌入），連同結構化劇本與 public/media/ 原始圖片一鍵交接至
   Skill Store AI Agent（generate-innolux-ppt），直接依 1:1 結構出稿並完成 check_deck 與 render_deck。
"""

from __future__ import annotations

import asyncio
import datetime as dt
import json
import logging
import os
import re
import shutil
import subprocess
import tempfile
from typing import Any, Callable

import httpx
from PIL import Image as PilImage
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

from workbench.server.store import (
    EPISODES_DIR,
    PROJECT_ROOT,
    PUBLIC_DIR,
    sync_episode_registry,
    to_composition_id,
)

logger = logging.getLogger(__name__)

INNOLUX_TEMPLATE_PATH = os.path.join(
    PROJECT_ROOT, "workbench", "server", "assets", "innolux_template.pptx"
)
BATCH_STILL_SCRIPT = os.path.join(PROJECT_ROOT, "scripts", "export_beat_stills.mjs")

C_NAVY = RGBColor(0x00, 0x3B, 0x71)
C_BLUE = RGBColor(0x00, 0x66, 0xB3)
C_MUTED = RGBColor(0x47, 0x55, 0x69)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
FONT_FAMILY = "微軟正黑體"

ProgressCallback = Callable[[int, str], None]

# 影片視覺積木 → 群創 generate-innolux-ppt 40 版型精準映射表
_VISUAL_TO_INNOLUX_LAYOUT: dict[str, str] = {
    "title-hero": "V3（核心主張頁）或 cover",
    "quote-callout": "V3（核心金句／原則大字頁）",
    "kpi-grid": "L5（KPI 指標看板）",
    "stat-counter": "D6（左大數字右詳解）",
    "metric-spotlight": "D6（左大數字右詳解）",
    "big-number": "D6（左大數字右詳解）",
    "bento-grid": "V1（Bento 異形資訊看板）",
    "before-after": "V2（VS 雙翼對比卡）",
    "versus-split": "V2（VS 雙翼對比卡）",
    "pros-cons": "V2（VS 雙翼對比卡）",
    "comparison-matrix": "T3（焦點欄比較矩陣）",
    "feature-checklist": "T7（評分燈號檢核表）",
    "data-table": "T2（企業藍斑馬紋數據表）",
    "spec-table": "T6（雙欄鍵值規格表）",
    "bar-chart": "C1（群組／堆疊直條或橫條圖）",
    "line-chart": "C2（趨勢折線圖）",
    "donut-chart": "C3（環圈／圓餅結構圖）",
    "pie-chart": "C3（環圈／圓餅結構圖）",
    "combo-chart": "C5（柱狀＋折線雙軸組合圖）",
    "timeline-steps": "L1（橫向流程時間軸）",
    "process-flow": "L1（橫向流程時間軸）或 P2",
    "roadmap": "L1（橫向流程時間軸）或 P3",
    "architecture-layers": "L2（水平分層架構圖）",
    "layered-stack": "L2（水平分層架構圖）",
    "quadrant-matrix": "L3（四象限矩陣）",
    "pillars-foundation": "V4（支柱亮點與底座卡）",
    "four-grid": "D7（2x2 編號四格重點）",
    "card-grid": "cards（重點卡片）或 D7",
    "image-spotlight": "V5（左圖右文視覺混排，嵌入工作區原始圖片）",
    "image-callout": "V5（左圖右文視覺混排，嵌入工作區原始圖片）",
    "image-cursor-walkthrough": "V5（左圖右文視覺混排，嵌入工作區原始圖片）",
    "image-comparison": "V2（VS 雙翼對比卡）或 V5",
    "custom-svg": "V5（左圖右文視覺混排：左側嵌入 stills/ 淺色乾淨截圖，右側放可編輯關鍵要點）",
}


def _suggest_innolux_layout(visual: dict[str, Any]) -> str:
    vtype = str(visual.get("type") or "").strip().lower()
    if vtype in _VISUAL_TO_INNOLUX_LAYOUT:
        return _VISUAL_TO_INNOLUX_LAYOUT[vtype]
    if "chart" in vtype or "graph" in vtype:
        return "C1–C5（原生可編輯數據圖表）"
    if "table" in vtype or "matrix" in vtype:
        return "T2/T3（原生企業藍表格）"
    if "timeline" in vtype or "flow" in vtype or "step" in vtype or "pipeline" in vtype:
        return "L1（橫向流程時間軸）"
    if "compare" in vtype or "versus" in vtype or "split" in vtype or "diff" in vtype:
        return "V2（VS 雙翼對比卡）"
    if "kpi" in vtype or "metric" in vtype or "stat" in vtype or "number" in vtype:
        return "L5（KPI 指標看板）或 D6"
    if "image" in vtype or "screenshot" in vtype or "mockup" in vtype:
        return "V5（左圖右文視覺混排）"
    if "layer" in vtype or "arch" in vtype or "diagram" in vtype:
        return "L2（水平分層架構圖）或 A3–A7"
    return "D7（2x2 四格重點）或 V4（支柱亮點卡）"


def is_agent_handoff_available() -> bool:
    """檢查目前工作台是否由 Skill Store 啟動並具備 AI Agent 交接通道。"""
    url = os.environ.get("SKILL_STORE_AGENT_HANDOFF_URL", "").strip()
    token = os.environ.get("SKILL_STORE_HANDOFF_TOKEN", "").strip()
    return bool(url and token)


def _extract_beat_narration(beat: dict[str, Any]) -> str:
    for key in ("narration", "text", "voiceover", "spokenText"):
        val = beat.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    subs = beat.get("subtitles") or beat.get("segments") or []
    if isinstance(subs, list):
        parts = [
            str(s.get("text") or "").strip()
            for s in subs
            if isinstance(s, dict) and str(s.get("text") or "").strip()
        ]
        if parts:
            return "".join(parts)
    return ""


def _compute_beat_capture_frame(beat: dict[str, Any]) -> int:
    start = int(beat.get("startFrame") or 0)
    dur = max(1, int(beat.get("durationInFrames") or 90))
    if dur <= 5:
        return start
    offset = max(1, min(dur - 2, int(dur * 0.85)))
    return start + offset


def _extract_beat_title_subtitle(beat: dict[str, Any], index: int) -> tuple[str, str, str]:
    visual = beat.get("visual") if isinstance(beat.get("visual"), dict) else {}
    ch = beat.get("chapter") if isinstance(beat.get("chapter"), dict) else {}
    ch_badge = str(ch.get("badgeText") or "").strip()
    ch_title = str(ch.get("title") or "").strip()
    chapter_label = f"{ch_badge} {ch_title}".strip() if (ch_badge or ch_title) else ""

    title = (
        str(visual.get("title") or "").strip()
        or str(visual.get("heading") or "").strip()
        or str(visual.get("headline") or "").strip()
        or str(beat.get("title") or "").strip()
        or ch_title
        or f"段落 {index + 1}"
    )
    subtitle = (
        str(visual.get("subtitle") or "").strip()
        or str(visual.get("subheading") or "").strip()
        or str(visual.get("caption") or "").strip()
        or ""
    )
    return chapter_label, title, subtitle


def _run_batch_stills_sync(
    composition_id: str,
    input_props: dict[str, Any],
    tasks: list[dict[str, Any]],
    progress_cb: ProgressCallback | None = None,
    pct_start: int = 10,
    pct_end: int = 88,
) -> None:
    if not tasks:
        return
    if not os.path.isfile(BATCH_STILL_SCRIPT):
        raise RuntimeError(f"找不到批次擷取腳本：{BATCH_STILL_SCRIPT}")

    sync_episode_registry(PROJECT_ROOT)
    node_bin = "node.exe" if os.name == "nt" else "node"

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".json", prefix="pptx_stills_", delete=False, encoding="utf-8"
    ) as tf:
        manifest_path = tf.name
        json.dump(
            {
                "compositionId": composition_id,
                "inputProps": input_props,
                "tasks": tasks,
            },
            tf,
            ensure_ascii=False,
        )

    try:
        proc = subprocess.Popen(
            [node_bin, BATCH_STILL_SCRIPT, "--manifest", manifest_path],
            cwd=PROJECT_ROOT,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        tail_lines: list[str] = []
        assert proc.stdout is not None
        for raw_line in proc.stdout:
            line = raw_line.strip()
            if not line:
                continue
            tail_lines.append(line)
            if len(tail_lines) > 30:
                tail_lines.pop(0)
            m = re.match(r"^PROGRESS\s+(\d+)/(\d+)\s*(.*)$", line)
            if m and progress_cb:
                done_n = int(m.group(1))
                tot_n = max(1, int(m.group(2)))
                msg = m.group(3).strip() or f"已擷取第 {done_n} / {tot_n} 頁影格"
                pct = pct_start + int((pct_end - pct_start) * (done_n / tot_n))
                progress_cb(min(pct_end, pct), msg)
        ret = proc.wait(timeout=300)
        if ret != 0:
            raise RuntimeError(f"Remotion 批次擷取影格失敗 (exit {ret})：\n" + "\n".join(tail_lines[-10:]))
    finally:
        try:
            os.remove(manifest_path)
        except OSError:
            pass


def _add_notes(slide: Any, text: str) -> None:
    clean = str(text or "").strip()
    if not clean:
        return
    slide.notes_slide.notes_text_frame.text = clean


def _load_innolux_template_keep_cover_and_closing() -> tuple[Presentation, Any | None, Any | None, Any | None]:
    """載入群創 16:9 白底公版範本：
    保留全部 3 頁直到新內容頁全部 add_slide() 完成後再移除範例頁（index 1），
    避免 python-pptx 產生 slide3.xml 檔名碰撞覆蓋官方結尾頁！
    回傳 (prs, cover_slide, sample_sld_id, closing_sld_id)。
    """
    if os.path.isfile(INNOLUX_TEMPLATE_PATH):
        prs = Presentation(INNOLUX_TEMPLATE_PATH)
        sld_ids = prs.slides._sldIdLst
        if len(prs.slides) >= 3:
            return prs, prs.slides[0], sld_ids[1], sld_ids[2]
        if len(prs.slides) >= 1:
            return prs, prs.slides[0], None, None
        return prs, None, None, None
    prs = Presentation()
    prs.slide_width = Inches(10.0)
    prs.slide_height = Inches(5.625)
    return prs, None, None, None


def _replace_cover_textbox(
    shape: Any,
    text: str,
    *,
    left: float,
    width: float,
    size_pt: float,
    bold: bool = False,
) -> None:
    """原地更新群創封面頁白色文字方塊（保留官方深藍底白字規範並加寬防換行擠壓）。"""
    shape.left = Inches(left)
    shape.width = Inches(width)
    tf = shape.text_frame
    tf.word_wrap = True
    tf.clear()
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = text
    run.font.name = FONT_FAMILY
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.color.rgb = C_WHITE


def _add_textbox(
    slide: Any,
    left: float,
    top: float,
    width: float,
    height: float,
    text: str,
    *,
    size_pt: float = 12,
    color: RGBColor = C_NAVY,
    bold: bool = False,
    align: PP_ALIGN = PP_ALIGN.LEFT,
) -> Any:
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.TOP
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.name = FONT_FAMILY
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb


def _trim_light_margins_and_save(src_path: str, dst_path: str) -> str:
    """智慧裁切 innoluxLight 畫面四周多餘的純白背景留白（保留 16px 呼吸邊距），讓畫面在群創母片安全區更飽滿。"""
    try:
        with PilImage.open(src_path) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            # 轉成與背景近白像素的差值遮罩
            bg = rgb.getpixel((4, 4))
            # 只在確認背景為淺色（白底）時裁切
            if min(bg) < 230:
                shutil.copy2(src_path, dst_path)
                return dst_path
            gray = rgb.convert("L")
            # 像素值 < 246 視為前景內容
            mask = gray.point(lambda p: 255 if p < 246 else 0)
            bbox = mask.getbbox()
            if not bbox:
                shutil.copy2(src_path, dst_path)
                return dst_path
            pad = 18
            x0 = max(0, bbox[0] - pad)
            y0 = max(0, bbox[1] - pad)
            x1 = min(w, bbox[2] + pad)
            y1 = min(h, bbox[3] + pad)
            # 防止誤裁過小
            if (x1 - x0) < w * 0.25 or (y1 - y0) < h * 0.25:
                shutil.copy2(src_path, dst_path)
                return dst_path
            rgb.crop((x0, y0, x1, y1)).save(dst_path, format="PNG")
            return dst_path
    except Exception:
        shutil.copy2(src_path, dst_path)
        return dst_path


def _add_fitted_picture(
    slide: Any,
    image_path: str,
    left: float,
    top: float,
    max_w: float,
    max_h: float,
) -> None:
    with PilImage.open(image_path) as im:
        iw, ih = im.size
    if iw <= 0 or ih <= 0:
        slide.shapes.add_picture(image_path, Inches(left), Inches(top), width=Inches(max_w))
        return
    ratio = min(max_w / iw, max_h / ih)
    w = iw * ratio
    h = ih * ratio
    x = left + (max_w - w) / 2.0
    y = top + (max_h - h) / 2.0
    slide.shapes.add_picture(image_path, Inches(x), Inches(y), width=Inches(w), height=Inches(h))


def _summarize_visual_for_markdown(visual: dict[str, Any]) -> list[str]:
    lines: list[str] = []
    vtype = str(visual.get("type") or "").strip()
    if vtype:
        lines.append(f"- 原始影片積木：`{vtype}` → **建議群創版型**：{_suggest_innolux_layout(visual)}")

    headers = visual.get("headers") or visual.get("columns")
    rows = visual.get("rows")
    if isinstance(headers, list) and isinstance(rows, list) and headers and rows and all(isinstance(h, str) for h in headers):
        lines.append("- 表格數據：")
        lines.append("  | " + " | ".join(headers) + " |")
        lines.append("  | " + " | ".join(["---"] * len(headers)) + " |")
        for r in rows[:12]:
            vals = r if isinstance(r, list) else (r.get("cells", []) if isinstance(r, dict) else [str(r)])
            lines.append("  | " + " | ".join(str(v) for v in vals) + " |")

    metrics = visual.get("metrics") or visual.get("kpis") or visual.get("stats")
    if isinstance(metrics, list) and metrics:
        lines.append("- 關鍵數據：")
        for m in metrics[:8]:
            if isinstance(m, dict):
                lbl = str(m.get("label") or m.get("title") or m.get("name") or "").strip()
                val = str(m.get("value") or m.get("number") or m.get("stat") or "").strip()
                sub = str(m.get("delta") or m.get("description") or m.get("subtext") or "").strip()
                lines.append(f"  - **{lbl}**：{val} {sub}".strip())

    for side_key, side_lbl in (("left", "左側／現況"), ("right", "右側／方案"), ("before", "改善前"), ("after", "改善後")):
        obj = visual.get(side_key)
        if isinstance(obj, dict):
            t = str(obj.get("title") or obj.get("label") or side_lbl).strip()
            pts = obj.get("points") or obj.get("items") or obj.get("bullets") or []
            if isinstance(pts, list) and pts:
                lines.append(f"- {t}：")
                for p in pts[:8]:
                    pt_txt = f"{p.get('title') or ''} {p.get('text') or p.get('description') or ''}".strip() if isinstance(p, dict) else str(p)
                    if pt_txt:
                        lines.append(f"  - {pt_txt}")
            elif obj.get("description") or obj.get("text"):
                lines.append(f"- {t}：{obj.get('description') or obj.get('text')}")

    for key in ("items", "cards", "steps", "nodes", "stages", "features", "pillars", "points", "bullets", "highlights", "focuses", "callouts"):
        arr = visual.get(key)
        if not isinstance(arr, list) or not arr:
            continue
        lines.append("- 畫面要點：")
        for entry in arr[:10]:
            if isinstance(entry, str) and entry.strip():
                lines.append(f"  - {entry.strip()}")
            elif isinstance(entry, dict):
                t = str(entry.get("title") or entry.get("label") or entry.get("name") or entry.get("heading") or "").strip()
                d = str(entry.get("description") or entry.get("detail") or entry.get("body") or entry.get("text") or entry.get("summary") or "").strip()
                val = str(entry.get("value") or entry.get("metric") or "").strip()
                parts = [p for p in (t, val if val != t else "", d) if p]
                if parts:
                    lines.append("  - " + "：".join(parts[:2]) + (f"（{parts[2]}）" if len(parts) > 2 else ""))
        break

    svg_layers = visual.get("svgLayers")
    if vtype == "custom-svg" and isinstance(svg_layers, list):
        texts: list[str] = []
        for layer in svg_layers:
            if isinstance(layer, str):
                for t_match in re.findall(r"<text\b[^>]*>([^<]+)</text>", layer):
                    cleaned = t_match.strip()
                    if cleaned and cleaned not in texts:
                        texts.append(cleaned)
        if texts:
            lines.append("- 圖解文字與數據摘錄：" + " / ".join(texts[:40]))

    return lines


def _build_episode_brief_markdown(
    episode_id: str,
    timeline: dict[str, Any],
    beats: list[dict[str, Any]],
    copied_media: list[str],
    still_map: dict[int, str],
) -> str:
    ep_title = str(timeline.get("title") or episode_id).strip()
    ep_subtitle = str(timeline.get("subtitle") or "").strip()
    lines = [
        f"# 影片 1:1 簡報規格素材：{ep_title}",
        "",
    ]
    if ep_subtitle:
        lines.extend([f"> {ep_subtitle}", ""])
    lines.extend([
        f"- 單集 ID：`{episode_id}`",
        f"- 預期簡報規模：封面 1 頁 ＋ {len(beats)} 頁內容（嚴格 1:1 對應影片各段，不隨意合併刪減）＋ 官方結尾頁",
        f"- 簡報受眾與情境：企業內部技術／產品口頭彙報（視覺化精簡要點，完整旁白放進每頁備忘稿）",
        f"- 匯出時間：{dt.datetime.now().strftime('%Y-%m-%d %H:%M')}",
        "",
        "## 1:1 逐頁群創版型映射總表",
        "| 頁次 | 章節 | 頁面標題 | 建議群創版型 | 對應圖片／截圖 |",
        "| --- | --- | --- | --- | --- |",
    ])

    for idx, b in enumerate(beats):
        ch_lbl, title, _ = _extract_beat_title_subtitle(b, idx)
        visual = b.get("visual") if isinstance(b.get("visual"), dict) else {}
        layout_hint = _suggest_innolux_layout(visual)
        still_rel = still_map.get(idx, "")
        img_hint = f"`{still_rel}`" if still_rel else "—"
        lines.append(f"| 第 {idx + 2} 頁 | {ch_lbl or '—'} | {title} | {layout_hint} | {img_hint} |")
    lines.append("")

    if copied_media:
        lines.append("## 工作區可用原始圖片（`media/`）")
        for m in copied_media:
            lines.append(f"- `{m}`")
        lines.append("")

    if still_map:
        lines.append("## 工作區淺色白底乾淨截圖（`stills/`，可直接以 V5 嵌入群創白底母片）")
        for idx in sorted(still_map):
            lines.append(f"- 第 {idx + 1} 段：`{still_map[idx]}`")
        lines.append("")

    lines.append("## 逐段詳細內容與旁白全文")
    lines.append("")
    for idx, b in enumerate(beats):
        ch_lbl, title, subtitle = _extract_beat_title_subtitle(b, idx)
        narr = _extract_beat_narration(b)
        visual = b.get("visual") if isinstance(b.get("visual"), dict) else {}
        heading = f"### 第 {idx + 1} 段：{title}" + (f"（章節：{ch_lbl}）" if ch_lbl else "")
        lines.append(heading)
        if subtitle:
            lines.append(f"- 副標題：{subtitle}")
        if idx in still_map:
            lines.append(f"- 淺色白底參考圖：`{still_map[idx]}`（建議以 `V5` 左圖右文嵌入）")
        lines.extend(_summarize_visual_for_markdown(visual))
        if narr:
            lines.append(f"- 旁白全文（請放入該頁備忘稿）：{narr}")
        lines.append("")

    return "\n".join(lines).strip() + "\n"


async def export_episode_to_pptx(
    episode_id: str,
    *,
    mode: str = "screenshot",
    include_subtitles: bool = False,
    include_beat_stills: bool = False,
    theme_name: str = "innoluxDark",
    channel_name: str = "YuKai AI影片",
    show_progress_bar: bool = True,
    out_dir: str,
    progress_cb: ProgressCallback | None = None,
) -> dict[str, Any]:
    """執行單集 PPTX 匯出：
    - mode == "screenshot": 群創白底快出簡報版（群創 16:9 母片＋可編輯封面＋innoluxLight 乾淨主視覺＋旁白備忘稿）
    - mode == "agent_innolux": AI Agent 1:1 忠實群創可編輯版（generate-innolux-ppt 40 版型＋custom-svg 淺色圖層＋自動視覺檢查）
    """
    timeline_path = os.path.join(EPISODES_DIR, f"{episode_id}-timeline.json")
    if not os.path.isfile(timeline_path):
        raise ValueError("尚未產生時間軸 JSON，無法匯出 PPTX")

    with open(timeline_path, "r", encoding="utf-8") as fh:
        timeline = json.load(fh)
    beats = timeline.get("beats") if isinstance(timeline.get("beats"), list) else []
    if not beats:
        raise ValueError("此單集沒有任何段落（beats），無法匯出 PPTX")

    ep_title = str(timeline.get("title") or episode_id).strip()
    ep_subtitle = str(timeline.get("subtitle") or "").strip()
    comp_id = to_composition_id(episode_id)
    os.makedirs(out_dir, exist_ok=True)

    # --- mode == "agent_innolux"：1:1 忠實映射群創公版可編輯（Skill Store AI Agent）---
    if mode == "agent_innolux":
        handoff_url = os.environ.get("SKILL_STORE_AGENT_HANDOFF_URL", "").strip()
        handoff_token = os.environ.get("SKILL_STORE_HANDOFF_TOKEN", "").strip()
        if not handoff_url or not handoff_token:
            raise ValueError("請由 Skill Store 啟動工作台，才能一鍵投餵給 AI Agent（generate-innolux-ppt）。")

        if progress_cb:
            progress_cb(8, "正在整理 1:1 影片分鏡映射與原始圖片素材...")

        handoff_dir = os.path.join(out_dir, f"_agent_handoff_{episode_id}")
        if os.path.isdir(handoff_dir):
            shutil.rmtree(handoff_dir, ignore_errors=True)
        os.makedirs(handoff_dir, exist_ok=True)

        copied_media: list[str] = []
        ep_media_src = os.path.join(PUBLIC_DIR, "media", episode_id)
        if os.path.isdir(ep_media_src):
            media_dst = os.path.join(handoff_dir, "media")
            os.makedirs(media_dst, exist_ok=True)
            for fn in sorted(os.listdir(ep_media_src)):
                src_f = os.path.join(ep_media_src, fn)
                if os.path.isfile(src_f):
                    shutil.copy2(src_f, os.path.join(media_dst, fn))
                    copied_media.append(f"media/{fn}")

        # 決定要擷取哪些頁的 innoluxLight 淺色乾淨截圖：
        # 勾選 include_beat_stills → 全部頁；否則自動為複雜 custom-svg 頁擷取淺色乾淨圖層供 V5 嵌入
        target_still_indices = (
            list(range(len(beats)))
            if include_beat_stills
            else [
                idx
                for idx, b in enumerate(beats)
                if isinstance(b.get("visual"), dict)
                and str(b["visual"].get("type") or "").strip().lower() == "custom-svg"
            ]
        )

        still_map: dict[int, str] = {}
        if target_still_indices:
            if progress_cb:
                progress_cb(15, f"正在以群創淺色主題擷取 {len(target_still_indices)} 頁乾淨圖解...")
            stills_dir = os.path.join(handoff_dir, "stills")
            os.makedirs(stills_dir, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix="agent_stills_") as raw_tmp:
                tasks = []
                for idx in target_still_indices:
                    raw_out = os.path.join(raw_tmp, f"raw-{idx + 1:02d}.png")
                    tasks.append(
                        {
                            "frame": _compute_beat_capture_frame(beats[idx]),
                            "output": raw_out,
                        }
                    )
                input_props = {
                    "themeName": "innoluxLight",
                    "channelName": channel_name,
                    "showSubtitles": False,
                    "showBranding": False,
                    "showProgressBar": False,
                    "enableVoiceover": False,
                    "enableSfx": False,
                }
                await asyncio.to_thread(
                    _run_batch_stills_sync,
                    comp_id,
                    input_props,
                    tasks,
                    progress_cb,
                    18,
                    82,
                )
                for pos, idx in enumerate(target_still_indices):
                    rel_name = f"stills/beat-{idx + 1:02d}.png"
                    final_out = os.path.join(stills_dir, f"beat-{idx + 1:02d}.png")
                    if os.path.isfile(tasks[pos]["output"]):
                        _trim_light_margins_and_save(tasks[pos]["output"], final_out)
                        still_map[idx] = rel_name

        if progress_cb:
            progress_cb(88, "正在產生 1:1 群創版型映射素材檔...")

        brief_md = _build_episode_brief_markdown(episode_id, timeline, beats, copied_media, still_map)
        brief_path = os.path.join(handoff_dir, f"{episode_id}_brief.md")
        with open(brief_path, "w", encoding="utf-8") as fh:
            fh.write(brief_md)

        prompt_text = (
            f"請依據夾帶的 1:1 影片簡報規格檔「{episode_id}_brief.md」與已掛載工作區中的圖片素材，"
            f"套用 generate-innolux-ppt 群創光電企業公版規範，為「{ep_title}」直接產出可編輯 16:9 群創公司簡報（.pptx）。\n"
            f"【已確認決策，無須再追問受眾與頁數，請直接開始製作】：\n"
            f"1. 受眾與情境：企業內部技術／產品現場口頭彙報（每頁視覺精簡、完整旁白放進備忘稿）。\n"
            f"2. 頁數與結構：嚴格採「1:1 忠實對應影片段落」（封面 1 頁 ＋ {len(beats)} 頁內容 ＋ 官方結尾頁），保留完整章節順序與所有真實數據。\n"
            f"3. 版型選用：請依素材檔中的「1:1 逐頁群創版型映射總表」選用最接近影片視覺的群創 40 版型（原生表格／圖表／對比／KPI／流程）；"
            f"凡工作區 stills/ 或 media/ 有提供圖片之頁面，請優先以 V5（左圖右文）無縫嵌入群創白底母片並搭配右側可編輯要點。\n"
            f"4. 產出後請依規範執行 check_deck 與 render_deck 完成視覺檢查再交付。"
        )

        if progress_cb:
            progress_cb(94, "正在喚起 Skill Store AI Agent 並送出 1:1 規格...")

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                handoff_url,
                headers={
                    "X-Handoff-Token": handoff_token,
                    "Content-Type": "application/json",
                },
                json={
                    "skillId": "generate-innolux-ppt",
                    "prompt": prompt_text,
                    "workspaceDir": handoff_dir,
                    "attachmentPaths": [brief_path],
                    "autoSend": True,
                },
            )
            if resp.status_code != 200:
                detail = resp.text
                try:
                    data = resp.json()
                    detail = str(data.get("detail") or data.get("message") or detail)
                except Exception:
                    pass
                raise RuntimeError(f"交接至 Skill Store AI Agent 失敗：{detail}")

        if progress_cb:
            progress_cb(100, "已喚起 Skill Store AI Agent（1:1 群創公版精製）！")
        return {
            "ok": True,
            "mode": "agent_innolux",
            "handoffDir": handoff_dir,
            "briefPath": brief_path,
            "slideCount": len(beats) + 2,
            "message": "已喚起 Skill Store AI Agent（generate-innolux-ppt）並依 1:1 分鏡規格啟動製作！",
        }

    # --- mode == "screenshot"：群創白底快出簡報版（群創公版母片 ＋ innoluxLight 乾淨畫面）---
    ts = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    file_name = f"{episode_id}_innolux_slides_{ts}.pptx"
    out_abs = os.path.join(out_dir, file_name)

    if progress_cb:
        progress_cb(5, f"準備以群創淺色主題擷取 {len(beats)} 頁乾淨畫面...")

    with tempfile.TemporaryDirectory(prefix="pptx_stills_") as tmp_dir:
        tasks = []
        for idx, b in enumerate(beats):
            tasks.append(
                {
                    "frame": _compute_beat_capture_frame(b),
                    "output": os.path.join(tmp_dir, f"raw-{idx:03d}.png"),
                }
            )
        # 強制使用群創淺色白底主題（innoluxLight）並關閉影片角標與進度條，與群創白底母片完美融合
        input_props = {
            "themeName": "innoluxLight",
            "channelName": channel_name,
            "showSubtitles": bool(include_subtitles),
            "showBranding": False,
            "showProgressBar": False,
            "enableVoiceover": False,
            "enableSfx": False,
        }
        await asyncio.to_thread(
            _run_batch_stills_sync,
            comp_id,
            input_props,
            tasks,
            progress_cb,
            10,
            84,
        )

        if progress_cb:
            progress_cb(88, "正在套用群創 16:9 公版母片並組裝投影片與備忘稿...")

        prs, cover, sample_sld_id, closing_sld_id = _load_innolux_template_keep_cover_and_closing()
        content_layout = prs.slide_layouts[1] if len(prs.slide_layouts) > 1 else prs.slide_layouts[0]

        # 原地填寫群創官方封面頁（保留深藍底、官方白色 Logo 與白字排版）
        today_str = dt.datetime.now().strftime("%Y/%m/%d")
        if cover is not None:
            for sh in cover.shapes:
                if not sh.has_text_frame:
                    continue
                orig = (sh.text_frame.text or "").strip().lower()
                if "project" in orig:
                    title_pt = 26 if len(ep_title) <= 22 else 22
                    _replace_cover_textbox(sh, ep_title, left=0.9, width=8.2, size_pt=title_pt, bold=True)
                elif "presenter" in orig or "division" in orig:
                    sub_txt = f"{ep_subtitle}\n{channel_name}".strip() if ep_subtitle else channel_name
                    _replace_cover_textbox(sh, sub_txt, left=1.2, width=7.6, size_pt=13, bold=False)
                elif "date" in orig:
                    _replace_cover_textbox(sh, today_str, left=3.5, width=3.0, size_pt=12, bold=False)
            _add_notes(cover, f"本簡報由 Tech Explainer Studio 依群創白底公版母片產出（共 {len(beats)} 頁內容）。")
        else:
            cover = prs.slides.add_slide(prs.slide_layouts[0])
            _add_textbox(cover, 0.75, 1.55, 8.5, 1.15, ep_title, size_pt=28, color=C_WHITE, bold=True, align=PP_ALIGN.CENTER)
            _add_notes(cover, f"本簡報由 Tech Explainer Studio 產出（共 {len(beats)} 頁內容）。")

        has_closing = closing_sld_id is not None
        total_pages = len(beats) + 1 + (1 if has_closing else 0)
        for idx, b in enumerate(beats):
            slide = prs.slides.add_slide(content_layout)
            raw_img = tasks[idx]["output"]
            if os.path.isfile(raw_img):
                trimmed_img = os.path.join(tmp_dir, f"trim-{idx:03d}.png")
                _trim_light_margins_and_save(raw_img, trimmed_img)
                # 置入群創母片安全區（避開右上群創 Logo 與底部裝飾）
                _add_fitted_picture(slide, trimmed_img, left=0.35, top=0.58, max_w=9.30, max_h=4.62)

            # 右下頁碼
            _add_textbox(
                slide,
                8.80,
                5.28,
                0.85,
                0.24,
                f"{idx + 2} / {total_pages}",
                size_pt=8.5,
                color=C_MUTED,
                align=PP_ALIGN.RIGHT,
            )

            ch_lbl, title, _ = _extract_beat_title_subtitle(b, idx)
            narr = _extract_beat_narration(b)
            header_note = f"[{ch_lbl}] {title}" if ch_lbl else title
            _add_notes(slide, f"{header_note}\n\n{narr}".strip())

        # 全部新頁面新增完畢後，再移除範例內頁並將官方結尾頁移至最後一頁（避免 slide3.xml 檔名衝突）
        sld_ids = prs.slides._sldIdLst
        if sample_sld_id is not None:
            prs.part.drop_rel(sample_sld_id.rId)
            sld_ids.remove(sample_sld_id)
        if closing_sld_id is not None:
            sld_ids.remove(closing_sld_id)
            sld_ids.append(closing_sld_id)

        prs.save(out_abs)
        if progress_cb:
            progress_cb(100, f"匯出完成（群創白底快出簡報版，共 {total_pages} 頁）")
        return {
            "ok": True,
            "mode": "screenshot",
            "fileName": file_name,
            "outUrl": f"/out/{file_name}",
            "outRel": out_abs,
            "slideCount": total_pages,
        }
