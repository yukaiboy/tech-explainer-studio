"""
Tech Explainer Studio Workbench — 共用路徑、JSON 原子儲存層、單集鎖與渲染佇列控管
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import subprocess
import threading
from typing import Any

from workbench.server.llm_runner import resolve_output_dir

logger = logging.getLogger(__name__)

PROJECT_ROOT = os.path.dirname(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
)
BRIEFS_DIR = os.path.join(PROJECT_ROOT, "briefs")
STAGING_DIR = os.path.join(BRIEFS_DIR, "_staging")
STAGING_INDEX = os.path.join(STAGING_DIR, "sources.json")
JOBS_INDEX = os.path.join(BRIEFS_DIR, "jobs.json")
EPISODES_DIR = os.path.join(PROJECT_ROOT, "src", "episodes")
PUBLIC_DIR = os.path.join(PROJECT_ROOT, "public")
OUT_DIR = os.path.join(PROJECT_ROOT, "out")
SKILL_PATH = os.path.abspath(
    os.path.join(PROJECT_ROOT, "..", ".agents", "skills", "tech-explainer-video", "SKILL.md")
)

os.makedirs(STAGING_DIR, exist_ok=True)
os.makedirs(BRIEFS_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

RENDER_TASKS: dict[str, dict[str, Any]] = {}
# 同時最多允許 1 個 Remotion Chromium 渲染任務執行，避免多進程並發導致本機 OOM
RENDER_SEMAPHORE = asyncio.Semaphore(1)
_MAX_COMPLETED_RENDERS = 30

_json_store_lock = threading.Lock()
_episode_write_locks: dict[str, asyncio.Lock] = {}


def episode_write_lock(episode_id: str) -> asyncio.Lock:
    return _episode_write_locks.setdefault(episode_id, asyncio.Lock())


def cleanup_stale_renders() -> None:
    """保留進行中與最近 30 筆已結束的渲染紀錄，避免記憶體無界增長"""
    finished = [
        (rid, int(t.get("finishedAt") or t.get("startedAt") or 0))
        for rid, t in RENDER_TASKS.items()
        if t.get("status") in ("done", "failed")
    ]
    if len(finished) <= _MAX_COMPLETED_RENDERS:
        return
    finished.sort(key=lambda x: x[1], reverse=True)
    for rid, _ in finished[_MAX_COMPLETED_RENDERS:]:
        RENDER_TASKS.pop(rid, None)


def get_active_out_dir() -> str:
    d = resolve_output_dir(PROJECT_ROOT)
    os.makedirs(d, exist_ok=True)
    return d


def load_json_list(path: str) -> list[dict[str, Any]]:
    if not os.path.exists(path):
        return []
    with _json_store_lock:
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except Exception as exc:
            logger.warning("讀取 JSON 清單檔 %s 失敗: %s", path, exc)
            return []


def save_json_list(path: str, items: list[dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp_path = f"{path}.{os.getpid()}.{threading.get_ident()}.tmp"
    with _json_store_lock:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)
        os.replace(tmp_path, path)


def load_staged_sources() -> list[dict[str, Any]]:
    return load_json_list(STAGING_INDEX)


def save_staged_sources(items: list[dict[str, Any]]) -> None:
    save_json_list(STAGING_INDEX, items)


def load_jobs() -> list[dict[str, Any]]:
    return load_json_list(JOBS_INDEX)


def save_jobs(items: list[dict[str, Any]]) -> None:
    save_json_list(JOBS_INDEX, items)


def to_composition_id(episode_id: str) -> str:
    parts = [p for p in re.split(r"[^a-zA-Z0-9]+", episode_id) if p]
    return "".join(p[0].upper() + p[1:] for p in parts) + "Episode"


def sync_episode_registry(project_root: str | None = None) -> None:
    root = project_root or PROJECT_ROOT
    node_bin = "node.exe" if os.name == "nt" else "node"
    script = os.path.join(root, "scripts", "sync_registry.mjs")
    if os.path.exists(script):
        try:
            subprocess.run(
                [node_bin, script],
                cwd=root,
                check=False,
                capture_output=True,
                timeout=15,
            )
        except Exception as exc:
            logger.warning("同步單集註冊表 sync_registry.mjs 失敗: %s", exc)
