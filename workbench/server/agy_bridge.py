"""
Antigravity 本機 ConversationService 橋接器：
1. 自動從環境變數或 MCP Server 同步檔 (.runtime_bridge.json) 取得 ANTIGRAVITY_LS_ADDRESS / CSRF_TOKEN / PROJECT_ID
2. 將需求與已清洗的多來源打包為 briefs/<episodeId>/BRIEF.md
3. 透過 Connect HTTP+JSON 建立新對話並帶入 tech-explainer-video 技能自動產出劇本與語音時間軸
4. 支援輪詢 GetConversation 取得即時執行狀態 (RUN_STATE_RUNNING / RUN_STATE_IDLE)
"""

from __future__ import annotations

import json
import logging
import os
import subprocess
import time
from typing import Any

import httpx

logger = logging.getLogger(__name__)


class AntigravityBridge:
    def __init__(self, project_root: str) -> None:
        self.project_root = project_root
        self.bridge_file = os.path.join(project_root, "workbench", ".runtime_bridge.json")
        self._cli_procs: dict[str, subprocess.Popen[str]] = {}
        self._sync_from_env()

    def _sync_from_env(self) -> None:
        ls_addr = os.environ.get("ANTIGRAVITY_LS_ADDRESS", "").strip()
        csrf = os.environ.get("ANTIGRAVITY_CSRF_TOKEN", "").strip()
        proj_id = os.environ.get("ANTIGRAVITY_PROJECT_ID", "").strip()
        if ls_addr and csrf:
            self.save_credentials(ls_addr, csrf, proj_id)

    def save_credentials(
        self, ls_address: str, csrf_token: str, project_id: str = ""
    ) -> None:
        os.makedirs(os.path.dirname(self.bridge_file), exist_ok=True)
        existing = self.load_credentials()
        data = {
            "lsAddress": ls_address.strip() or existing.get("lsAddress", ""),
            "csrfToken": csrf_token.strip() or existing.get("csrfToken", ""),
            "projectId": project_id.strip() or existing.get("projectId", ""),
            "updatedAt": int(time.time() * 1000),
        }
        with open(self.bridge_file, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    def load_credentials(self) -> dict[str, Any]:
        ls_addr = os.environ.get("ANTIGRAVITY_LS_ADDRESS", "").strip()
        csrf = os.environ.get("ANTIGRAVITY_CSRF_TOKEN", "").strip()
        proj_id = os.environ.get("ANTIGRAVITY_PROJECT_ID", "").strip()

        file_data: dict[str, Any] = {}
        if os.path.exists(self.bridge_file):
            try:
                with open(self.bridge_file, "r", encoding="utf-8") as f:
                    file_data = json.load(f)
            except Exception as exc:
                logger.warning("讀取橋接憑證檔 %s 失敗: %s", self.bridge_file, exc)
                file_data = {}

        return {
            "lsAddress": ls_addr or file_data.get("lsAddress", ""),
            "csrfToken": csrf or file_data.get("csrfToken", ""),
            "projectId": proj_id or file_data.get("projectId", ""),
            "updatedAt": file_data.get("updatedAt", 0),
        }

    async def check_status(self) -> dict[str, Any]:
        creds = self.load_credentials()
        ls_addr = creds["lsAddress"]
        csrf = creds["csrfToken"]
        if not ls_addr or not csrf:
            return {
                "connected": False,
                "mode": "cli-fallback",
                "message": "尚未收到 Antigravity 面板連線資訊（開啟側邊欄面板或從 Antigravity 啟動即可自動連線；目前可使用本機 Gemini CLI 備援）",
            }

        try:
            async with httpx.AsyncClient(timeout=3.5) as client:
                resp = await client.post(
                    f"http://{ls_addr}/product.v1.ConversationService/ListConversations",
                    headers={
                        "Content-Type": "application/json",
                        "Connect-Protocol-Version": "1",
                        "x-antigravity-csrf-token": csrf,
                    },
                    json={"pageSize": 1},
                )
                if resp.status_code == 200:
                    return {
                        "connected": True,
                        "mode": "antigravity-api",
                        "projectId": creds.get("projectId", ""),
                        "message": "已直連 Antigravity 本機 ConversationService",
                    }
        except Exception as exc:
            logger.debug("檢查 Antigravity 連線狀態失敗: %s", exc)

        return {
            "connected": False,
            "mode": "cli-fallback",
            "message": "Antigravity 連線端點已過期或未開啟，重新開啟 Antigravity 面板即可刷新憑證",
        }

    async def create_conversation(
        self,
        title: str,
        prompt_text: str,
        model: str = "flash",
        tags: list[str] | None = None,
    ) -> dict[str, Any]:
        creds = self.load_credentials()
        ls_addr = creds["lsAddress"]
        csrf = creds["csrfToken"]
        project_id = creds["projectId"]

        if ls_addr and csrf:
            payload: dict[str, Any] = {
                "title": title,
                "model": model if model in ("flash_lite", "flash", "pro") else "flash",
                "tags": tags or ["tech-explainer-workbench"],
                "prompt": [{"text": prompt_text}],
            }
            if project_id:
                payload["projectId"] = project_id

            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"http://{ls_addr}/product.v1.ConversationService/CreateConversation",
                    headers={
                        "Content-Type": "application/json",
                        "Connect-Protocol-Version": "1",
                        "x-antigravity-csrf-token": csrf,
                    },
                    json=payload,
                )
                resp.raise_for_status()
                body = resp.json()
                conv = body.get("conversation") or {}
                return {
                    "runner": "antigravity",
                    "conversationId": conv.get("id", ""),
                    "runState": (conv.get("state") or {}).get(
                        "runState", "RUN_STATE_RUNNING"
                    ),
                }

        # 若使用者完全沒開 Antigravity 單獨執行 Web，自動降級呼叫本機 Gemini CLI 非同步背景執行
        # 短 prompt 直接帶 -p，超長 prompt 透過 stdin 傳遞，避免 Windows CreateProcess 命令列 32KB 上限
        gemini_cmd = "gemini.cmd" if os.name == "nt" else "gemini"
        use_stdin = len(prompt_text) >= 12000
        p_arg = "請依標準輸入（stdin）提供的任務指示執行" if use_stdin else prompt_text
        proc = subprocess.Popen(
            [gemini_cmd, "--yolo", "-p", p_arg],
            cwd=self.project_root,
            stdin=subprocess.PIPE if use_stdin else subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if use_stdin and proc.stdin is not None:
            try:
                proc.stdin.write(prompt_text)
                proc.stdin.close()
            except Exception as exc:
                logger.warning("寫入 Gemini CLI stdin 失敗: %s", exc)
        conv_id = f"cli-pid-{proc.pid}"
        self._cli_procs[conv_id] = proc
        return {
            "runner": "gemini-cli",
            "conversationId": conv_id,
            "pid": proc.pid,
            "runState": "RUN_STATE_RUNNING",
        }

    def get_cli_process_status(self, conversation_id: str) -> dict[str, Any] | None:
        proc = self._cli_procs.get(conversation_id)
        if proc is None:
            return None
        ret = proc.poll()
        if ret is None:
            return {"running": True, "returncode": None}
        stderr_tail = ""
        if proc.stderr is not None:
            try:
                stderr_tail = (proc.stderr.read() or "").strip()[-400:]
            except Exception:
                pass
        self._cli_procs.pop(conversation_id, None)
        return {"running": False, "returncode": ret, "stderr": stderr_tail}

    async def get_conversation(self, conversation_id: str) -> dict[str, Any] | None:
        if not conversation_id or conversation_id.startswith("cli-pid-"):
            return None
        creds = self.load_credentials()
        ls_addr = creds["lsAddress"]
        csrf = creds["csrfToken"]
        if not ls_addr or not csrf:
            return None

        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                resp = await client.post(
                    f"http://{ls_addr}/product.v1.ConversationService/GetConversation",
                    headers={
                        "Content-Type": "application/json",
                        "Connect-Protocol-Version": "1",
                        "x-antigravity-csrf-token": csrf,
                    },
                    json={"conversationId": conversation_id},
                )
                if resp.status_code == 200:
                    return resp.json()
        except Exception as exc:
            logger.debug("查詢 Antigravity 對話 %s 失敗: %s", conversation_id, exc)
            return None
        return None
