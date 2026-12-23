"""
Tech Explainer Studio — 製片工作台本機 API 伺服器 (FastAPI, Port 4321)
提供：
- 多來源即時解析與草稿暫存 (URL / YouTube / 文件上傳 / 圖片截圖 / 純文字)
- 打包 briefs/<episodeId>/BRIEF.md 並呼叫 Antigravity ConversationService 發起自動製片
- 單集作品庫查詢、對話進度輪詢、分鏡劇本快編與單句重配音、真人配音錄製／上傳
- AI 自然語言修改單集派發
- Remotion MP4 (標準完整版 / 乾淨無字幕版) 背景渲染佇列與進度追蹤
"""

from __future__ import annotations

import asyncio
import datetime as dt
import hashlib
import json
import logging
import math
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import uuid
import warnings
from contextlib import asynccontextmanager
from typing import Any

import httpx

logger = logging.getLogger(__name__)

# 略過未安裝 PySocks 時 urllib3 的例行提示警告，保持啟動終端機畫面乾淨
warnings.filterwarnings("ignore", message=".*SOCKS support in urllib3.*")

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# 確保專案根目錄在 sys.path 中
from workbench.server.store import (
    BRIEFS_DIR,
    EPISODES_DIR,
    JOBS_INDEX,
    OUT_DIR,
    PROJECT_ROOT,
    PUBLIC_DIR,
    RENDER_TASKS,
    SKILL_PATH,
    STAGING_DIR,
    STAGING_INDEX,
    episode_write_lock as _episode_write_lock,
    get_active_out_dir,
    load_jobs,
    load_staged_sources,
    save_jobs,
    save_staged_sources,
    sync_episode_registry,
    to_composition_id,
)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from scripts.build_audio import (
    build_episode,
    build_srt_text,
    build_timeline_subtitles,
    load_word_timings,
    resolve_subtitle_lead,
)
from workbench.server.agy_bridge import AntigravityBridge
from workbench.server.ingest import (
    ingest_plain_text,
    ingest_uploaded_file,
    ingest_webpage,
    ingest_youtube,
    is_youtube_url,
    make_source_record,
)
from workbench.server.llm_runner import (
    INNOLUX_LLM_MODELS,
    _sanitize_visual,
    deduplicate_script_visuals,
    expand_storyboard_to_script,
    extract_visual_image_paths,
    generate_script_direct,
    generate_single_beat_draft,
    list_local_models,
    load_ai_config,
    normalize_storyboard,
    plan_storyboard_direct,
    regenerate_single_beat_narration,
    regenerate_single_beat_visual,
    regenerate_single_beat_visual_brief,
    regenerate_storyboard_beat_direct,
    resolve_output_dir,
    revise_script_direct,
    revise_storyboard_direct,
    save_ai_config,
    test_ai_connection,
)
from workbench.server.models import (
    AiConfigBody,
    BridgeRegisterBody,
    CreateJobBody,
    FromTemplateBody,
    OpenPathBody,
    PatchVisualsBody,
    RegenerateBeatNarrationBody,
    RegenerateBeatVisualBody,
    RegenerateBeatVisualBriefBody,
    RenderEpisodeBody,
    ReviseEpisodeBody,
    SourcePatchBody,
    StillFrameBody,
    StoryboardApproveBody,
    StoryboardRegenerateBeatBody,
    StoryboardRegenerateBody,
    StoryboardSaveBody,
    TextIngestBody,
    UpdateScriptBody,
    UrlIngestBody,
)
from workbench.server.routes.renders import api_render_episode, router as renders_router
from workbench.server.routes.sources import api_clear_sources, router as sources_router

@asynccontextmanager
async def _app_lifespan(_app: FastAPI):
    # 啟動時於背景同步一次單集註冊表，確保 App 增量更新後舊單集可自動恢復註冊
    asyncio.create_task(asyncio.to_thread(sync_episode_registry, PROJECT_ROOT))
    yield


