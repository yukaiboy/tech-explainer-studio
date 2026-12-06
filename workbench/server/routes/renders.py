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

from workbench.server.models import RenderEpisodeBody, StillFrameBody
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


@router.get("/api/renders")
async def api_list_renders() -> dict[str, Any]:
    return {"renders": list(RENDER_TASKS.values())}
