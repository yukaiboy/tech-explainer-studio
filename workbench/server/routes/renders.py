"""
Remotion MP4 渲染佇列與靜態 PNG 影格匯出 API 路由（含同時渲染上限控管與舊任務清理）
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import subprocess
import time
import uuid
from typing import Any

from fastapi import APIRouter, HTTPException

from workbench.server.models import ExportPptxBody, RenderEpisodeBody, StillFrameBody
from workbench.server.pptx_exporter import export_episode_to_pptx, is_agent_handoff_available
from workbench.server.store import (
    EPISODES_DIR,
    PROJECT_ROOT,
    RENDER_SEMAPHORE,
    RENDER_TASKS,
    cleanup_stale_renders,
    get_active_out_dir,
    sync_episode_registry,
    to_composition_id,
)

router = APIRouter(tags=["renders"])


async def _run_remotion_render(render_id: str, cmd: list[str]) -> None:
    task = RENDER_TASKS[render_id]

    def _blocking_proc() -> tuple[int, str]:
        proc = subprocess.Popen(
            cmd,
            cwd=PROJECT_ROOT,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        tail_logs: list[str] = []
        assert proc.stdout is not None
        ansi_re = re.compile(r"\x1b\[[0-9;]*[a-zA-Z]")
        for line in proc.stdout:
            clean = ansi_re.sub("", line).strip()
            if not clean:
                continue
            tail_logs.append(clean)
            if len(tail_logs) > 40:
                tail_logs.pop(0)
            task["lastLine"] = clean
            m_pct = re.search(r"(\d{1,3})%", clean)
            m_frames = re.search(r"Rendered\s+(\d+)/(\d+)", clean, re.IGNORECASE)
            if m_frames:
                cur_f, tot_f = int(m_frames.group(1)), max(1, int(m_frames.group(2)))
                task["progress"] = min(99, round((cur_f / tot_f) * 100))
            elif m_pct:
                pct = int(m_pct.group(1))
                if 0 <= pct <= 100:
                    task["progress"] = min(99, pct)
        code = proc.wait()
        return code, "\n".join(tail_logs[-12:])

    task["lastLine"] = "排隊等候 Remotion 渲染資源..."
    async with RENDER_SEMAPHORE:
        task["lastLine"] = "正在啟動 Remotion 渲染引擎..."
        try:
            code, logs = await asyncio.to_thread(_blocking_proc)
            if code == 0:
                task["status"] = "done"
                task["progress"] = 100
            else:
                task["status"] = "failed"
                task["error"] = logs or f"Exit code {code}"
        except Exception as exc:
            task["status"] = "failed"
            task["error"] = str(exc)
        finally:
            task["finishedAt"] = int(time.time() * 1000)
            cleanup_stale_renders()


@router.post("/api/episodes/{episode_id}/render")
async def api_render_episode(
    episode_id: str, body: RenderEpisodeBody
) -> dict[str, Any]:
    timeline_path = os.path.join(EPISODES_DIR, f"{episode_id}-timeline.json")
    if not os.path.exists(timeline_path):
        raise HTTPException(status_code=400, detail="尚未產生時間軸 JSON，無法渲染 MP4")

    sync_episode_registry(PROJECT_ROOT)
    comp_id = to_composition_id(episode_id)
    is_clean = body.variant == "clean"
    preset = body.qualityPreset if body.qualityPreset in ("high", "balanced", "compact", "h265") else "high"
    quality_tag_map = {
        "high": "1080p",
        "balanced": "1080p-lite",
        "compact": "720p",
        "h265": "h265",
    }
    quality_tag = quality_tag_map[preset]
    ts = time.strftime("%Y%m%d-%H%M%S")
    out_name = (
        f"{episode_id}-clean_{quality_tag}_{ts}.mp4"
        if is_clean
        else f"{episode_id}_{quality_tag}_{ts}.mp4"
    )
    active_out = get_active_out_dir()
    os.makedirs(active_out, exist_ok=True)
    out_abs = os.path.join(active_out, out_name)

    valid_bgm = {
        "none",
        "tech-ambient",
        "upbeat-pulse",
        "lofi-chill",
        "corporate-clean",
        "cinematic-tension",
        "synthwave-drive",
        "minimal-piano",
        "arcade-chiptune",
    }
    props = {
        "themeName": body.themeName,
        "channelName": body.channelName,
        "showSubtitles": not is_clean,
        "showBranding": not is_clean,
        "showProgressBar": (not is_clean) and body.showProgressBar,
        "enableVoiceover": body.enableVoiceover,
        "enableSfx": body.enableSfx,
        "bgmTrack": body.bgmTrack if body.bgmTrack in valid_bgm else "none",
        "bgmVolume": max(0.0, min(0.5, float(body.bgmVolume or 0.1))),
    }

    npx_bin = "npx.cmd" if os.name == "nt" else "npx"
    cmd = [
        npx_bin,
        "remotion",
        "render",
        "src/index.ts",
        comp_id,
        out_abs,
        f"--props={json.dumps(props, ensure_ascii=False)}",
    ]

    if preset == "balanced":
        cmd.extend(["--crf=24", "--jpeg-quality=85"])
    elif preset == "compact":
        cmd.extend(["--crf=26", "--jpeg-quality=80", "--scale=0.6666666666666666"])
    elif preset == "h265":
        cmd.extend(["--codec=h265", "--crf=22", "--jpeg-quality=85"])
    else:
        cmd.extend(["--crf=18"])

    cpu_cnt = os.cpu_count() or 4
    c_mode = (body.concurrencyMode or "auto").strip()
    if c_mode == "fast":
        concurrency = max(2, min(12, cpu_cnt - 1))
    elif c_mode == "eco":
        concurrency = max(1, min(4, cpu_cnt // 2))
    else:
        concurrency = max(2, min(8, round(cpu_cnt * 0.75)))
    cmd.append(f"--concurrency={concurrency}")

    render_id = f"rnd-{uuid.uuid4().hex[:8]}"
    RENDER_TASKS[render_id] = {
        "renderId": render_id,
        "episodeId": episode_id,
        "variant": body.variant,
        "qualityPreset": preset,
        "outRel": out_abs,
        "outUrl": f"/out/{out_name}",
        "status": "running",
        "progress": 1,
        "lastLine": "正在準備 Remotion 渲染任務...",
        "startedAt": int(time.time() * 1000),
    }

    asyncio.create_task(_run_remotion_render(render_id, cmd))
    return {"ok": True, "render": RENDER_TASKS[render_id]}


@router.post("/api/episodes/{episode_id}/still")
async def api_render_still(
    episode_id: str, body: StillFrameBody
) -> dict[str, Any]:
    """依 Remotion 官方 still 指令匯出當前停格影格為 1920x1080 無損 PNG"""
    timeline_path = os.path.join(EPISODES_DIR, f"{episode_id}-timeline.json")
    if not os.path.exists(timeline_path):
        raise HTTPException(status_code=400, detail="尚未產生時間軸 JSON，無法匯出靜態圖")

    sync_episode_registry(PROJECT_ROOT)
    comp_id = to_composition_id(episode_id)
    is_clean = body.variant == "clean"
    target_frame = max(0, int(body.frame or 0))
    ts = time.strftime("%Y%m%d-%H%M%S")
    out_name = f"{episode_id}_frame-{target_frame}_{ts}.png"
    active_out = get_active_out_dir()
    os.makedirs(active_out, exist_ok=True)
    out_abs = os.path.join(active_out, out_name)

    props = {
        "themeName": body.themeName,
        "channelName": body.channelName,
        "showSubtitles": not is_clean,
        "showBranding": not is_clean,
        "showProgressBar": (not is_clean) and body.showProgressBar,
        "enableVoiceover": False,
        "enableSfx": False,
    }

    npx_bin = "npx.cmd" if os.name == "nt" else "npx"
    cmd = [
        npx_bin,
        "remotion",
        "still",
        "src/index.ts",
        comp_id,
        out_abs,
        f"--frame={target_frame}",
        "--image-format=png",
        f"--props={json.dumps(props, ensure_ascii=False)}",
    ]

    def _run_still() -> tuple[int, str]:
        proc = subprocess.run(
            cmd,
            cwd=PROJECT_ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
        return proc.returncode, (proc.stdout or "") + "\n" + (proc.stderr or "")

    async with RENDER_SEMAPHORE:
        code, output = await asyncio.to_thread(_run_still)
    if code != 0 or not os.path.exists(out_abs):
        raise HTTPException(
            status_code=500,
            detail=f"匯出 PNG 失敗 (exit {code})：{output[-400:]}",
        )

    return {
        "ok": True,
        "fileName": out_name,
        "outUrl": f"/out/{out_name}",
        "outRel": out_abs,
        "frame": target_frame,
    }


PPTX_EXPORT_TASKS: dict[str, dict[str, Any]] = {}


def _cleanup_old_pptx_tasks() -> None:
    if len(PPTX_EXPORT_TASKS) <= 30:
        return
    ordered = sorted(PPTX_EXPORT_TASKS.items(), key=lambda kv: kv[1].get("startedAt", 0))
    for k, _ in ordered[:-20]:
        PPTX_EXPORT_TASKS.pop(k, None)


@router.get("/api/pptx-exports/capabilities")
async def api_pptx_capabilities() -> dict[str, Any]:
    return {"agentHandoffAvailable": is_agent_handoff_available()}


@router.post("/api/pptx-exports/focus-skill-store")
async def api_focus_skill_store() -> dict[str, Any]:
    """透過 Skill Store 本機安全通道再次將 Skill Store 主視窗喚起至前景。"""
    handoff_url = os.environ.get("SKILL_STORE_AGENT_HANDOFF_URL", "").strip()
    handoff_token = os.environ.get("SKILL_STORE_HANDOFF_TOKEN", "").strip()
    if not handoff_url or not handoff_token:
        return {"ok": False, "detail": "非 Skill Store 託管模式"}
    focus_url = handoff_url.replace("/_ss_internal/agent_handoff", "/_ss_internal/focus_window")
    try:
        import httpx

        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(focus_url, headers={"X-Handoff-Token": handoff_token})
            return {"ok": resp.status_code == 200}
    except Exception as exc:
        return {"ok": False, "detail": str(exc)}


@router.get("/api/pptx-exports/{task_id}")
async def api_get_pptx_export_task(task_id: str) -> dict[str, Any]:
    task = PPTX_EXPORT_TASKS.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="找不到指定的 PPTX 匯出任務")
    return {"ok": True, "task": task}


@router.post("/api/episodes/{episode_id}/export-pptx")
async def api_export_pptx(
    episode_id: str, body: ExportPptxBody
) -> dict[str, Any]:
    """非同步將單集匯出為 PPTX（支援高畫質截圖版與 Skill Store AI Agent 群創公版交接），回傳 taskId 供前端輪詢進度"""
    mode = "agent_innolux" if str(body.mode or "").strip().lower() == "agent_innolux" else "screenshot"
    if mode == "agent_innolux" and not is_agent_handoff_available():
        raise HTTPException(
            status_code=400,
            detail="請從 Skill Store 啟動工作台，即可一鍵投餵給 AI Agent（generate-innolux-ppt）。",
        )
    active_out = get_active_out_dir()
    os.makedirs(active_out, exist_ok=True)
    _cleanup_old_pptx_tasks()

    task_id = f"pptx-{uuid.uuid4().hex[:10]}"
    task: dict[str, Any] = {
        "taskId": task_id,
        "episodeId": episode_id,
        "mode": mode,
        "status": "running",
        "progress": 2,
        "message": "正在準備任務...",
        "result": None,
        "error": None,
        "startedAt": int(time.time() * 1000),
    }
    PPTX_EXPORT_TASKS[task_id] = task

    def _on_progress(pct: int, msg: str) -> None:
        task["progress"] = max(0, min(100, int(pct)))
        task["message"] = str(msg or "")

    async def _runner() -> None:
        try:
            async with RENDER_SEMAPHORE:
                res = await export_episode_to_pptx(
                    episode_id,
                    mode=mode,
                    include_subtitles=bool(body.includeSubtitles),
                    include_beat_stills=bool(body.includeBeatStills),
                    theme_name=body.themeName,
                    channel_name=body.channelName,
                    show_progress_bar=bool(body.showProgressBar),
                    out_dir=active_out,
                    progress_cb=_on_progress,
                )
            task["status"] = "done"
            task["progress"] = 100
            task["result"] = res
            task["message"] = str(res.get("message") or f"匯出完成（共 {res.get('slideCount', '')} 頁）")
        except Exception as exc:
            task["status"] = "error"
            task["error"] = str(exc)
            task["message"] = f"失敗：{exc}"

    asyncio.create_task(_runner())
    return {"ok": True, "taskId": task_id, "task": task}


@router.get("/api/renders")
async def api_list_renders() -> dict[str, Any]:
    return {"renders": list(RENDER_TASKS.values())}