app = FastAPI(title="Tech Explainer Studio Workbench", version="1.2.4", lifespan=_app_lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(sources_router)
app.include_router(renders_router)

if os.path.isdir(PUBLIC_DIR):
    app.mount("/public", StaticFiles(directory=PUBLIC_DIR), name="public")
MEDIA_DIR = os.path.join(PUBLIC_DIR, "media")
os.makedirs(MEDIA_DIR, exist_ok=True)
app.mount("/media", StaticFiles(directory=MEDIA_DIR), name="media")
if os.path.isdir(os.path.join(PUBLIC_DIR, "audio")):
    app.mount("/audio", StaticFiles(directory=os.path.join(PUBLIC_DIR, "audio")), name="audio")
if os.path.isdir(os.path.join(PUBLIC_DIR, "sfx")):
    app.mount("/sfx", StaticFiles(directory=os.path.join(PUBLIC_DIR, "sfx")), name="sfx")
if os.path.isdir(os.path.join(PUBLIC_DIR, "bgm")):
    app.mount("/bgm", StaticFiles(directory=os.path.join(PUBLIC_DIR, "bgm")), name="bgm")
if os.path.isdir(os.path.join(PUBLIC_DIR, "brand")):
    app.mount("/brand", StaticFiles(directory=os.path.join(PUBLIC_DIR, "brand")), name="brand")

_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
_VIDEO_EXTS = {".mp4", ".webm", ".mov"}


def _list_episode_media(episode_id: str, exts: set[str] | None = None) -> list[str]:
    ep_media_dir = os.path.join(MEDIA_DIR, episode_id)
    if not os.path.isdir(ep_media_dir):
        return []
    target_exts = exts if exts is not None else _IMAGE_EXTS
    return [
        f"media/{episode_id}/{fn}"
        for fn in sorted(os.listdir(ep_media_dir))
        if os.path.splitext(fn)[1].lower() in target_exts
    ]


def _file_sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _reset_episode_media(episode_id: str) -> None:
    """清除指定單集在 public/media/ 的舊圖片，避免覆蓋重跑時沿用過期截圖"""
    ep_media_dir = os.path.join(MEDIA_DIR, episode_id)
    if os.path.isdir(ep_media_dir):
        shutil.rmtree(ep_media_dir, ignore_errors=True)


def _sync_media_for_episode(episode_id: str, file_paths: list[str]) -> dict[str, str]:
    """將來源與附件中的圖片同步至 public/media/<episodeId>/，回傳 {原始絕對路徑: 'media/<episodeId>/檔名'}"""
    ep_media_dir = os.path.join(MEDIA_DIR, episode_id)
    os.makedirs(ep_media_dir, exist_ok=True)
    mapping: dict[str, str] = {}
    used_names: set[str] = set(os.listdir(ep_media_dir))
    dest_hashes: dict[str, str] = {}

    for src in file_paths:
        if not src or not os.path.isfile(src):
            continue
        ext = os.path.splitext(src)[1].lower()
        if ext not in _IMAGE_EXTS:
            continue
        raw_base = os.path.basename(src)
        safe_stem = re.sub(r"[^a-zA-Z0-9._-]+", "-", os.path.splitext(raw_base)[0]).strip("-") or "image"
        candidate = f"{safe_stem}{ext}"
        src_hash = _file_sha256(src)
        idx = 2
        while candidate in used_names:
            dest_check = os.path.join(ep_media_dir, candidate)
            if os.path.isfile(dest_check):
                existing_hash = dest_hashes.get(candidate)
                if existing_hash is None:
                    existing_hash = _file_sha256(dest_check)
                    dest_hashes[candidate] = existing_hash
                if existing_hash == src_hash:
                    break
            candidate = f"{safe_stem}-{idx}{ext}"
            idx += 1
        dest = os.path.join(ep_media_dir, candidate)
        if not os.path.isfile(dest) or dest_hashes.get(candidate) != src_hash:
            shutil.copyfile(src, dest)
            dest_hashes[candidate] = src_hash
        used_names.add(candidate)
        mapping[src] = f"media/{episode_id}/{candidate}"
    return mapping


@app.get("/out/{filename}")
async def api_serve_output_file(filename: str) -> FileResponse:
    """動態從目前設定的 outputDir 提供已渲染的 MP4 / PNG / SRT 檔案（支援任意磁碟路徑）"""
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name != filename or ".." in safe_name:
        raise HTTPException(status_code=400, detail="無效的檔案名稱")
    target = os.path.join(get_active_out_dir(), safe_name)
    if not os.path.isfile(target):
        raise HTTPException(status_code=404, detail="找不到輸出檔案")
    return FileResponse(target)


bridge = AntigravityBridge(PROJECT_ROOT)


def _episode_id_exists(candidate: str) -> bool:
    return (
        os.path.exists(os.path.join(EPISODES_DIR, f"{candidate}-script.json"))
        or os.path.exists(os.path.join(BRIEFS_DIR, candidate))
        or os.path.exists(os.path.join(MEDIA_DIR, candidate))
    )


def slugify_episode_id(raw: str) -> str:
    ascii_part = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    if len(ascii_part) >= 3:
        base = ascii_part[:32].strip("-")
    else:
        stamp = dt.datetime.now().strftime("%m%d-%H%M")
        base = f"ep-{stamp}-{uuid.uuid4().hex[:4]}"

    # 避免與既有單集、尚未展開的 briefs 或殘留 media 目錄撞名
    candidate = base
    idx = 2
    while _episode_id_exists(candidate):
        candidate = f"{base}-{idx}"
        idx += 1
    return candidate


# ============================================================================
# 系統與橋接狀態 API
# ============================================================================


async def _probe_active_llm_health(agy_status: dict[str, Any]) -> dict[str, Any]:
    """輕量檢查目前所選 LLM 引擎是否可連線（不消耗 Token），供側欄紅綠燈狀態顯示"""
    import socket
    from urllib.parse import urlparse

    ai_cfg = load_ai_config(PROJECT_ROOT)
    provider = ai_cfg.get("provider", "antigravity")

    if provider == "antigravity":
        return {
            "provider": provider,
            "connected": bool(agy_status.get("connected")),
            "message": str(agy_status.get("message") or ""),
        }

    def _check_tcp(url: str, timeout: float = 1.8) -> tuple[bool, str]:
        try:
            parsed = urlparse(url)
            host = parsed.hostname
            port = parsed.port or (443 if parsed.scheme == "https" else 80)
            if not host:
                return False, "無效的端點網址"
            with socket.create_connection((host, port), timeout=timeout):
                return True, "端點可連線"
        except Exception as exc:
            return False, f"無法連線至 {url} ({exc})"

    if provider in ("innolux", "gemini"):
        key = str(ai_cfg.get("innoluxApiKey") or "").strip()
        if not key:
            return {"provider": provider, "connected": False, "message": "尚未填寫 INNOLUX API Key"}
        from workbench.server.llm_runner import INNOLUX_PROXY_BASE

        ok, msg = await asyncio.to_thread(_check_tcp, INNOLUX_PROXY_BASE)
        return {"provider": provider, "connected": ok, "message": msg}

    if provider == "openai_compat":
        base = str(ai_cfg.get("openaiBaseUrl") or "").strip()
        key = str(ai_cfg.get("openaiApiKey") or "").strip()
        if not base or not key:
            return {"provider": provider, "connected": False, "message": "尚未填寫自訂 API 端點或金鑰"}
        ok, msg = await asyncio.to_thread(_check_tcp, base)
        return {"provider": provider, "connected": ok, "message": msg}

    # local (Ollama / LM Studio)
    base = str(ai_cfg.get("localBaseUrl") or "").strip()
    if not base:
        return {"provider": provider, "connected": False, "message": "尚未填寫本機 AI 端點"}
    ok, msg = await asyncio.to_thread(_check_tcp, base)
    return {"provider": provider, "connected": ok, "message": msg}


@app.get("/api/health")
async def api_health() -> dict[str, Any]:
    agy_status = await bridge.check_status()
    engine_status = await _probe_active_llm_health(agy_status)
    return {
        "ok": True,
        "version": app.version,
        "projectRoot": PROJECT_ROOT,
        "skillPath": SKILL_PATH,
        "antigravity": agy_status,
        "engine": engine_status,
    }


def _parse_changelog_markdown(md_text: str) -> list[dict[str, Any]]:
    """將 Keep a Changelog 格式解析為結構化版本清單供前端美觀呈現"""
    releases: list[dict[str, Any]] = []
    cur_release: dict[str, Any] | None = None
    cur_section: dict[str, Any] | None = None

    for raw_line in md_text.splitlines():
        line = raw_line.rstrip()
        m_ver = re.match(r"^##\s+\[([^\]]+)\](?:\s*-\s*(.+))?$", line.strip())
        if m_ver:
            cur_release = {
                "version": m_ver.group(1).strip(),
                "date": (m_ver.group(2) or "").strip(),
                "sections": [],
            }
            releases.append(cur_release)
            cur_section = None
            continue

        m_sec = re.match(r"^###\s+(.+)$", line.strip())
        if m_sec and cur_release is not None:
            cur_section = {"title": m_sec.group(1).strip(), "items": []}
            cur_release["sections"].append(cur_section)
            continue

        m_item = re.match(r"^(\s*)-\s+(.+)$", line)
        if m_item and cur_release is not None:
            if cur_section is None:
                cur_section = {"title": "更新說明", "items": []}
                cur_release["sections"].append(cur_section)
            indent = len(m_item.group(1))
            cur_section["items"].append({
                "text": m_item.group(2).strip(),
                "level": 1 if indent >= 2 else 0,
            })

    return releases


@app.get("/api/changelog")
async def api_changelog() -> dict[str, Any]:
    changelog_path = os.path.join(PROJECT_ROOT, "CHANGELOG.md")
    if not os.path.isfile(changelog_path):
        return {"version": app.version, "releases": [], "markdown": ""}
    try:
        with open(changelog_path, "r", encoding="utf-8") as f:
            md_text = f.read()
        return {
            "version": app.version,
            "releases": _parse_changelog_markdown(md_text),
            "markdown": md_text,
        }
    except Exception as exc:
        logger.warning("讀取 CHANGELOG.md 失敗: %s", exc)
        return {"version": app.version, "releases": [], "markdown": ""}


@app.post("/api/bridge/register")
async def api_bridge_register(body: BridgeRegisterBody) -> dict[str, Any]:
    bridge.save_credentials(body.lsAddress, body.csrfToken, body.projectId)
    status = await bridge.check_status()
    return {"ok": True, "antigravity": status}


@app.get("/api/ai-config")
async def api_get_ai_config() -> dict[str, Any]:
    cfg = load_ai_config(PROJECT_ROOT)
    managed_by = os.environ.get("TECH_EXPLAINER_MANAGED_BY", "").strip().lower() or None
    models_api_url = os.environ.get("SKILL_STORE_MODELS_API_URL", "").strip()
    server_models: list[dict[str, Any]] | None = None
    if managed_by == "skill-store" and models_api_url:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(models_api_url)
                if resp.status_code == 200:
                    payload = resp.json()
                    raw = payload.get("models") if isinstance(payload, dict) else None
                    server_models = raw if isinstance(raw, list) else []
                else:
                    server_models = []
        except Exception as exc:
            logger.warning("取得 Skill Store Server 模型清單失敗 (%s): %s", models_api_url, exc)
            server_models = []
    return {
        "config": cfg,
        "managedBy": managed_by,
        "serverModels": server_models,
        "resolvedOutputDir": resolve_output_dir(PROJECT_ROOT, cfg.get("outputDir")),
        "antigravity": await bridge.check_status(),
    }


@app.put("/api/ai-config")
async def api_put_ai_config(body: AiConfigBody) -> dict[str, Any]:
    saved = save_ai_config(PROJECT_ROOT, body.model_dump())
    resolved = resolve_output_dir(PROJECT_ROOT, saved.get("outputDir"))
    try:
        os.makedirs(resolved, exist_ok=True)
    except OSError as exc:
        raise HTTPException(status_code=400, detail=f"無法建立指定的輸出資料夾（{resolved}）：{exc}") from exc
    return {"ok": True, "config": saved, "resolvedOutputDir": resolved}


@app.post("/api/pick-folder")
async def api_pick_folder() -> dict[str, Any]:
    """在 Windows 桌面環境開啟原生資料夾選擇對話框"""
    if os.environ.get("ANTIGRAVITY_AGENT"):
        return {
            "ok": False,
            "inAgentSandbox": True,
            "message": "目前伺服器由 AI 沙盒啟動無法彈出視窗，請直接在輸入框貼上路徑，或改用 start-workbench.bat 啟動",
        }
    if os.name != "nt":
        return {"ok": False, "message": "僅 Windows 支援原生資料夾挑選對話框，請直接輸入路徑"}

    def _open_dialog() -> str:
        ps_script = (
            "Add-Type -AssemblyName System.Windows.Forms; "
            "$dlg = New-Object System.Windows.Forms.FolderBrowserDialog; "
            "$dlg.Description = '選擇 MP4 與 SRT 產出檔案儲存資料夾'; "
            "$dlg.ShowNewFolderButton = $true; "
            "if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { "
            "[Console]::Out.Write($dlg.SelectedPath) }"
        )
        res = subprocess.run(
            ["powershell", "-NoProfile", "-STA", "-Command", ps_script],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        return (res.stdout or "").strip()

    chosen = await asyncio.to_thread(_open_dialog)
    if not chosen:
        return {"ok": False, "cancelled": True}
    return {"ok": True, "path": chosen}


@app.post("/api/ai-config/test")
async def api_test_ai_config(body: AiConfigBody) -> dict[str, Any]:
    return await test_ai_connection(body.model_dump())


@app.get("/api/ai-config/local-models")
async def api_list_local_models(
    baseUrl: str = "http://127.0.0.1:11434/v1", apiKey: str = ""
) -> dict[str, Any]:
    models = await list_local_models(baseUrl, apiKey)
    return {"models": models}


@app.get("/api/ai-config/tts-voices")
async def api_list_tts_voices() -> dict[str, Any]:
    from scripts.build_audio import list_windows_sapi_voices

    voices = await asyncio.to_thread(list_windows_sapi_voices)
    return {"voices": voices}


@app.post("/api/ai-config/test-tts")
async def api_test_tts(body: AiConfigBody) -> dict[str, Any]:
    import base64
    import tempfile
    from scripts.build_audio import synthesize_beat

    cfg_dict = {k: str(v) for k, v in body.model_dump().items()}
    if cfg_dict.get("ttsProvider") == "innolux_tts":
        if not cfg_dict.get("innoluxTtsApiKey", "").strip():
            return {"ok": False, "message": "❌ 請先填寫 INNOLUX 語音 API Key"}
        # 試聽測試時不自動降級，確保回報 INNOLUX TTS 真實連線結果
        cfg_dict["ttsFallbackOffline"] = "false"
    with tempfile.TemporaryDirectory() as tmpdir:
        out_base = os.path.join(tmpdir, "tts_test")
        try:
            saved_fname = await synthesize_beat(
                text="歡迎使用 Tech Explainer Studio！目前透過 Innolux AI 的 Gemini TTS API 合成語音，中英文夾雜與專有名詞發音測試正常。",
                voice="zh-TW-HsiaoChenNeural",
                rate="+10%",
                out_base_path=out_base,
                tts_settings=cfg_dict,
            )
            full_path = os.path.join(tmpdir, saved_fname)
            with open(full_path, "rb") as af:
                b64 = base64.b64encode(af.read()).decode("ascii")
            mime = "audio/wav" if saved_fname.endswith(".wav") else "audio/mpeg"
            return {
                "ok": True,
                "message": f"✅ 語音合成成功（輸出格式：{saved_fname}）",
                "audioBase64": b64,
                "mimeType": mime,
            }
        except Exception as exc:
            return {"ok": False, "message": f"❌ 語音測試失敗：{exc}"}


@app.post("/api/tts/preview")
async def api_preview_tts(request: Request) -> dict[str, Any]:
    """依目前全域 TTS 設定與傳入的 voice / rate 合成簡短示範句供工作台試聽"""
    import base64
    import tempfile
    from scripts.build_audio import synthesize_beat

    try:
        payload = await request.json()
    except Exception:
        payload = {}

    voice = str(payload.get("voice") or "").strip() or "zh-TW-HsiaoChenNeural"
    rate = str(payload.get("rate") or "").strip() or "+10%"

    ai_cfg = load_ai_config(PROJECT_ROOT)
    cfg_dict = {k: str(v) for k, v in ai_cfg.items()}
    if cfg_dict.get("ttsProvider") == "innolux_tts":
        if not cfg_dict.get("innoluxTtsApiKey", "").strip():
            return {"ok": False, "message": "❌ 請先至「AI 引擎設定」填寫 INNOLUX 語音 API Key"}
        cfg_dict["ttsFallbackOffline"] = "false"

    sample_text = "歡迎收看這支技術解說影片，這是目前的語音與語速試聽效果。"
    with tempfile.TemporaryDirectory() as tmpdir:
        out_base = os.path.join(tmpdir, "tts_preview")
        try:
            saved_fname = await synthesize_beat(
                text=sample_text,
                voice=voice,
                rate=rate,
                out_base_path=out_base,
                tts_settings=cfg_dict,
            )
            full_path = os.path.join(tmpdir, saved_fname)
            with open(full_path, "rb") as af:
                b64 = base64.b64encode(af.read()).decode("ascii")
            mime = "audio/wav" if saved_fname.endswith(".wav") else "audio/mpeg"
            return {
                "ok": True,
                "audioBase64": b64,
                "mimeType": mime,
            }
        except Exception as exc:
            return {"ok": False, "message": f"❌ 試聽合成失敗：{exc}"}


# ============================================================================
# 五大來源即時解析與管理 API
# ============================================================================


# ============================================================================
# 任務打包與派發 Antigravity 製片管線
# ============================================================================

DURATION_DESC = {
    "auto": "依來源資訊量自動拿捏最佳長度（通常約 8～16 個分鏡 Beat）",
    "short": "短精華節奏：約 1.5～2 分鐘（約 8～11 個分鏡 Beat，直擊痛點與核心結論）",
    "standard": "標準深度解說：約 3～4 分鐘（約 15～22 個分鏡 Beat，完整展開背景、架構對比與實戰步驟）",
    "deep": "完整深度拆解：5～6 分鐘（約 25～34 個分鏡 Beat，深入細節與完整案例脈絡）",
    "long": "超長深度完整版：8～10 分鐘（35～50 個分鏡 Beat 以上，完整展開所有章節、案例與實作細節，切勿草率濃縮）",
}


def _format_duration_desc(
    duration_preset: str,
    custom_duration_sec: int | None,
    source_mode: str = "rewrite",
) -> str:
    if source_mode == "verbatim" and duration_preset == "auto":
        return (
            "【依原稿完整長度（忠於逐字稿模式）】：嚴禁因幕數上限而刪減、壓縮或改寫原稿！"
            "請完整保留來源逐字稿的所有內容與語句，依自然語意切分為多個 6～12 秒的分鏡 Beat"
            "（原稿多長就切多少個 Beat，不限於 8～16 幕）。"
        )
    if duration_preset == "custom":
        sec = max(5, min(900, int(custom_duration_sec or 15)))
        est_chars = max(18, round(sec * 4.2))
        est_beats = max(1, round(sec / 8))
        if sec <= 12:
            beat_rule = "嚴格僅限 1～2 個分鏡 Beat"
        elif sec <= 24:
            beat_rule = f"嚴格控制在 {est_beats} 個分鏡 Beat（最多不超過 {est_beats + 1} 幕）"
        else:
            beat_rule = f"約 {max(2, est_beats - 1)}～{est_beats + 1} 個分鏡 Beat"
        return (
            f"【使用者自訂精準片長】：目標總時長約 {sec} 秒（{beat_rule}，全片總口播約 {est_chars} 字）。"
            f"請嚴格遵守此秒數與分鏡上限，切勿擅自擴充成標準長片；若為 1～2 幕測試用超短片，精簡聚焦單一核心重點即可！"
        )
    return DURATION_DESC.get(duration_preset, DURATION_DESC["auto"])

TONE_DESC = {
    "popular": "通俗科普風格：用生活化比喻破題，讓非技術背景觀眾也能秒懂核心價值",
    "hardcore": "硬核工程師拆解：直指底層架構、權限邊界、資料流與系統設計取捨，乾貨滿滿",
    "tutorial": "手把手步驟實戰：強調「痛點 → Step 1/2/3 操作閉環 → 避坑指南」，看完馬上能照做",
}

VISUAL_STYLE_DESC = {
    "mixed": "全類別豐富混搭（預設）：從 101+1 種內建積木中均衡挑選對比、數據、流程、結構、程式碼、文字動態與情境積木，嚴格禁止重複！",
    "data": "偏重數據與看板圖表：優先多採用 `bar-chart`、`stat-counter`、`donut-chart`、`funnel-flow`、`browser-mockup`、`checklist-table` 等量化視覺，且每一幕嚴格不重複！",
    "arch": "偏重系統架構與程式碼：優先多採用 `sequence-diagram`、`code-diff`、`file-tree`、`topology-flow`、`sandbox-diagram`、`system-prompt`、`pyramid-layers`、`mind-map`，且每一幕嚴格不重複！",
    "mockup": "偏重互動情境與步驟教學：優先多採用 `chat-bubbles`、`browser-mockup`、`phone-mockup`、`before-after`、`milestone-timeline`、`step-pipeline`、`faq-cards`，且每一幕嚴格不重複！",
}


def _build_brief_and_prompt(
    episode_id: str,
    comp_id: str,
    body: CreateJobBody,
    packaged_sources: list[dict[str, Any]],
    brief_path: str,
    require_storyboard_review: bool = False,
) -> str:
    mode_instruction = (
        "【嚴格忠於逐字稿模式】：來源中包含使用者已寫好的口播逐字稿。請保留原稿語意與字句（僅做必要的繁體中文台灣標點與斷句微調），將逐字稿合理切分為多個 6～12 秒的 Beat，並為每一幕配置最貼切的視覺積木與高亮關鍵字。"
        if body.sourceMode == "verbatim"
        else "【AI 統整改寫解說模式】：請消化下方所有參考來源與使用者需求，去蕪存菁，撰寫節奏明快、懸念破題、邏輯層層遞進的台灣繁中科技解說口播劇本。"
    )

    lines = [
        f"# 製片任務需求書：`{episode_id}`",
        "",
        "## 1. 核心製片規格",
        f"- **目標單集 ID (`episodeId`)**：`{episode_id}`",
        f"- **Remotion Composition ID**：`{comp_id}`",
        f"- **劇本輸出路徑**：`d:\\Git\\tech-explainer-studio\\src\\episodes\\{episode_id}-script.json`",
        f"- **配音聲線 (`voice`)**：`{body.voice}`",
        f"- **語速 (`rate`)**：`{body.rate}`",
        f"- **預設視覺主題 (`themeName`)**：`{body.themeName}`",
        f"- **頻道名稱 (`channelName`)**：`{body.channelName}`",
        f"- **來源處理模式**：{mode_instruction}",
        f"- **目標片長設定**：{_format_duration_desc(body.durationPreset, body.customDurationSec, body.sourceMode)}",
        f"- **受眾與口吻**：{TONE_DESC.get(body.tonePreset, TONE_DESC['popular'])}",
        f"- **視覺積木選用傾向**：{VISUAL_STYLE_DESC.get(body.visualStylePreset, VISUAL_STYLE_DESC['mixed'])}",
        "- **【嚴格不重複鐵律】**：專案現已內建 101+1 種 `visual.type`，同一支影片在 100 幕以內，**每一幕都必須選用不同的 `visual.type`，每種積木最多只能出現 1 次！**",
        "- **【單行字幕與標點規範】**：每條 `subtitleLines` 請落在自然單行長度（約 18～28 個中文字、中英混排不超過 29 個全形寬度），既不要過長折行到第二行，也不要切出少於 10 字的零碎短句；且 `narration` 與 `subtitleLines` **嚴禁使用分號（`；` 或 `;`）**，請一律改用逗號（`，`）或句號（`。`）。",
        "",
        "## 2. 使用者需求說明",
        body.prompt.strip() or "（請依據下方掛載的來源素材，自動提煉最具吸引力的主題標題與解說脈絡）",
        "",
        f"## 3. 掛載來源素材（共 {len(packaged_sources)} 項）",
    ]

    multimodal_files: list[str] = []
    agent_fetch_urls: list[str] = []

    if not packaged_sources:
        lines.append("\n（無外部附加來源，請直接根據使用者需求說明發揮撰寫）")
    else:
        for idx, src in enumerate(packaged_sources, start=1):
            lines.append(f"\n### 來源 {idx}：[{src['kind'].upper()}] {src['title']}")
            if src.get("url"):
                lines.append(f"- 原始連結：{src['url']}")
            if src.get("keepOriginalForMultimodal") and src.get("packagedOriginalPath"):
                multimodal_files.append(src["packagedOriginalPath"])
                lines.append(
                    f"- **多模態原檔路徑（請務必用 read_file 工具直接檢視此圖片／PDF）**：`{src['packagedOriginalPath']}`"
                )
            ext_imgs = src.get("extractedImages") or []
            if ext_imgs:
                lines.append(
                    f"- **文件自動萃取視覺圖片（共 {len(ext_imgs)} 張，請用 read_file 工具檢視以參考畫面排版與圖表細節）**："
                )
                for img in ext_imgs:
                    img_p = img.get("packagedPath") or img.get("path")
                    if img_p:
                        multimodal_files.append(img_p)
                        lbl = img.get("label") or img.get("filename") or "圖片"
                        lines.append(f"  - {lbl}：`{img_p}`")
            if src.get("needsAgentFetch") and src.get("url"):
                agent_fetch_urls.append(src["url"])
                lines.append(
                    "- ⚠️ 注意：預解析階段此連結為動態渲染或無公開字幕，請視需要搭配網頁／搜尋工具補充細節。"
                )
            lines.append("\n```markdown")
            lines.append((src.get("content") or "").strip())
            lines.append("```")

    lines.extend([
        "",
        "## 4. 可直接置入影片的圖片素材路徑（供 `image-spotlight` 與 `image-split` 使用）",
    ])
    synced_media = _sync_media_for_episode(episode_id, multimodal_files)
    all_media = _list_episode_media(episode_id)
    if all_media:
        lines.append(
            "以下圖片已同步至 `public/media/`，可依需求使用 `image-cursor-walkthrough`（滑鼠游標點擊教學）、`image-callout-pins`（①②③ 區域標註）、`image-sequence-steps`（多圖步驟輪播）、`image-spotlight`（局部縮放聚光燈標註）或 `image-split`（原圖＋重點圖文並列）將原圖放入影片動畫解說，並將 `imagePath` 設為下方路徑："
        )
        for m_rel in all_media:
            lines.append(f"- `{m_rel}`")
    else:
        lines.append("（本次無可直接置入的點陣圖片）")

    os.makedirs(os.path.dirname(brief_path), exist_ok=True)
    with open(brief_path, "w", encoding="utf-8") as bf:
        bf.write("\n".join(lines) + "\n")

    # 組裝發送給 Antigravity ConversationService 的精準執行提示詞
    out_mp4_path = os.path.join(get_active_out_dir(), f"{episode_id}.mp4")
    render_step = (
        f'4. 執行完整 MP4 渲染：`npx remotion render src/index.ts {comp_id} "{out_mp4_path}" '
        f'--props="{{\\"themeName\\":\\"{body.themeName}\\",\\"channelName\\":\\"{body.channelName}\\",\\"showSubtitles\\":true,\\"showBranding\\":true,\\"enableVoiceover\\":true,\\"enableSfx\\":true}}"`'
        if body.autoRenderMp4
        else "4. 本次為「先產出劇本＋語音預覽」模式：只要確認 `<episodeId>-timeline.json` 已產生且 `npm run typecheck` 通過即可結束任務，無須執行耗時的 MP4 渲染。"
    )

    mm_notice = ""
    if multimodal_files:
        mm_list = "\n".join(f"  - `{p}`" for p in multimodal_files)
        mm_notice = f"\n特別注意：本次包含圖片或 PDF 原始素材，請一併用 `read_file` 檢視以下檔案：\n{mm_list}\n"

    url_notice = ""
    if agent_fetch_urls:
        u_list = "\n".join(f"  - {u}" for u in agent_fetch_urls)
        url_notice = f"\n若有需要補充閱讀以下動態連結，可使用搜尋或網頁讀取工具：\n{u_list}\n"

    if require_storyboard_review:
        storyboard_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")
        agent_prompt = f"""請在工作區 `d:\\Git\\tech-explainer-studio` 執行「第一階段：分鏡大綱規劃」（單集 ID：`{episode_id}`）：

請先同時讀取以下兩個檔案：
1. 製片技能規範：`{SKILL_PATH}`
2. 本集完整需求與已解析來源素材包：`{brief_path}`
{mm_notice}{url_notice}
接著請嚴格依序完成（全程使用繁體中文台灣用語，無須詢問問題，直接自主完成）：
1. 根據需求書規劃完整分鏡企劃大綱，將純 JSON 寫入 `d:\\Git\\tech-explainer-studio\\briefs\\{episode_id}\\storyboard.json`。
2. `storyboard.json` 結構如下（從專案內建 **102 種視覺積木** 挑選不重複的 `visualType`，每 3 幕圖表之間穿插 1 幕 `typography` 文字動態積木）：
```json
{{
  "episodeId": "{episode_id}",
  "title": "繁體中文影片標題",
  "voice": "{body.voice}",
  "rate": "{body.rate}",
  "fps": 30,
  "beats": [
    {{
      "id": "beat-01",
      "chapter": {{ "badgeText": "1", "title": "章節短標（僅轉折幕需要，否則為 null）", "bgPattern": "grid" }},
      "narration": "口播旁白全文（嚴禁分號）",
      "subtitleLines": ["自然單行字幕1", "自然單行字幕2"],
      "highlights": ["關鍵詞1", "關鍵詞2"],
      "sfx": "whoosh",
      "transition": "zoom-in",
      "visualType": "選用的積木 type",
      "visualBrief": "一句話具體描述這幕畫面要呈現的資訊重點與視覺構圖"
    }}
  ]
}}
```
3. **重要**：本階段請**只寫入 `storyboard.json`**，**切勿寫入 `-script.json`，也切勿執行 `build_audio.py`**；寫完檔案確認 JSON 格式正確即可結束任務，等待人員審核。
"""
        return agent_prompt

    agent_prompt = f"""請在工作區 `d:\\Git\\tech-explainer-studio` 執行自動化製片任務（單集 ID：`{episode_id}`）：

請先同時讀取以下兩個檔案：
1. 製片技能規範：`{SKILL_PATH}`
2. 本集完整需求與已解析來源素材包：`{brief_path}`
{mm_notice}{url_notice}
接著請嚴格依序完成（全程使用繁體中文台灣用語，無須詢問問題，直接自主完成）：
1. 根據需求書撰寫高品質分鏡劇本並寫入 `d:\\Git\\tech-explainer-studio\\src\\episodes\\{episode_id}-script.json`（voice 設為 `{body.voice}`，rate 設為 `{body.rate}`；請從專案內建的 **102 種視覺積木** 中挑選，**同一集內嚴格禁止重複使用任何一種 `visual.type`**，且每 3 幕圖表之間務必穿插 1 幕 `typography` 文字動態積木當作視覺呼吸點！）。
2. 在 `d:\\Git\\tech-explainer-studio` 執行：`.\\.venv\\Scripts\\python.exe scripts/build_audio.py --script src/episodes/{episode_id}-script.json --dedup-visuals` 合成台灣繁中語音、自動檢查視覺去重並產出 `{episode_id}-timeline.json` 與 `out/{episode_id}.srt`（腳本會自動同步 `src/episodes/registry.ts`）。
3. 執行 `npm run typecheck` 確認所有型別零錯誤（若有錯誤請立即修正）。
{render_step}
"""
    return agent_prompt


def _build_expand_storyboard_prompt(
    episode_id: str,
    comp_id: str,
    storyboard_path: str,
    brief_path: str,
    job: dict[str, Any] | None,
) -> str:
    voice = (job or {}).get("voice", "zh-TW-HsiaoChenNeural")
    rate = (job or {}).get("rate", "+10%")
    theme_name = (job or {}).get("themeName", "innoluxDark")
    channel_name = (job or {}).get("channelName", "YuKai AI影片")
    auto_render = bool((job or {}).get("autoRenderMp4", False))
    out_mp4_path = os.path.join(get_active_out_dir(), f"{episode_id}.mp4")
    render_step = (
        f'4. 執行完整 MP4 渲染：`npx remotion render src/index.ts {comp_id} "{out_mp4_path}" '
        f'--props="{{\\"themeName\\":\\"{theme_name}\\",\\"channelName\\":\\"{channel_name}\\",\\"showSubtitles\\":true,\\"showBranding\\":true,\\"enableVoiceover\\":true,\\"enableSfx\\":true}}"`'
        if auto_render
        else "4. 確認 `<episodeId>-timeline.json` 已產生且 `npm run typecheck` 通過即可結束任務，無須執行耗時的 MP4 渲染。"
    )
    return f"""請在工作區 `d:\\Git\\tech-explainer-studio` 執行「第二階段：依審核後分鏡大綱展開劇本與合成語音」（單集 ID：`{episode_id}`）：

請先讀取以下檔案：
1. 製片技能規範：`{SKILL_PATH}`
2. **人員已審核確認的分鏡大綱（以此為準）**：`{storyboard_path}`
3. 本集需求與來源素材包（補充數據與細節用）：`{brief_path}`

接著請嚴格依序完成（全程使用繁體中文台灣用語，無須詢問問題，直接自主完成）：
1. 嚴格保留 `storyboard.json` 的幕數、順序、`title`、`narration`、`subtitleLines`、`chapter`、`visualBrief` 與每幕指定的 `visualType`（並依 `visualBrief` 展開完整的 `visual` 物件），寫入 `d:\\Git\\tech-explainer-studio\\src\\episodes\\{episode_id}-script.json`（voice 設為 `{voice}`，rate 設為 `{rate}`）。
2. 在 `d:\\Git\\tech-explainer-studio` 執行：`.\\.venv\\Scripts\\python.exe scripts/build_audio.py --script src/episodes/{episode_id}-script.json --dedup-visuals` 合成語音與時間軸。
3. 執行 `npm run typecheck` 確認型別零錯誤。
{render_step}
"""


def _update_job_fields(job_id: str, **updates: Any) -> None:
    jobs = load_jobs()
    for j in jobs:
        if j.get("jobId") == job_id:
            j.update(updates)
            break
    save_jobs(jobs)


def _fix_script_media_paths(episode_id: str, script_obj: dict[str, Any]) -> None:
    """確保所有圖片／錄影積木的 imagePath 指向本集真實存在的 media 檔案，杜絕 LLM 幻覺路徑破圖"""
    available = _list_episode_media(episode_id)
    if not available:
        return
    avail_set = set(available)
    fallback_idx = 0
    single_image_types = (
        "image-spotlight",
        "image-split",
        "image-cursor-walkthrough",
        "image-callout-pins",
        "lower-third-card",
    )
    for beat in script_obj.get("beats") or []:
        if not isinstance(beat, dict):
            continue
        vis = beat.get("visual")
        if not isinstance(vis, dict):
            continue
        vtype = vis.get("type")
        if vtype in single_image_types:
            cur = str(vis.get("imagePath") or "").strip()
            if cur not in avail_set:
                vis["imagePath"] = available[fallback_idx % len(available)]
                fallback_idx += 1
        elif vtype == "image-sequence-steps":
            steps = vis.get("steps")
            if isinstance(steps, list):
                for st in steps:
                    if isinstance(st, dict):
                        cur = str(st.get("imagePath") or "").strip()
                        if cur not in avail_set:
                            st["imagePath"] = available[fallback_idx % len(available)]
                            fallback_idx += 1


async def _run_direct_llm_storyboard(
    job_id: str,
    episode_id: str,
    body: CreateJobBody,
    brief_path: str,
    multimodal_paths: list[str],
    ai_cfg: dict[str, Any],
) -> None:
    """階段一：僅呼叫 Pass 1 規劃輕量分鏡大綱並寫入 briefs/<id>/storyboard.json"""
    try:
        provider_label = ai_cfg.get("provider", "local")
        _update_job_fields(
            job_id,
            runState="RUN_STATE_RUNNING",
            phase="storyboard_planning",
            summary=f"正在呼叫 {provider_label} 模型規劃分鏡大綱...",
        )
        with open(brief_path, "r", encoding="utf-8") as bf:
            brief_md = bf.read()

        sb = await plan_storyboard_direct(
            ai_cfg=ai_cfg,
            episode_id=episode_id,
            voice=body.voice,
            rate=body.rate,
            brief_markdown=brief_md,
            multimodal_paths=multimodal_paths,
        )
        sb_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")
        os.makedirs(os.path.dirname(sb_path), exist_ok=True)
        with open(sb_path, "w", encoding="utf-8") as sf:
            json.dump(sb, sf, ensure_ascii=False, indent=2)

        _update_job_fields(
            job_id,
            runState="RUN_STATE_IDLE",
            phase="storyboard_ready",
            titleHint=sb.get("title") or episode_id,
            summary=f"分鏡大綱已就緒（共 {len(sb.get('beats') or [])} 幕），請審核或修改後確認生成",
        )
    except Exception as exc:
        _update_job_fields(
            job_id,
            runState="RUN_STATE_FAILED",
            summary=f"分鏡大綱規劃失敗：{exc}",
        )


async def _run_direct_llm_expand_storyboard(
    job_id: str,
    episode_id: str,
    storyboard: dict[str, Any],
    brief_path: str,
    ai_cfg: dict[str, Any],
    auto_render: bool = False,
    theme_name: str = "innoluxDark",
    channel_name: str = "YuKai AI影片",
) -> None:
    """階段二：依人員審核後的 storyboard 展開完整 script.json 並執行語音合成"""
    try:
        provider_label = ai_cfg.get("provider", "local")
        _update_job_fields(
            job_id,
            runState="RUN_STATE_RUNNING",
            phase="generating_episode",
            summary=f"正在呼叫 {provider_label} 模型將確認後分鏡展開為 102 種積木劇本...",
        )
        brief_md = ""
        if os.path.exists(brief_path):
            with open(brief_path, "r", encoding="utf-8") as bf:
                brief_md = bf.read()

        script_obj = await expand_storyboard_to_script(
            ai_cfg=ai_cfg,
            storyboard=storyboard,
            episode_id=episode_id,
            brief_markdown=brief_md,
        )
        _fix_script_media_paths(episode_id, script_obj)
        script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
        with open(script_path, "w", encoding="utf-8") as sf:
            json.dump(script_obj, sf, ensure_ascii=False, indent=2)

        _update_job_fields(
            job_id,
            summary="劇本已展開，正在透過 Edge TTS 合成語音與對齊毫秒時間軸...",
        )
        await build_episode(script_path, force_regen=False)

        if auto_render:
            _update_job_fields(job_id, summary="語音時間軸已完成，正在啟動 MP4 渲染...")
            await api_render_episode(
                episode_id,
                RenderEpisodeBody(
                    variant="full",
                    themeName=theme_name,
                    channelName=channel_name,
                ),
            )

        _update_job_fields(job_id, runState="RUN_STATE_IDLE", phase="done", summary="製片完成")
    except Exception as exc:
        _update_job_fields(
            job_id,
            runState="RUN_STATE_FAILED",
            summary=f"展開生成失敗：{exc}",
        )


async def _run_direct_llm_job(
    job_id: str,
    episode_id: str,
    body: CreateJobBody,
    brief_path: str,
    multimodal_paths: list[str],
    ai_cfg: dict[str, Any],
) -> None:
    try:
        provider_label = ai_cfg.get("provider", "local")
        _update_job_fields(
            job_id,
            runState="RUN_STATE_RUNNING",
            summary=f"正在呼叫 {provider_label} 模型撰寫分鏡劇本 JSON...",
        )
        with open(brief_path, "r", encoding="utf-8") as bf:
            brief_md = bf.read()

        script_obj = await generate_script_direct(
            ai_cfg=ai_cfg,
            episode_id=episode_id,
            voice=body.voice,
            rate=body.rate,
            brief_markdown=brief_md,
            multimodal_paths=multimodal_paths,
        )
        _fix_script_media_paths(episode_id, script_obj)
        script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
        with open(script_path, "w", encoding="utf-8") as sf:
            json.dump(script_obj, sf, ensure_ascii=False, indent=2)

        _update_job_fields(
            job_id,
            summary="劇本已產出，正在透過 Edge TTS 合成台灣繁中語音與對齊影格...",
        )
        await build_episode(script_path, force_regen=False)

        if body.autoRenderMp4:
            _update_job_fields(job_id, summary="語音時間軸已完成，正在啟動 MP4 渲染...")
            await api_render_episode(
                episode_id,
                RenderEpisodeBody(
                    variant="full",
                    themeName=body.themeName,
                    channelName=body.channelName,
                ),
            )

        _update_job_fields(job_id, runState="RUN_STATE_IDLE", summary="製片完成")
    except Exception as exc:
        _update_job_fields(
            job_id,
            runState="RUN_STATE_FAILED",
            summary=f"生成失敗：{exc}",
        )


async def _run_direct_llm_revision(
    job_id: str,
    episode_id: str,
    instruction: str,
    ai_cfg: dict[str, Any],
    attachment_markdown: str = "",
    multimodal_paths: list[str] | None = None,
) -> None:
    try:
        script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
        with open(script_path, "r", encoding="utf-8") as sf:
            cur_script = json.load(sf)

        _update_job_fields(
            job_id,
            runState="RUN_STATE_RUNNING",
            summary="正在呼叫 AI 模型修改劇本 JSON...",
        )
        updated_script = await revise_script_direct(
            ai_cfg,
            cur_script,
            instruction,
            attachment_markdown=attachment_markdown,
            multimodal_paths=multimodal_paths,
        )
        _fix_script_media_paths(episode_id, updated_script)
        with open(script_path, "w", encoding="utf-8") as sf:
            json.dump(updated_script, sf, ensure_ascii=False, indent=2)

        _update_job_fields(job_id, summary="正在重新合成變更段落語音與時間軸...")
        await build_episode(script_path, force_regen=False)
        _update_job_fields(job_id, runState="RUN_STATE_IDLE", summary="修改完成")
    except Exception as exc:
        _update_job_fields(
            job_id,
            runState="RUN_STATE_FAILED",
            summary=f"修改失敗：{exc}",
        )


@app.post("/api/jobs")
async def api_create_job(body: CreateJobBody) -> dict[str, Any]:
    staged = load_staged_sources()
    if body.sourceIds:
        selected = [s for s in staged if s["id"] in set(body.sourceIds)]
    else:
        selected = [s for s in staged if s.get("enabled", True)]

    if not body.prompt.strip() and not selected:
        raise HTTPException(status_code=400, detail="請至少輸入需求描述或掛載一項來源素材")

    raw_ep_id = body.episodeId.strip()
    if body.overwriteExisting and re.match(r"^[A-Za-z0-9_-]{1,64}$", raw_ep_id):
        episode_id = raw_ep_id
    else:
        hint = raw_ep_id or body.prompt.strip()[:30] or (
            selected[0]["title"] if selected else "episode"
        )
        episode_id = slugify_episode_id(hint)
    comp_id = to_composition_id(episode_id)

    ep_brief_dir = os.path.join(BRIEFS_DIR, episode_id)
    ep_sources_dir = os.path.join(ep_brief_dir, "sources")
    if body.overwriteExisting:
        if os.path.isdir(ep_sources_dir):
            shutil.rmtree(ep_sources_dir, ignore_errors=True)
        _reset_episode_media(episode_id)
    os.makedirs(ep_sources_dir, exist_ok=True)

    packaged_sources: list[dict[str, Any]] = []
    multimodal_paths: list[str] = []
    for s in selected:
        copied = dict(s)
        orig = s.get("originalPath") or s.get("packagedOriginalPath")
        if orig and os.path.exists(orig):
            dest_orig = os.path.join(ep_sources_dir, f"{s['id']}_{os.path.basename(orig)}")
            if os.path.abspath(orig) != os.path.abspath(dest_orig):
                shutil.copyfile(orig, dest_orig)
            copied["packagedOriginalPath"] = dest_orig
            if s.get("keepOriginalForMultimodal"):
                multimodal_paths.append(dest_orig)

        raw_imgs = s.get("extractedImages") or []
        if raw_imgs:
            pkg_media_dir = os.path.join(ep_sources_dir, f"{s['id']}_media")
            os.makedirs(pkg_media_dir, exist_ok=True)
            pkg_imgs: list[dict[str, Any]] = []
            for img in raw_imgs:
                img_src = img.get("packagedPath") or img.get("path")
                if not img_src or not os.path.isfile(img_src):
                    continue
                fname = os.path.basename(img.get("filename") or img_src)
                dest_img = os.path.join(pkg_media_dir, fname)
                if os.path.abspath(img_src) != os.path.abspath(dest_img):
                    shutil.copyfile(img_src, dest_img)
                img_copy = dict(img)
                img_copy["packagedPath"] = dest_img
                pkg_imgs.append(img_copy)
                if len(multimodal_paths) < 12:
                    multimodal_paths.append(dest_img)
            copied["extractedImages"] = pkg_imgs

        packaged_sources.append(copied)

    # 保存完整素材快照，供日後「立即重新產生」與「回填拆解輸入畫面」100% 還原
    sources_snapshot_path = os.path.join(ep_brief_dir, "sources.json")
    with open(sources_snapshot_path, "w", encoding="utf-8") as sf:
        json.dump(packaged_sources, sf, ensure_ascii=False, indent=2)

    brief_path = os.path.join(ep_brief_dir, "BRIEF.md")
    # 若為覆蓋重新建立任務，清除舊 storyboard.json 避免誤判
    old_sb_path = os.path.join(ep_brief_dir, "storyboard.json")
    if body.overwriteExisting and os.path.exists(old_sb_path):
        try:
            os.remove(old_sb_path)
        except OSError:
            pass
    agent_prompt = _build_brief_and_prompt(
        episode_id,
        comp_id,
        body,
        packaged_sources,
        brief_path,
        require_storyboard_review=body.requireStoryboardReview,
    )

    short_title = (
        body.prompt.strip().splitlines()[0][:26]
        if body.prompt.strip()
        else (packaged_sources[0]["title"][:26] if packaged_sources else episode_id)
    )

    ai_cfg = load_ai_config(PROJECT_ROOT)
    provider = ai_cfg.get("provider", "antigravity")
    job_id = f"job-{uuid.uuid4().hex[:8]}"

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        conv_info = {
            "runner": provider,
            "conversationId": f"direct-llm-{job_id}",
            "runState": "RUN_STATE_RUNNING",
        }
    else:
        conv_info = await bridge.create_conversation(
            title=f"🎬 製片：{short_title}",
            prompt_text=agent_prompt,
            model=body.model,
            tags=["tech-explainer-workbench", episode_id],
        )

    effective_model = (
        ai_cfg.get("innoluxModel") or body.model
        if provider in ("innolux", "gemini")
        else ai_cfg.get("openaiModel") or body.model
        if provider == "openai_compat"
        else ai_cfg.get("localModel") or body.model
        if provider == "local"
        else body.model
    )

    job_record = {
        "jobId": job_id,
        "episodeId": episode_id,
        "compositionId": comp_id,
        "titleHint": short_title,
        "prompt": body.prompt,
        "sourceCount": len(packaged_sources),
        "sourceMode": body.sourceMode,
        "durationPreset": body.durationPreset,
        "customDurationSec": body.customDurationSec,
        "tonePreset": body.tonePreset,
        "visualStylePreset": body.visualStylePreset,
        "model": effective_model,
        "themeName": body.themeName,
        "voice": body.voice,
        "rate": body.rate,
        "channelName": body.channelName,
        "autoRenderMp4": body.autoRenderMp4,
        "requireStoryboardReview": body.requireStoryboardReview,
        "phase": "storyboard_planning" if body.requireStoryboardReview else "generating_episode",
        "briefPath": brief_path,
        "runner": conv_info["runner"],
        "conversationId": conv_info["conversationId"],
        "runState": conv_info["runState"],
        "createdAt": int(time.time() * 1000),
    }

    jobs = load_jobs()
    if body.overwriteExisting:
        jobs = [j for j in jobs if j.get("episodeId") != episode_id]
    jobs.insert(0, job_record)
    save_jobs(jobs)

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        coro = (
            _run_direct_llm_storyboard(
                job_id, episode_id, body, brief_path, multimodal_paths, ai_cfg
            )
            if body.requireStoryboardReview
            else _run_direct_llm_job(
                job_id, episode_id, body, brief_path, multimodal_paths, ai_cfg
            )
        )
        asyncio.create_task(coro)

    if body.clearStagedAfterSubmit:
        await api_clear_sources()

    return {"ok": True, "job": job_record}


async def _load_episode_saved_sources(episode_id: str) -> list[dict[str, Any]]:
    """
    讀取單集當初建立任務時的來源素材清單：
    1. 優先讀取 briefs/<episodeId>/sources.json 完整快照
    2. 向下相容舊任務：從 briefs/<episodeId>/sources/ 原始檔或 BRIEF.md 智慧還原
    """
    ep_brief_dir = os.path.join(BRIEFS_DIR, episode_id)
    snapshot_path = os.path.join(ep_brief_dir, "sources.json")
    if os.path.exists(snapshot_path):
        try:
            with open(snapshot_path, "r", encoding="utf-8") as sf:
                data = json.load(sf)
                if isinstance(data, list):
                    return data
        except Exception:
            pass

    restored: list[dict[str, Any]] = []
    ep_sources_dir = os.path.join(ep_brief_dir, "sources")
    if os.path.isdir(ep_sources_dir):
        for fname in sorted(os.listdir(ep_sources_dir)):
            fpath = os.path.join(ep_sources_dir, fname)
            if not os.path.isfile(fpath):
                continue
            # 還原原始檔名（去掉 src-xxxx_ 前綴）
            display_name = re.sub(r"^src-[0-9a-f]+_", "", fname) or fname
            with open(fpath, "rb") as rf:
                raw_bytes = rf.read()
            tmp_dir = os.path.join(ep_brief_dir, "_reparse", uuid.uuid4().hex[:8])
            item = await ingest_uploaded_file(display_name, raw_bytes, tmp_dir)
            item["id"] = f"src-{uuid.uuid4().hex[:8]}"
            item["enabled"] = True
            item["packagedOriginalPath"] = fpath
            item["originalPath"] = fpath
            item["createdAt"] = int(time.time() * 1000)
            restored.append(item)
            shutil.rmtree(tmp_dir, ignore_errors=True)
        if restored:
            return restored

    # 若沒有檔案素材（例如純貼文字或網址），嘗試從 BRIEF.md 萃取來源區塊
    brief_path = os.path.join(ep_brief_dir, "BRIEF.md")
    if os.path.exists(brief_path):
        try:
            with open(brief_path, "r", encoding="utf-8") as bf:
                brief_txt = bf.read()
            matches = re.findall(
                r"### 來源 \d+：\[([A-Z]+)\]\s*(.+?)\n([\s\S]*?)```markdown\n([\s\S]*?)\n```",
                brief_txt,
            )
            for kind_upper, title, meta_block, body_txt in matches:
                kind = kind_upper.lower()
                if kind not in ("url", "youtube", "file", "image", "text"):
                    kind = "text"
                url_m = re.search(r"- 原始連結：(.+)", meta_block)
                clean_body = body_txt.strip()
                restored.append({
                    "id": f"src-{uuid.uuid4().hex[:8]}",
                    "kind": kind,
                    "title": title.strip(),
                    **({"url": url_m.group(1).strip()} if url_m else {}),
                    "enabled": True,
                    "status": "ready",
                    "warning": "",
                    "charCount": len(clean_body),
                    "estimatedSec": max(1, round(len(clean_body) / 4.3)),
                    "content": clean_body,
                    "createdAt": int(time.time() * 1000),
                })
        except Exception:
            pass
    return restored


def _build_draft_from_episode(
    episode_id: str,
    job: dict[str, Any] | None,
    script: dict[str, Any] | None,
) -> dict[str, Any]:
    j = job or {}
    s = script or {}
    return {
        "episodeId": episode_id,
        "prompt": str(j.get("prompt") or ""),
        "sourceMode": j.get("sourceMode") or "rewrite",
        "durationPreset": j.get("durationPreset") or "auto",
        "customDurationSec": j.get("customDurationSec"),
        "tonePreset": j.get("tonePreset") or "popular",
        "visualStylePreset": j.get("visualStylePreset") or "mixed",
        "model": j.get("model") or "flash",
        "themeName": j.get("themeName") or "innoluxDark",
        "voice": j.get("voice") or s.get("voice") or "zh-TW-HsiaoChenNeural",
        "rate": j.get("rate") or s.get("rate") or "+10%",
        "channelName": j.get("channelName") or "YuKai AI影片",
        "autoRenderMp4": bool(j.get("autoRenderMp4", False)),
    }


@app.post("/api/episodes/{episode_id}/restore-to-composer")
async def api_restore_episode_to_composer(episode_id: str) -> dict[str, Any]:
    """將指定單集當初的輸入條件與參考素材還原回拆解畫面（取代目前暫存區素材）"""
    if not re.match(r"^[A-Za-z0-9_-]{1,64}$", episode_id):
        raise HTTPException(status_code=400, detail="無效的單集 ID")

    jobs = load_jobs()
    job = next((j for j in jobs if j.get("episodeId") == episode_id), None)
    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    script_data = None
    if os.path.exists(script_path):
        try:
            with open(script_path, "r", encoding="utf-8") as sf:
                script_data = json.load(sf)
        except Exception:
            script_data = None

    saved_sources = await _load_episode_saved_sources(episode_id)

    # 清空目前暫存區，改以該任務當初的素材覆蓋還原
    await api_clear_sources()
    restored_staged: list[dict[str, Any]] = []
    for src in saved_sources:
        new_id = f"src-{uuid.uuid4().hex[:8]}"
        src_dir = os.path.join(STAGING_DIR, new_id)
        os.makedirs(src_dir, exist_ok=True)
        item = dict(src)
        item["id"] = new_id
        item["enabled"] = True

        orig = src.get("packagedOriginalPath") or src.get("originalPath")
        if orig and os.path.exists(orig):
            orig_name = src.get("filename") or re.sub(r"^src-[0-9a-f]+_", "", os.path.basename(orig)) or os.path.basename(orig)
            dest = os.path.join(src_dir, orig_name)
            shutil.copyfile(orig, dest)
            item["originalPath"] = dest
            item.pop("packagedOriginalPath", None)

        saved_imgs = src.get("extractedImages") or []
        if saved_imgs:
            restored_media_dir = os.path.join(src_dir, "media")
            os.makedirs(restored_media_dir, exist_ok=True)
            restored_imgs: list[dict[str, Any]] = []
            for img in saved_imgs:
                img_orig = img.get("packagedPath") or img.get("path")
                if not img_orig or not os.path.isfile(img_orig):
                    continue
                fname = os.path.basename(img.get("filename") or img_orig)
                dest_img = os.path.join(restored_media_dir, fname)
                shutil.copyfile(img_orig, dest_img)
                img_item = dict(img)
                img_item["path"] = dest_img
                img_item.pop("packagedPath", None)
                restored_imgs.append(img_item)
            item["extractedImages"] = restored_imgs

        md_path = os.path.join(src_dir, "extracted.md")
        with open(md_path, "w", encoding="utf-8") as mf:
            mf.write(str(item.get("content") or ""))
        item["extractedPath"] = md_path
        restored_staged.append(item)

    save_staged_sources(restored_staged)
    draft = _build_draft_from_episode(episode_id, job, script_data)
    return {
        "ok": True,
        "sources": restored_staged,
        "draft": draft,
    }


@app.post("/api/episodes/{episode_id}/regenerate")
async def api_regenerate_episode(episode_id: str) -> dict[str, Any]:
    """沿用原任務條件與原始素材，直接覆蓋原單集重新生成劇本與配音（不動用目前暫存區）"""
    if not re.match(r"^[A-Za-z0-9_-]{1,64}$", episode_id):
        raise HTTPException(status_code=400, detail="無效的單集 ID")

    jobs = load_jobs()
    job = next((j for j in jobs if j.get("episodeId") == episode_id), None)
    if job and job.get("runState") == "RUN_STATE_RUNNING":
        raise HTTPException(status_code=409, detail="此單集正在生成中，請稍候完成再重跑")

    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    script_data = None
    if os.path.exists(script_path):
        try:
            with open(script_path, "r", encoding="utf-8") as sf:
                script_data = json.load(sf)
        except Exception:
            script_data = None

    saved_sources = await _load_episode_saved_sources(episode_id)
    draft = _build_draft_from_episode(episode_id, job, script_data)

    if not draft["prompt"].strip() and not saved_sources:
        raise HTTPException(status_code=400, detail="找不到此單集的原始需求或來源素材，建議改用「重新編輯條件」補充")

    body = CreateJobBody(
        prompt=draft["prompt"],
        episodeId=episode_id,
        sourceMode=draft["sourceMode"],
        durationPreset=draft["durationPreset"],
        customDurationSec=draft.get("customDurationSec"),
        tonePreset=draft["tonePreset"],
        visualStylePreset=draft["visualStylePreset"],
        model=draft["model"],
        themeName=draft["themeName"],
        voice=draft["voice"],
        rate=draft["rate"],
        channelName=draft["channelName"],
        autoRenderMp4=draft["autoRenderMp4"],
        clearStagedAfterSubmit=False,
        overwriteExisting=True,
    )

    comp_id = to_composition_id(episode_id)
    ep_brief_dir = os.path.join(BRIEFS_DIR, episode_id)
    ep_sources_dir = os.path.join(ep_brief_dir, "sources")
    _reset_episode_media(episode_id)
    os.makedirs(ep_sources_dir, exist_ok=True)

    multimodal_paths: list[str] = []
    packaged_sources: list[dict[str, Any]] = []
    for s in saved_sources:
        copied = dict(s)
        orig = s.get("packagedOriginalPath") or s.get("originalPath")
        if orig and os.path.exists(orig):
            copied["packagedOriginalPath"] = orig
            if s.get("keepOriginalForMultimodal"):
                multimodal_paths.append(orig)
        for img in s.get("extractedImages") or []:
            img_p = img.get("packagedPath") or img.get("path")
            if img_p and os.path.isfile(img_p) and len(multimodal_paths) < 12:
                multimodal_paths.append(img_p)
        packaged_sources.append(copied)

    with open(os.path.join(ep_brief_dir, "sources.json"), "w", encoding="utf-8") as sf:
        json.dump(packaged_sources, sf, ensure_ascii=False, indent=2)

    brief_path = os.path.join(ep_brief_dir, "BRIEF.md")
    # 若為覆蓋重新建立任務，清除舊 storyboard.json 避免誤判
    old_sb_path = os.path.join(ep_brief_dir, "storyboard.json")
    if body.overwriteExisting and os.path.exists(old_sb_path):
        try:
            os.remove(old_sb_path)
        except OSError:
            pass
    agent_prompt = _build_brief_and_prompt(
        episode_id,
        comp_id,
        body,
        packaged_sources,
        brief_path,
        require_storyboard_review=body.requireStoryboardReview,
    )

    short_title = (
        body.prompt.strip().splitlines()[0][:26]
        if body.prompt.strip()
        else (packaged_sources[0]["title"][:26] if packaged_sources else episode_id)
    )

    ai_cfg = load_ai_config(PROJECT_ROOT)
    provider = ai_cfg.get("provider", "antigravity")
    job_id = f"job-{uuid.uuid4().hex[:8]}"

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        conv_info = {
            "runner": provider,
            "conversationId": f"direct-llm-{job_id}",
            "runState": "RUN_STATE_RUNNING",
        }
    else:
        conv_info = await bridge.create_conversation(
            title=f"🔄 重跑：{short_title}",
            prompt_text=agent_prompt,
            model=body.model,
            tags=["tech-explainer-workbench", episode_id],
        )

    effective_model = (
        ai_cfg.get("innoluxModel") or body.model
        if provider in ("innolux", "gemini")
        else ai_cfg.get("openaiModel") or body.model
        if provider == "openai_compat"
        else ai_cfg.get("localModel") or body.model
        if provider == "local"
        else body.model
    )

    job_record = {
        "jobId": job_id,
        "episodeId": episode_id,
        "compositionId": comp_id,
        "titleHint": short_title,
        "prompt": body.prompt,
        "sourceCount": len(packaged_sources),
        "sourceMode": body.sourceMode,
        "durationPreset": body.durationPreset,
        "customDurationSec": body.customDurationSec,
        "tonePreset": body.tonePreset,
        "visualStylePreset": body.visualStylePreset,
        "model": effective_model,
        "themeName": body.themeName,
        "voice": body.voice,
        "rate": body.rate,
        "channelName": body.channelName,
        "autoRenderMp4": body.autoRenderMp4,
        "briefPath": brief_path,
        "runner": conv_info["runner"],
        "conversationId": conv_info["conversationId"],
        "runState": conv_info["runState"],
        "createdAt": int(time.time() * 1000),
    }

    jobs = [j for j in load_jobs() if j.get("episodeId") != episode_id]
    jobs.insert(0, job_record)
    save_jobs(jobs)

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        asyncio.create_task(
            _run_direct_llm_job(
                job_id, episode_id, body, brief_path, multimodal_paths, ai_cfg
            )
        )

    return {"ok": True, "job": job_record}


# ============================================================================
# 單集查詢、分鏡微調、真人配音替換、AI 修改與渲染匯出 API
# ============================================================================


def _find_output_file(fname: str) -> str:
    """永遠以使用者目前設定的輸出目錄為準，避免切換目錄後誤抓舊 out 資料夾內的歷史檔案"""
    return os.path.join(get_active_out_dir(), fname)


def _find_latest_output(episode_id: str, is_clean: bool) -> str:
    """永遠以使用者目前設定的輸出目錄為準，優先回傳最新渲染的含畫質/時間戳檔名，並向下相容舊檔名"""
    active_dir = get_active_out_dir()
    prefix = f"{episode_id}-clean_" if is_clean else f"{episode_id}_"
    legacy_name = f"{episode_id}-clean.mp4" if is_clean else f"{episode_id}.mp4"

    candidates: list[str] = []
    if os.path.isdir(active_dir):
        for name in os.listdir(active_dir):
            if not name.lower().endswith(".mp4"):
                continue
            if name.startswith(prefix) or name == legacy_name:
                candidates.append(os.path.join(active_dir, name))
            elif not is_clean and episode_id == "demo-agent" and name == "demo-episode.mp4":
                candidates.append(os.path.join(active_dir, name))

    if candidates:
        candidates.sort(key=lambda p: os.path.getmtime(p), reverse=True)
        return candidates[0]
    return os.path.join(active_dir, legacy_name)


def _inspect_outputs(episode_id: str) -> dict[str, Any]:
    full_mp4 = _find_latest_output(episode_id, is_clean=False)
    clean_mp4 = _find_latest_output(episode_id, is_clean=True)
    srt_file = _find_output_file(f"{episode_id}.srt")

    return {
        "fullMp4": (
            f"/out/{os.path.basename(full_mp4)}" if os.path.exists(full_mp4) else None
        ),
        "fullMp4Rel": full_mp4 if os.path.exists(full_mp4) else None,
        "fullMp4SizeMb": (
            round(os.path.getsize(full_mp4) / (1024 * 1024), 2)
            if os.path.exists(full_mp4)
            else None
        ),
        "cleanMp4": (
            f"/out/{os.path.basename(clean_mp4)}" if os.path.exists(clean_mp4) else None
        ),
        "cleanMp4Rel": clean_mp4 if os.path.exists(clean_mp4) else None,
        "cleanMp4SizeMb": (
            round(os.path.getsize(clean_mp4) / (1024 * 1024), 2)
            if os.path.exists(clean_mp4)
            else None
        ),
        "srt": f"/out/{os.path.basename(srt_file)}" if os.path.exists(srt_file) else None,
        "srtRel": srt_file if os.path.exists(srt_file) else None,
    }


async def _refresh_active_jobs(jobs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    dirty = False
    conv_queries: list[tuple[dict[str, Any], str]] = []

    for job in jobs:
        run_state = job.get("runState", "")
        conv_id = job.get("conversationId", "")
        ep_id = job.get("episodeId", "")
        timeline_exists = os.path.exists(
            os.path.join(EPISODES_DIR, f"{ep_id}-timeline.json")
        )
        sb_path = os.path.join(BRIEFS_DIR, ep_id, "storyboard.json")
        sb_exists = os.path.exists(sb_path)

        if run_state == "RUN_STATE_RUNNING" and conv_id:
            if conv_id.startswith("direct-llm-"):
                continue
            elif conv_id.startswith("cli-pid-"):
                if timeline_exists:
                    job["runState"] = "RUN_STATE_IDLE"
                    job["phase"] = "done"
                    dirty = True
                elif job.get("phase") == "storyboard_planning" and sb_exists:
                    job["runState"] = "RUN_STATE_IDLE"
                    job["phase"] = "storyboard_ready"
                    job["summary"] = "分鏡大綱已就緒，請審核後確認生成"
                    dirty = True
                else:
                    cli_stat = bridge.get_cli_process_status(conv_id)
                    if cli_stat and not cli_stat.get("running"):
                        rc = cli_stat.get("returncode")
                        if rc == 0:
                            job["runState"] = "RUN_STATE_IDLE"
                            if job.get("phase") == "storyboard_planning" and sb_exists:
                                job["phase"] = "storyboard_ready"
                                job["summary"] = "分鏡大綱已就緒，請審核後確認生成"
                        else:
                            job["runState"] = "RUN_STATE_FAILED"
                            err_tail = cli_stat.get("stderr") or f"CLI 結束碼 {rc}"
                            job["summary"] = f"Gemini CLI 執行失敗：{err_tail[:140]}"
                        dirty = True
            else:
                conv_queries.append((job, conv_id))

    if conv_queries:
        results = await asyncio.gather(
            *(bridge.get_conversation(cid) for _, cid in conv_queries),
            return_exceptions=True,
        )
        for (job, _), conv in zip(conv_queries, results):
            if isinstance(conv, Exception) or not conv:
                continue
            run_state = job.get("runState", "")
            new_state = (conv.get("state") or {}).get("runState", run_state)
            summary = (conv.get("state") or {}).get("summary", "")
            ep_id = job.get("episodeId", "")
            sb_exists = os.path.exists(os.path.join(BRIEFS_DIR, ep_id, "storyboard.json"))
            if (
                job.get("phase") == "storyboard_planning"
                and new_state == "RUN_STATE_IDLE"
                and sb_exists
            ):
                job["phase"] = "storyboard_ready"
                summary = summary or "分鏡大綱已就緒，請審核後確認生成"
                dirty = True
            if new_state != run_state or summary != job.get("summary", ""):
                job["runState"] = new_state
                if summary:
                    job["summary"] = summary
                dirty = True

    if dirty:
        save_jobs(jobs)
    return jobs


@app.get("/api/episodes")
async def api_list_episodes() -> dict[str, Any]:
    jobs = await _refresh_active_jobs(load_jobs())
    jobs_by_ep: dict[str, dict[str, Any]] = {}
    for j in jobs:
        ep = j.get("episodeId", "")
        if ep and ep not in jobs_by_ep:
            jobs_by_ep[ep] = j

    ep_ids: set[str] = set(jobs_by_ep.keys())
    if os.path.isdir(EPISODES_DIR):
        for fname in os.listdir(EPISODES_DIR):
            if fname.endswith("-script.json"):
                ep_ids.add(fname[: -len("-script.json")])
            elif fname.endswith("-timeline.json"):
                ep_ids.add(fname[: -len("-timeline.json")])

    items: list[dict[str, Any]] = []
    for ep_id in ep_ids:
        script_path = os.path.join(EPISODES_DIR, f"{ep_id}-script.json")
        timeline_path = os.path.join(EPISODES_DIR, f"{ep_id}-timeline.json")
        has_script = os.path.exists(script_path)
        has_timeline = os.path.exists(timeline_path)

        title = ep_id
        total_seconds = 0.0
        beat_count = 0
        updated_at = 0

        if has_timeline:
            updated_at = max(updated_at, int(os.path.getmtime(timeline_path) * 1000))
            try:
                with open(timeline_path, "r", encoding="utf-8") as tf:
                    tl = json.load(tf)
                    title = tl.get("title") or title
                    total_seconds = float(tl.get("totalSeconds") or 0)
                    beat_count = len(tl.get("beats") or [])
            except Exception:
                pass
        elif has_script:
            updated_at = max(updated_at, int(os.path.getmtime(script_path) * 1000))
            try:
                with open(script_path, "r", encoding="utf-8") as sf:
                    sc = json.load(sf)
                    title = sc.get("title") or title
                    beat_count = len(sc.get("beats") or [])
            except Exception:
                pass
        else:
            sb_path = os.path.join(BRIEFS_DIR, ep_id, "storyboard.json")
            if os.path.exists(sb_path):
                updated_at = max(updated_at, int(os.path.getmtime(sb_path) * 1000))
                try:
                    with open(sb_path, "r", encoding="utf-8") as sbf:
                        sb = json.load(sbf)
                        title = sb.get("title") or title
                        beat_count = len(sb.get("beats") or [])
                except Exception:
                    pass

        job = jobs_by_ep.get(ep_id)
        if job:
            if title == ep_id and job.get("titleHint"):
                title = job["titleHint"]
            updated_at = max(updated_at, int(job.get("createdAt") or 0))

        items.append(
            {
                "episodeId": ep_id,
                "compositionId": to_composition_id(ep_id),
                "title": title,
                "hasScript": has_script,
                "hasTimeline": has_timeline,
                "hasStoryboard": os.path.exists(
                    os.path.join(BRIEFS_DIR, ep_id, "storyboard.json")
                ),
                "beatCount": beat_count,
                "totalSeconds": total_seconds,
                "updatedAt": updated_at,
                "outputs": _inspect_outputs(ep_id),
                "job": job,
                "activeRenders": [
                    r
                    for r in RENDER_TASKS.values()
                    if r["episodeId"] == ep_id and r["status"] == "running"
                ],
            }
        )

    items.sort(key=lambda x: x["updatedAt"], reverse=True)
    return {"episodes": items, "renders": list(RENDER_TASKS.values())}


def _norm_match_text(text: str) -> str:
    return re.sub(r"[\s，。！？、；：,\.!\?;:\(\)（）「」『』]", "", text or "").lower()


def _backfill_visual_briefs_from_storyboard(
    script: dict[str, Any] | None,
    timeline: dict[str, Any] | None,
    storyboard: dict[str, Any] | None,
) -> None:
    """舊單集補齊邏輯：若 script/timeline 缺少 visualBrief，則從 storyboard.json 依旁白／ID 安全回填"""
    if not storyboard or not isinstance(storyboard.get("beats"), list):
        return
    sb_beats = [b for b in storyboard["beats"] if isinstance(b, dict)]
    if not sb_beats:
        return

    sb_by_narr: dict[str, str] = {}
    sb_by_id: dict[str, tuple[str, str]] = {}
    for sb in sb_beats:
        vb = str(sb.get("visualBrief") or "").strip()
        if not vb:
            continue
        nk = _norm_match_text(str(sb.get("narration") or ""))
        if nk and nk not in sb_by_narr:
            sb_by_narr[nk] = vb
        bid = str(sb.get("id") or "").strip()
        if bid and bid not in sb_by_id:
            sb_by_id[bid] = (vb, nk)

    for doc in (script, timeline):
        if not doc or not isinstance(doc.get("beats"), list):
            continue
        same_len = len(doc["beats"]) == len(sb_beats)
        for beat in doc["beats"]:
            if not isinstance(beat, dict):
                continue
            if str(beat.get("visualBrief") or "").strip():
                continue
            nk = _norm_match_text(str(beat.get("narration") or ""))
            matched_vb = sb_by_narr.get(nk, "")
            if not matched_vb:
                bid = str(beat.get("id") or "").strip()
                if bid in sb_by_id:
                    cand_vb, cand_nk = sb_by_id[bid]
                    # 同幕數時直接信任 ID；不同幕數時需確認文字有部分重疊以免誤貼其他幕的提示
                    if same_len or (
                        nk and cand_nk and (nk[:8] in cand_nk or cand_nk[:8] in nk)
                    ):
                        matched_vb = cand_vb
            if matched_vb:
                beat["visualBrief"] = matched_vb


@app.get("/api/episodes/{episode_id}")
async def api_get_episode(episode_id: str) -> dict[str, Any]:
    jobs = await _refresh_active_jobs(load_jobs())
    job = next((j for j in jobs if j.get("episodeId") == episode_id), None)

    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    timeline_path = os.path.join(EPISODES_DIR, f"{episode_id}-timeline.json")
    storyboard_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")

    if (
        not os.path.exists(script_path)
        and not os.path.exists(timeline_path)
        and not os.path.exists(storyboard_path)
        and not job
    ):
        raise HTTPException(status_code=404, detail=f"找不到單集 {episode_id}")

    script = None
    timeline = None
    storyboard = None
    if os.path.exists(script_path):
        try:
            with open(script_path, "r", encoding="utf-8") as sf:
                script = json.load(sf)
        except (json.JSONDecodeError, OSError) as exc:
            logger.debug("讀取草稿劇本 %s 失敗（可能正在寫入）: %s", script_path, exc)
    if os.path.exists(timeline_path):
        try:
            with open(timeline_path, "r", encoding="utf-8") as tf:
                timeline = json.load(tf)
        except (json.JSONDecodeError, OSError) as exc:
            logger.debug("讀取時間軸 %s 失敗（可能正在寫入）: %s", timeline_path, exc)
    if os.path.exists(storyboard_path):
        try:
            with open(storyboard_path, "r", encoding="utf-8") as sbf:
                storyboard = normalize_storyboard(json.load(sbf), episode_id)
        except (json.JSONDecodeError, OSError) as exc:
            logger.debug("讀取分鏡大綱 %s 失敗（可能正在寫入）: %s", storyboard_path, exc)

    _backfill_visual_briefs_from_storyboard(script, timeline, storyboard)

    audio_dir = os.path.join(PUBLIC_DIR, "audio", episode_id)
    custom_beats: dict[str, str] = {}
    generated_audio_ids: set[str] = set()
    audio_version = 0
    if os.path.isdir(audio_dir):
        for fname in os.listdir(audio_dir):
            fpath = os.path.join(audio_dir, fname)
            if os.path.isfile(fpath):
                audio_version = max(audio_version, int(os.path.getmtime(fpath) * 1000))
            if fname.startswith("custom_") and (
                fname.endswith(".mp3") or fname.endswith(".wav")
            ):
                bid = os.path.splitext(fname[len("custom_") :])[0]
                custom_beats[bid] = fname
            elif fname.endswith(".mp3") or fname.endswith(".wav"):
                generated_audio_ids.add(os.path.splitext(fname)[0])

    brief_md = ""
    brief_path = os.path.join(BRIEFS_DIR, episode_id, "BRIEF.md")
    has_brief = os.path.exists(brief_path)
    if has_brief:
        with open(brief_path, "r", encoding="utf-8") as bf:
            brief_md = bf.read()

    raw_beats = script.get("beats", []) if isinstance(script, dict) else []
    beat_ids = {
        str(b.get("id")) for b in raw_beats if isinstance(b, dict) and b.get("id")
    }
    total_beats = len(raw_beats)
    audio_count = (
        len(generated_audio_ids & beat_ids)
        if beat_ids
        else min(len(generated_audio_ids), total_beats)
    )

    return {
        "episodeId": episode_id,
        "compositionId": to_composition_id(episode_id),
        "script": script,
        "timeline": timeline,
        "audioVersion": audio_version,
        "customAudioBeats": custom_beats,
        "outputs": _inspect_outputs(episode_id),
        "job": job,
        "briefMarkdown": brief_md,
        "storyboard": storyboard,
        "generationProgress": {
            "hasBrief": has_brief,
            "hasStoryboard": storyboard is not None,
            "hasScript": script is not None,
            "hasTimeline": timeline is not None,
            "totalBeats": total_beats,
            "audioCount": audio_count,
        },
        "renders": [
            r for r in RENDER_TASKS.values() if r["episodeId"] == episode_id
        ],
    }


def _load_or_init_storyboard(episode_id: str) -> dict[str, Any]:
    sb_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")
    if not os.path.exists(sb_path):
        raise HTTPException(status_code=404, detail=f"找不到 {episode_id} 的分鏡大綱")
    with open(sb_path, "r", encoding="utf-8") as f:
        return normalize_storyboard(json.load(f), episode_id)


def _save_storyboard_file(episode_id: str, sb_dict: dict[str, Any]) -> dict[str, Any]:
    norm = normalize_storyboard(sb_dict, episode_id)
    sb_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")
    os.makedirs(os.path.dirname(sb_path), exist_ok=True)
    with open(sb_path, "w", encoding="utf-8") as f:
        json.dump(norm, f, ensure_ascii=False, indent=2)
    return norm


@app.put("/api/episodes/{episode_id}/storyboard")
async def api_save_storyboard(episode_id: str, body: StoryboardSaveBody) -> dict[str, Any]:
    sb_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")
    base: dict[str, Any] = {}
    if os.path.exists(sb_path):
        try:
            with open(sb_path, "r", encoding="utf-8") as f:
                base = json.load(f)
        except Exception:
            base = {}
    merged = {
        "episodeId": episode_id,
        "title": body.title or base.get("title") or episode_id,
        "voice": base.get("voice") or "zh-TW-HsiaoChenNeural",
        "rate": base.get("rate") or "+10%",
        "fps": base.get("fps") or 30,
        "beats": body.beats,
    }
    saved = _save_storyboard_file(episode_id, merged)
    return {"ok": True, "storyboard": saved}


@app.post("/api/episodes/{episode_id}/storyboard/regenerate")
async def api_regenerate_storyboard(
    episode_id: str, body: StoryboardRegenerateBody
) -> dict[str, Any]:
    cur_sb = (
        _save_storyboard_file(episode_id, body.storyboard.model_dump())
        if body.storyboard is not None
        else _load_or_init_storyboard(episode_id)
    )
    brief_path = os.path.join(BRIEFS_DIR, episode_id, "BRIEF.md")
    brief_md = ""
    if os.path.exists(brief_path):
        with open(brief_path, "r", encoding="utf-8") as bf:
            brief_md = bf.read()

    ai_cfg = load_ai_config(PROJECT_ROOT)
    try:
        updated = await revise_storyboard_direct(
            ai_cfg=ai_cfg,
            current_storyboard=cur_sb,
            feedback=body.feedback,
            episode_id=episode_id,
            brief_markdown=brief_md,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI 重新規劃分鏡失敗：{exc}") from exc

    saved = _save_storyboard_file(episode_id, updated)
    return {"ok": True, "storyboard": saved}


@app.post("/api/episodes/{episode_id}/storyboard/regenerate-beat")
async def api_regenerate_storyboard_beat(
    episode_id: str, body: StoryboardRegenerateBeatBody
) -> dict[str, Any]:
    cur_sb = (
        _save_storyboard_file(episode_id, body.storyboard.model_dump())
        if body.storyboard is not None
        else _load_or_init_storyboard(episode_id)
    )
    ai_cfg = load_ai_config(PROJECT_ROOT)
    try:
        updated = await regenerate_storyboard_beat_direct(
            ai_cfg=ai_cfg,
            current_storyboard=cur_sb,
            beat_index=body.beatIndex,
            instruction=body.instruction,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"單幕分鏡 AI 重寫失敗：{exc}") from exc

    saved = _save_storyboard_file(episode_id, updated)
    return {"ok": True, "storyboard": saved}


@app.post("/api/episodes/{episode_id}/storyboard/approve")
async def api_approve_storyboard(
    episode_id: str, body: StoryboardApproveBody
) -> dict[str, Any]:
    cur_sb = (
        _save_storyboard_file(episode_id, body.storyboard.model_dump())
        if body.storyboard is not None
        else _load_or_init_storyboard(episode_id)
    )
    sb_path = os.path.join(BRIEFS_DIR, episode_id, "storyboard.json")
    brief_path = os.path.join(BRIEFS_DIR, episode_id, "BRIEF.md")
    comp_id = to_composition_id(episode_id)

    jobs = load_jobs()
    job = next((j for j in jobs if j.get("episodeId") == episode_id), None)
    ai_cfg = load_ai_config(PROJECT_ROOT)
    provider = ai_cfg.get("provider", "antigravity")

    job_id = (job or {}).get("jobId") or f"job-{uuid.uuid4().hex[:8]}"
    auto_render = bool((job or {}).get("autoRenderMp4", False))
    theme_name = (job or {}).get("themeName", "innoluxDark")
    channel_name = (job or {}).get("channelName", "YuKai AI影片")

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        conv_info = {
            "runner": provider,
            "conversationId": f"direct-llm-{job_id}",
            "runState": "RUN_STATE_RUNNING",
        }
        _update_job_fields(
            job_id,
            phase="generating_episode",
            runner=conv_info["runner"],
            conversationId=conv_info["conversationId"],
            runState="RUN_STATE_RUNNING",
            summary="已確認分鏡大綱，正在展開 102 種積木並合成語音...",
        )
        asyncio.create_task(
            _run_direct_llm_expand_storyboard(
                job_id=job_id,
                episode_id=episode_id,
                storyboard=cur_sb,
                brief_path=brief_path,
                ai_cfg=ai_cfg,
                auto_render=auto_render,
                theme_name=theme_name,
                channel_name=channel_name,
            )
        )
    else:
        expand_prompt = _build_expand_storyboard_prompt(
            episode_id=episode_id,
            comp_id=comp_id,
            storyboard_path=sb_path,
            brief_path=brief_path,
            job=job,
        )
        conv_info = await bridge.create_conversation(
            title=f"🎬 展開出片：{cur_sb.get('title') or episode_id}",
            prompt_text=expand_prompt,
            model=(job or {}).get("model", "flash"),
            tags=["tech-explainer-workbench", episode_id],
        )
        _update_job_fields(
            job_id,
            phase="generating_episode",
            runner=conv_info["runner"],
            conversationId=conv_info["conversationId"],
            runState=conv_info["runState"],
            summary="已派發階段二展開任務，正在生成完整劇本與合成語音...",
        )

    return {"ok": True, "episodeId": episode_id, "phase": "generating_episode"}


@app.delete("/api/episodes/{episode_id}")
async def api_delete_episode(episode_id: str) -> dict[str, Any]:
    """完整刪除單集：移除劇本、時間軸、配音資料夾、任務紀錄、briefs 與已匯出的 MP4 / SRT，並重整註冊表"""
    if not re.match(r"^[A-Za-z0-9_-]{1,64}$", episode_id):
        raise HTTPException(status_code=400, detail="無效的單集代號格式")

    running_render = any(
        r["episodeId"] == episode_id and r["status"] == "running"
        for r in RENDER_TASKS.values()
    )
    if running_render:
        raise HTTPException(status_code=409, detail="此單集正在渲染 MP4 中，請待完成後再刪除")

    removed_paths: list[str] = []

    active_out = get_active_out_dir()
    candidate_files = [
        os.path.join(EPISODES_DIR, f"{episode_id}-script.json"),
        os.path.join(EPISODES_DIR, f"{episode_id}-timeline.json"),
    ]
    for d in {active_out, OUT_DIR}:
        candidate_files.extend([
            os.path.join(d, f"{episode_id}.mp4"),
            os.path.join(d, f"{episode_id}-clean.mp4"),
            os.path.join(d, f"{episode_id}.srt"),
        ])

    for fpath in candidate_files:
        if os.path.isfile(fpath):
            try:
                os.remove(fpath)
                removed_paths.append(fpath)
            except OSError:
                pass

    for dpath in [
        os.path.join(PUBLIC_DIR, "audio", episode_id),
        os.path.join(BRIEFS_DIR, episode_id),
    ]:
        if os.path.isdir(dpath):
            shutil.rmtree(dpath, ignore_errors=True)
            removed_paths.append(dpath)

    jobs = load_jobs()
    filtered_jobs = [j for j in jobs if j.get("episodeId") != episode_id]
    if len(filtered_jobs) != len(jobs):
        save_jobs(filtered_jobs)

    stale_render_ids = [
        rid for rid, r in RENDER_TASKS.items() if r.get("episodeId") == episode_id
    ]
    for rid in stale_render_ids:
        RENDER_TASKS.pop(rid, None)

    sync_episode_registry(PROJECT_ROOT)
    latest = await api_list_episodes()
    return {"ok": True, "deleted": episode_id, "removedCount": len(removed_paths), **latest}


def _renumber_chapters(beats: list[dict[str, Any]]) -> None:
    """由上而下重新連續編號所有章節（1, 2, 3...），避免重複或跳號"""
    num = 0
    for beat in beats:
        if not isinstance(beat, dict):
            continue
        chap = beat.get("chapter")
        if isinstance(chap, dict) and chap:
            num += 1
            chap["badgeText"] = str(num)


@app.put("/api/episodes/{episode_id}/script")
async def api_update_script(episode_id: str, body: UpdateScriptBody) -> dict[str, Any]:
    async with _episode_write_lock(episode_id):
        script_data = body.script
        script_data["episodeId"] = episode_id
        if isinstance(script_data.get("beats"), list):
            _renumber_chapters(script_data["beats"])
        script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
        with open(script_path, "w", encoding="utf-8") as f:
            json.dump(script_data, f, ensure_ascii=False, indent=2)

        only_beats_set = (
            {str(bid).strip() for bid in body.onlyBeats if str(bid).strip()}
            if body.onlyBeats
            else None
        )
        try:
            await build_episode(
                script_path,
                force_regen=body.forceAllVoices,
                only_beats=only_beats_set or None,
            )
        except Exception as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc
        return await api_get_episode(episode_id)


@app.post("/api/episodes/from-template")
async def api_create_episode_from_template(body: FromTemplateBody) -> dict[str, Any]:
    """免 LLM 0 Token：直接依前端傳入的教學骨架劇本建立單集並合成語音時間軸"""
    raw_id = body.episodeId.strip() or body.title.strip() or "tutorial"
    episode_id = slugify_episode_id(raw_id)

    async with _episode_write_lock(episode_id):
        script_data = dict(body.script or {})
        script_data["episodeId"] = episode_id
        script_data["title"] = body.title.strip() or script_data.get("title") or "功能教學示範"
        script_data["voice"] = body.voice or "zh-TW-HsiaoChenNeural"
        script_data["rate"] = body.rate or "+10%"
        script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
        with open(script_path, "w", encoding="utf-8") as f:
            json.dump(script_data, f, ensure_ascii=False, indent=2)

        try:
            await build_episode(script_path, force_regen=False)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"建置範本語音失敗：{exc}") from exc

        jobs = load_jobs()
        now_ms = int(time.time() * 1000)
        jobs.insert(0, {
            "jobId": f"tpl-{uuid.uuid4().hex[:8]}",
            "episodeId": episode_id,
            "prompt": f"教學標準骨架開拍：{script_data['title']}",
            "themeName": body.themeName,
            "channelName": body.channelName,
            "voice": script_data["voice"],
            "rate": script_data["rate"],
            "status": "done",
            "createdAt": now_ms,
            "finishedAt": now_ms,
        })
        save_jobs(jobs[:100])
        return {"ok": True, "episodeId": episode_id}


@app.patch("/api/episodes/{episode_id}/visuals")
async def api_patch_episode_visuals(
    episode_id: str, body: PatchVisualsBody
) -> dict[str, Any]:
    """
    極速免重配音秒存端點：
    當使用者僅切換視覺積木、修改畫面文字、調整字幕分行或高亮詞（未更動口播台詞與配音設定）時，
    直接原地更新 script.json、timeline.json 與 .srt，0.05 秒內完成且不觸發任何 TTS 合成！
    """
    async with _episode_write_lock(episode_id):
        return await asyncio.to_thread(_write_visual_patch, episode_id, body)


def _apply_visual_patch_to_beats(
    beats: list[dict[str, Any]],
    patch_by_id: dict[str, dict[str, Any]],
) -> None:
    """將視覺／字幕／轉場／縮放 patch 統一套用至 script 或 timeline 的 beats 清單"""
    for item in beats:
        bid = item.get("id")
        if bid not in patch_by_id:
            continue
        p = patch_by_id[bid]
        if "visual" in p and isinstance(p["visual"], dict):
            item["visual"] = _sanitize_visual(p["visual"], item.get("narration", ""))
        if "subtitleLines" in p and isinstance(p["subtitleLines"], list):
            item["subtitleLines"] = p["subtitleLines"]
        if "highlights" in p and isinstance(p["highlights"], list):
            item["highlights"] = p["highlights"]
        if "visualBrief" in p:
            vb = str(p["visualBrief"] or "").strip()
            if vb:
                item["visualBrief"] = vb
            else:
                item.pop("visualBrief", None)
        if "sfx" in p:
            item["sfx"] = p["sfx"]
        if "transition" in p:
            if p["transition"]:
                item["transition"] = p["transition"]
            else:
                item.pop("transition", None)
        if "visualScale" in p:
            vs = p["visualScale"]
            if isinstance(vs, (int, float)) and abs(float(vs) - 1.0) > 1e-4:
                item["visualScale"] = max(0.75, min(1.4, round(float(vs), 2)))
            else:
                item.pop("visualScale", None)
        if "fontScale" in p:
            fs = p["fontScale"]
            if isinstance(fs, (int, float)) and abs(float(fs) - 1.0) > 1e-4:
                item["fontScale"] = max(0.75, min(1.5, round(float(fs), 2)))
            else:
                item.pop("fontScale", None)
        if "chapter" in p:
            if p["chapter"]:
                item["chapter"] = p["chapter"]
            else:
                item.pop("chapter", None)
        if "holdSec" in p:
            raw_hold = p["holdSec"]
            if (
                isinstance(raw_hold, (int, float))
                and not isinstance(raw_hold, bool)
                and not math.isnan(float(raw_hold))
                and not math.isinf(float(raw_hold))
            ):
                item["holdSec"] = max(0.0, min(10.0, round(float(raw_hold), 2)))
            else:
                item.pop("holdSec", None)
    _renumber_chapters(beats)


def _write_visual_patch(episode_id: str, body: PatchVisualsBody) -> dict[str, Any]:
    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    timeline_path = os.path.join(EPISODES_DIR, f"{episode_id}-timeline.json")
    if not os.path.exists(script_path) or not os.path.exists(timeline_path):
        raise HTTPException(status_code=404, detail="找不到單集劇本或時間軸檔案")

    with open(script_path, "r", encoding="utf-8") as sf:
        script_data = json.load(sf)
    with open(timeline_path, "r", encoding="utf-8") as tf:
        timeline_data = json.load(tf)

    if body.title is not None and body.title.strip():
        script_data["title"] = body.title.strip()
        timeline_data["title"] = body.title.strip()

    patch_by_id = {str(b.get("id")): b for b in body.beats if isinstance(b, dict) and b.get("id")}
    fps = int(timeline_data.get("fps") or 30)

    script_beats = script_data.get("beats", [])
    timeline_beats = timeline_data.get("beats", [])
    old_holds = {
        str(tb.get("id")): tb.get("holdSec")
        for tb in timeline_beats
        if isinstance(tb, dict) and tb.get("id")
    }
    _apply_visual_patch_to_beats(script_beats, patch_by_id)
    _apply_visual_patch_to_beats(timeline_beats, patch_by_id)

    duration_changed = False
    default_gap_frames = int(math.floor(0.55 * fps + 0.5))
    for tb in timeline_beats:
        if not isinstance(tb, dict) or not tb.get("id"):
            continue
        bid = str(tb["id"])
        old_hold = old_holds.get(bid)
        new_hold = tb.get("holdSec")
        audio_frames = int(tb.get("audioDurationFrames") or 0)
        if old_hold != new_hold and audio_frames > 0:
            if isinstance(new_hold, (int, float)) and not isinstance(new_hold, bool):
                gap_frames = int(math.floor(float(new_hold) * fps + 0.5))
            else:
                gap_frames = default_gap_frames
            tb["durationInFrames"] = audio_frames + gap_frames
            duration_changed = True

    # 若傳入的分鏡順序與既有時間軸擁有完全相同的 beat.id 集合，同步重排順序並重算 startFrame（0 TTS）
    incoming_ids = [str(b.get("id")) for b in body.beats if isinstance(b, dict) and b.get("id")]
    timeline_ids = [str(tb.get("id")) for tb in timeline_beats if isinstance(tb, dict) and tb.get("id")]
    reordered = (
        len(incoming_ids) == len(timeline_ids)
        and len(set(incoming_ids)) == len(incoming_ids)
        and set(incoming_ids) == set(timeline_ids)
        and incoming_ids != timeline_ids
    )
    if reordered:
        script_by_id = {
            str(sb.get("id")): sb
            for sb in script_beats
            if isinstance(sb, dict) and sb.get("id")
        }
        timeline_by_id = {
            str(tb.get("id")): tb
            for tb in timeline_beats
            if isinstance(tb, dict) and tb.get("id")
        }
        script_beats = [script_by_id[bid] for bid in incoming_ids if bid in script_by_id]
        timeline_beats = [timeline_by_id[bid] for bid in incoming_ids]
        script_data["beats"] = script_beats
        timeline_data["beats"] = timeline_beats

    if reordered or duration_changed:
        lead_in_frames = int(round(0.25 * fps))
        current_frame = lead_in_frames
        for tb in timeline_beats:
            tb["startFrame"] = current_frame
            current_frame += int(tb.get("durationInFrames") or 0)
        if duration_changed:
            tail_frames = int(round(0.65 * fps))
            total_frames = current_frame + tail_frames
            timeline_data["totalFrames"] = total_frames
            timeline_data["totalSeconds"] = round(total_frames / fps, 3)

    # 字幕與 build_episode 共用同一套計算（以旁白為準、逐字對齊、套用提前秒數），避免秒存後時間又跑掉
    audio_dir = os.path.join(PUBLIC_DIR, "audio", episode_id)
    words_by_beat = [
        load_word_timings(audio_dir, os.path.basename(tb.get("audioFile") or ""))
        for tb in timeline_beats
    ]
    subtitles_by_beat = build_timeline_subtitles(
        timeline_beats, words_by_beat, fps, resolve_subtitle_lead(script_data)
    )
    for tb, subs in zip(timeline_beats, subtitles_by_beat):
        tb["subtitles"] = subs

    with open(script_path, "w", encoding="utf-8") as sf:
        json.dump(script_data, sf, ensure_ascii=False, indent=2)
    with open(timeline_path, "w", encoding="utf-8") as tf:
        json.dump(timeline_data, tf, ensure_ascii=False, indent=2)

    srt_out = os.path.join(get_active_out_dir(), f"{episode_id}.srt")
    with open(srt_out, "w", encoding="utf-8") as srf:
        srf.write(build_srt_text(subtitles_by_beat, fps))

    return {"ok": True, "timeline": timeline_data, "script": script_data}


@app.post("/api/episodes/{episode_id}/beats/{beat_id}/regenerate-visual")
async def api_regenerate_beat_visual(
    episode_id: str, beat_id: str, body: RegenerateBeatVisualBody
) -> dict[str, Any]:
    ai_cfg = load_ai_config(PROJECT_ROOT)
    try:
        new_vis = await regenerate_single_beat_visual(
            ai_cfg=ai_cfg,
            target_type=body.targetType,
            narration=body.narration,
            visual_brief=body.visualBrief,
            episode_title=body.episodeTitle or episode_id,
        )
        return {"ok": True, "beatId": beat_id, "visual": new_vis}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/episodes/{episode_id}/beats/{beat_id}/regenerate-visual-brief")
async def api_regenerate_beat_visual_brief(
    episode_id: str, beat_id: str, body: RegenerateBeatVisualBriefBody
) -> dict[str, Any]:
    ai_cfg = load_ai_config(PROJECT_ROOT)
    try:
        brief = await regenerate_single_beat_visual_brief(
            ai_cfg=ai_cfg,
            narration=body.narration,
            visual_type=body.visualType,
            episode_title=body.episodeTitle or episode_id,
        )
        return {"ok": True, "beatId": beat_id, "visualBrief": brief}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/episodes/{episode_id}/beats/{beat_id}/regenerate-narration")
async def api_regenerate_beat_narration(
    episode_id: str, beat_id: str, body: RegenerateBeatNarrationBody
) -> dict[str, Any]:
    ai_cfg = load_ai_config(PROJECT_ROOT)
    multimodal_paths = extract_visual_image_paths(body.visual, PUBLIC_DIR)
    try:
        result = await regenerate_single_beat_narration(
            ai_cfg=ai_cfg,
            visual=body.visual,
            instruction=body.instruction,
            current_narration=body.currentNarration,
            prev_narration=body.prevNarration,
            next_narration=body.nextNarration,
            chapter_title=body.chapterTitle,
            episode_title=body.episodeTitle or episode_id,
            multimodal_paths=multimodal_paths or None,
        )
        return {"ok": True, "beatId": beat_id, **result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/api/episodes/{episode_id}/media")
async def api_list_episode_media(episode_id: str) -> dict[str, Any]:
    return {
        "images": _list_episode_media(episode_id, _IMAGE_EXTS),
        "videos": _list_episode_media(episode_id, _VIDEO_EXTS),
    }


@app.post("/api/episodes/{episode_id}/media")
async def api_upload_episode_media(
    episode_id: str,
    file: UploadFile = File(...),
) -> dict[str, Any]:
    raw = await file.read()
    if len(raw) <= 64:
        raise HTTPException(status_code=400, detail="媒體檔案過小或無效")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in _IMAGE_EXTS and ext not in _VIDEO_EXTS:
        raise HTTPException(
            status_code=400,
            detail="僅支援 PNG / JPG / WEBP / GIF / BMP 圖片或 MP4 / WEBM / MOV 影片格式",
        )

    ep_media_dir = os.path.join(MEDIA_DIR, episode_id)
    os.makedirs(ep_media_dir, exist_ok=True)
    stem = re.sub(r"[^a-zA-Z0-9._-]+", "-", os.path.splitext(file.filename or "media")[0]).strip("-") or "media"
    fname = f"{stem}-{uuid.uuid4().hex[:6]}{ext}"
    with open(os.path.join(ep_media_dir, fname), "wb") as f:
        f.write(raw)

    rel_path = f"media/{episode_id}/{fname}"
    return {
        "ok": True,
        "imagePath": rel_path,
        "mediaPath": rel_path,
        "images": _list_episode_media(episode_id, _IMAGE_EXTS),
        "videos": _list_episode_media(episode_id, _VIDEO_EXTS),
    }


@app.post("/api/episodes/{episode_id}/beats/generate-draft")
async def api_generate_single_beat_draft(
    episode_id: str, request: Request
) -> dict[str, Any]:
    """根據一句話或圖片，生成單一新分鏡草稿（供插入新幕使用，不立即覆寫時間軸）"""
    form = await request.form()
    prompt_text = str(form.get("prompt") or "").strip()
    episode_title = str(form.get("episodeTitle") or episode_id).strip()
    prev_narration = str(form.get("prevNarration") or "").strip()
    next_narration = str(form.get("nextNarration") or "").strip()
    target_visual_type = str(form.get("targetVisualType") or "").strip() or None
    used_types_raw = str(form.get("usedTypes") or "[]")
    try:
        used_types = json.loads(used_types_raw)
        if not isinstance(used_types, list):
            used_types = []
    except Exception:
        used_types = []

    uploaded_files: list[UploadFile] = []
    for item in form.getlist("files"):
        if hasattr(item, "read") and getattr(item, "filename", None):
            uploaded_files.append(item)  # type: ignore[arg-type]

    if not prompt_text and not uploaded_files:
        raise HTTPException(status_code=400, detail="請輸入想插入的內容說明或附加圖片")

    multimodal_paths: list[str] = []
    synced_media: list[str] = []
    if uploaded_files:
        tmp_dir = os.path.join(BRIEFS_DIR, episode_id, "_insert_tmp", f"ins-{uuid.uuid4().hex[:8]}")
        os.makedirs(tmp_dir, exist_ok=True)
        for idx, uf in enumerate(uploaded_files, start=1):
            raw_bytes = await uf.read()
            if not raw_bytes:
                continue
            item_dir = os.path.join(tmp_dir, f"att-{idx:02d}")
            parsed = await ingest_uploaded_file(
                uf.filename or f"insert-{idx}.png",
                raw_bytes,
                item_dir,
            )
            if parsed.get("keepOriginalForMultimodal") and parsed.get("originalPath"):
                multimodal_paths.append(parsed["originalPath"])
            for img in parsed.get("extractedImages") or []:
                img_p = img.get("path")
                if img_p and os.path.isfile(img_p):
                    multimodal_paths.append(img_p)

        if multimodal_paths:
            mapping = _sync_media_for_episode(episode_id, multimodal_paths)
            synced_media = list(mapping.values())

    ai_cfg = load_ai_config(PROJECT_ROOT)
    try:
        beat = await generate_single_beat_draft(
            ai_cfg=ai_cfg,
            episode_title=episode_title,
            prompt_text=prompt_text,
            prev_narration=prev_narration,
            next_narration=next_narration,
            used_types=[str(x) for x in used_types],
            available_media=synced_media or None,
            multimodal_paths=multimodal_paths or None,
            target_visual_type=target_visual_type,
        )
        return {"ok": True, "beat": beat}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/episodes/{episode_id}/beats/{beat_id}/audio")
async def api_upload_custom_beat_audio(
    episode_id: str,
    beat_id: str,
    file: UploadFile = File(...),
) -> dict[str, Any]:
    raw = await file.read()
    if len(raw) <= 512:
        raise HTTPException(status_code=400, detail="音檔過小或無效")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".mp3", ".wav"):
        raise HTTPException(status_code=400, detail="自備配音僅支援 .mp3 或 .wav 格式")

    audio_dir = os.path.join(PUBLIC_DIR, "audio", episode_id)
    os.makedirs(audio_dir, exist_ok=True)
    for old_ext in (".mp3", ".wav"):
        old_p = os.path.join(audio_dir, f"custom_{beat_id}{old_ext}")
        if os.path.exists(old_p):
            os.remove(old_p)

    target_custom = os.path.join(audio_dir, f"custom_{beat_id}{ext}")
    with open(target_custom, "wb") as f:
        f.write(raw)

    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    if os.path.exists(script_path):
        await build_episode(script_path, force_regen=False)

    return await api_get_episode(episode_id)


@app.delete("/api/episodes/{episode_id}/beats/{beat_id}/audio")
async def api_delete_custom_beat_audio(episode_id: str, beat_id: str) -> dict[str, Any]:
    audio_dir = os.path.join(PUBLIC_DIR, "audio", episode_id)
    for old_ext in (".mp3", ".wav"):
        old_p = os.path.join(audio_dir, f"custom_{beat_id}{old_ext}")
        if os.path.exists(old_p):
            os.remove(old_p)

    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    if os.path.exists(script_path):
        await build_episode(script_path, force_regen=False, only_beats={beat_id})

    return await api_get_episode(episode_id)


@app.post("/api/episodes/{episode_id}/revise")
async def api_revise_episode(
    episode_id: str, request: Request
) -> dict[str, Any]:
    content_type = (request.headers.get("content-type") or "").lower()
    instruction = ""
    model = "flash"
    uploaded_files: list[UploadFile] = []

    if "multipart/form-data" in content_type:
        form = await request.form()
        instruction = str(form.get("instruction") or "").strip()
        model = str(form.get("model") or "flash").strip() or "flash"
        for item in form.getlist("files"):
            if hasattr(item, "read") and getattr(item, "filename", None):
                uploaded_files.append(item)  # type: ignore[arg-type]
    else:
        payload = await request.json()
        body = ReviseEpisodeBody(**payload)
        instruction = body.instruction.strip()
        model = body.model

    if not instruction and not uploaded_files:
        raise HTTPException(status_code=400, detail="請輸入修改指令或附加參考檔案")
    if not instruction and uploaded_files:
        instruction = "請根據附加的參考檔案內容，為本集補充或新增合適的分鏡畫面。"

    script_path = os.path.join(EPISODES_DIR, f"{episode_id}-script.json")
    if not os.path.exists(script_path):
        raise HTTPException(status_code=404, detail="找不到此單集的劇本檔")

    # 解析附加參考檔案（複用多模態解析管線：HTML 整頁截圖、DOCX/PPTX 內嵌圖、PDF、圖片、純文字）
    attachment_sections: list[str] = []
    multimodal_paths: list[str] = []
    attachment_brief_path = ""
    if uploaded_files:
        rev_dir = os.path.join(BRIEFS_DIR, episode_id, "revisions", f"rev-{uuid.uuid4().hex[:8]}")
        os.makedirs(rev_dir, exist_ok=True)
        for idx, uf in enumerate(uploaded_files, start=1):
            raw_bytes = await uf.read()
            if not raw_bytes:
                continue
            item_dir = os.path.join(rev_dir, f"att-{idx:02d}")
            parsed = await ingest_uploaded_file(
                uf.filename or f"attachment-{idx}.bin",
                raw_bytes,
                item_dir,
            )
            sec_lines = [f"### 附加參考檔案 {idx}：{parsed['title']}"]
            if parsed.get("keepOriginalForMultimodal") and parsed.get("originalPath"):
                if len(multimodal_paths) < 8:
                    multimodal_paths.append(parsed["originalPath"])
                sec_lines.append(
                    f"- **多模態原檔路徑（請用 read_file 檢視）**：`{parsed['originalPath']}`"
                )
            for img in parsed.get("extractedImages") or []:
                img_p = img.get("path")
                if img_p and os.path.isfile(img_p):
                    if len(multimodal_paths) < 8:
                        multimodal_paths.append(img_p)
                    sec_lines.append(
                        f"- **自動萃取視覺圖（請用 read_file 檢視）**：{img.get('label') or img.get('filename')} → `{img_p}`"
                    )
            sec_lines.append("\n```markdown")
            sec_lines.append((parsed.get("content") or "").strip())
            sec_lines.append("```")
            attachment_sections.append("\n".join(sec_lines))

        if attachment_sections:
            attachment_brief_path = os.path.join(rev_dir, "REVISION_ATTACHMENTS.md")
            with open(attachment_brief_path, "w", encoding="utf-8") as af:
                af.write("# 本次修改附加參考檔案\n\n" + "\n\n".join(attachment_sections) + "\n")

    if multimodal_paths:
        _sync_media_for_episode(episode_id, multimodal_paths)
    available_media = _list_episode_media(episode_id)
    if available_media:
        media_block = (
            "### 本集可用的影片內嵌圖片路徑（可供 `image-spotlight` 與 `image-split` 積木的 `imagePath` 使用）\n"
            + "\n".join(f"- `{m}`" for m in available_media)
        )
        attachment_sections.append(media_block)

    attachment_markdown = "\n\n".join(attachment_sections)
    attach_prompt_notice = ""
    if attachment_brief_path:
        mm_lines = "\n".join(f"  - `{p}`" for p in multimodal_paths)
        mm_hint = f"\n若有圖片或 PDF 檔案，請一併用 `read_file` 檢視：\n{mm_lines}\n" if multimodal_paths else ""
        attach_prompt_notice = (
            f"\n3. 本次修改附加參考檔案包：`{attachment_brief_path}`{mm_hint}"
        )

    prompt_text = f"""請在工作區 `d:\\Git\\tech-explainer-studio` 修改既有單集 `{episode_id}`：

請先同時讀取：
1. 技能規範：`{SKILL_PATH}`
2. 現有劇本：`{script_path}`{attach_prompt_notice}

【使用者的修改要求】：
{instruction}

請直接完成以下步驟（全程繁體中文台灣用語，無須反問）：
1. 依要求更新 `{script_path}`（若使用者提供新檔案要求新增畫面，請結合新檔案內容與圖片新增合適分鏡，同一集 80 幕內不可重複 visual.type，每條字幕控制在單行 18～28 字內且禁用分號 `；` / `;`）。
2. 執行 `.\\.venv\\Scripts\\python.exe scripts/build_audio.py --script src/episodes/{episode_id}-script.json` 重新合成變更段落的語音與精準時間軸。
3. 執行 `npm run typecheck` 確保零型別錯誤。
"""

    ai_cfg = load_ai_config(PROJECT_ROOT)
    provider = ai_cfg.get("provider", "antigravity")

    jobs = load_jobs()
    existing = next((j for j in jobs if j.get("episodeId") == episode_id), None)
    target_job_id = existing["jobId"] if existing else f"rev-{uuid.uuid4().hex[:8]}"

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        conv_info = {
            "runner": provider,
            "conversationId": f"direct-llm-{target_job_id}",
            "runState": "RUN_STATE_RUNNING",
        }
    else:
        conv_info = await bridge.create_conversation(
            title=f"✏️ 修改單集 ({episode_id})：{instruction[:22]}",
            prompt_text=prompt_text,
            model=model,
            tags=["tech-explainer-workbench", episode_id, "revision"],
        )

    if existing:
        existing["conversationId"] = conv_info["conversationId"]
        existing["runner"] = conv_info["runner"]
        existing["runState"] = conv_info["runState"]
        existing["lastInstruction"] = instruction
    else:
        jobs.insert(
            0,
            {
                "jobId": target_job_id,
                "episodeId": episode_id,
                "compositionId": to_composition_id(episode_id),
                "titleHint": episode_id,
                "prompt": instruction,
                "runner": conv_info["runner"],
                "conversationId": conv_info["conversationId"],
                "runState": conv_info["runState"],
                "createdAt": int(time.time() * 1000),
            },
        )
    save_jobs(jobs)

    if provider in ("local", "innolux", "gemini", "openai_compat"):
        asyncio.create_task(
            _run_direct_llm_revision(
                target_job_id,
                episode_id,
                instruction,
                ai_cfg,
                attachment_markdown=attachment_markdown,
                multimodal_paths=multimodal_paths,
            )
        )

    return await api_get_episode(episode_id)


@app.post("/api/open-path")
async def api_open_path(body: OpenPathBody) -> dict[str, Any]:
    raw_target = body.target.strip()
    active_out = get_active_out_dir()

    if not raw_target or raw_target.lstrip("/\\").lower() == "out":
        abs_target = active_out
    elif os.path.isabs(raw_target):
        abs_target = os.path.normpath(raw_target)
    else:
        abs_target = os.path.normpath(os.path.abspath(os.path.join(PROJECT_ROOT, raw_target.lstrip("/\\"))))

    proj_norm = os.path.normpath(PROJECT_ROOT).lower()
    out_norm = os.path.normpath(active_out).lower()
    if not (abs_target.lower().startswith(proj_norm) or abs_target.lower().startswith(out_norm)):
        raise HTTPException(status_code=400, detail="僅允許開啟專案目錄或已設定的輸出資料夾")

    in_agent_sandbox = bool(os.environ.get("ANTIGRAVITY_AGENT"))

    if os.name == "nt":
        if os.path.isfile(abs_target):
            # 在 Windows 直接傳入完整命令字串，避免 list2cmdline 將 /select, 參數錯誤引號化
            subprocess.Popen(f'explorer.exe /select,"{abs_target}"')
        else:
            os.makedirs(abs_target, exist_ok=True)
            try:
                os.startfile(abs_target)  # type: ignore[attr-defined]
            except Exception:
                subprocess.Popen(f'explorer.exe "{abs_target}"')

    return {
        "ok": True,
        "opened": abs_target,
        "inAgentSandbox": in_agent_sandbox,
    }


@app.get("/favicon.ico", include_in_schema=False)
async def api_favicon() -> Response:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="14" fill="#ff9800"/>'
        '<polygon points="25,18 49,32 25,46" fill="#111111"/>'
        '</svg>'
    )
    return Response(content=svg, media_type="image/svg+xml")


# 若已執行 npm run workbench:build，直接由 Port 4321 提供完整單頁 Web 工作台靜態資源
UI_DIST_DIR = os.path.join(PROJECT_ROOT, "workbench", "ui", "dist")


@app.middleware("http")
async def _no_cache_index_html(request: Request, call_next: Any) -> Response:
    """禁止瀏覽器快取入口 index.html，確保每次 App 增量更新後重新開啟即自動載入新版前端（無須手動 Ctrl+F5）。"""
    response = await call_next(request)
    if request.url.path in ("/", "/index.html"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
        response.headers["Pragma"] = "no-cache"
    return response


app.mount("/", StaticFiles(directory=UI_DIST_DIR, html=True, check_dir=False), name="workbench_ui")


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("WORKBENCH_API_PORT", "4321"))
    enable_reload = os.environ.get("WORKBENCH_RELOAD", "0") == "1"
    uvicorn.run(
        "workbench.server.app:app",
        host="127.0.0.1",
        port=port,
        reload=enable_reload,
        reload_dirs=(
            [
                os.path.join(PROJECT_ROOT, "workbench", "server"),
                os.path.join(PROJECT_ROOT, "scripts"),
            ]
            if enable_reload
            else None
        ),
    )
