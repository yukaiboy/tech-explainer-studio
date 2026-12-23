"""測試 Skill Store 託管模式下的 AI 設定載入與不落地保存行為。"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from workbench.server.llm_runner import is_managed_by_skill_store, load_ai_config, save_ai_config


def test_managed_mode_overrides_keys_and_shares_tts_key(tmp_path: Path, monkeypatch) -> None:
    wb_dir = tmp_path / "workbench"
    wb_dir.mkdir(parents=True)
    (wb_dir / ".ai_config.json").write_text(
        json.dumps(
            {
                "provider": "local",
                "ttsProvider": "edge",
                "innoluxApiKey": "stale-disk-key",
                "innoluxTtsApiKey": "stale-tts-key",
            }
        ),
        encoding="utf-8",
    )

    monkeypatch.setenv("TECH_EXPLAINER_MANAGED_BY", "skill-store")
    monkeypatch.setenv("INNOLUX_API_KEY", "injected-key-123")
    monkeypatch.delenv("INNOLUX_TTS_API_KEY", raising=False)
    monkeypatch.setenv("INNOLUX_MODEL", "gemini-4-hydrogen")

    assert is_managed_by_skill_store() is True
    cfg = load_ai_config(str(tmp_path))
    assert cfg["provider"] == "innolux"
    assert cfg["ttsProvider"] == "innolux_tts"
    assert cfg["innoluxApiKey"] == "injected-key-123"
    assert cfg["innoluxTtsApiKey"] == "injected-key-123"
    assert cfg["innoluxModel"] == "gemini-4-hydrogen"


def test_managed_mode_does_not_persist_secrets_to_disk(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("TECH_EXPLAINER_MANAGED_BY", "skill-store")
    monkeypatch.setenv("INNOLUX_API_KEY", "runtime-secret")
    monkeypatch.setenv("INNOLUX_TTS_API_KEY", "runtime-secret")

    saved = save_ai_config(
        str(tmp_path),
        {
            "defaultChannelName": "MyChannel",
            "innoluxApiKey": "should-not-write",
            "innoluxTtsApiKey": "should-not-write",
            "openaiApiKey": "should-not-write",
        },
    )
    assert saved["defaultChannelName"] == "MyChannel"
    assert saved["innoluxApiKey"] == "runtime-secret"
    assert saved["innoluxTtsApiKey"] == "runtime-secret"

    on_disk = json.loads((tmp_path / "workbench" / ".ai_config.json").read_text(encoding="utf-8"))
    assert on_disk["defaultChannelName"] == "MyChannel"
    assert on_disk["innoluxApiKey"] == ""
    assert on_disk["innoluxTtsApiKey"] == ""
    assert on_disk["openaiApiKey"] == ""


def test_managed_mode_respects_user_saved_model(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("TECH_EXPLAINER_MANAGED_BY", "skill-store")
    monkeypatch.setenv("INNOLUX_API_KEY", "runtime-secret")
    monkeypatch.setenv("INNOLUX_MODEL", "gemini-3.8-flash")

    # 尚未儲存模型前，沿用環境變數當預設
    initial = load_ai_config(str(tmp_path))
    assert initial["innoluxModel"] == "gemini-3.8-flash"

    # 使用者切換模型並儲存後，不應再跳回 INNOLUX_MODEL
    saved = save_ai_config(str(tmp_path), {"innoluxModel": "gemini-4-hydrogen"})
    assert saved["innoluxModel"] == "gemini-4-hydrogen"

    reloaded = load_ai_config(str(tmp_path))
    assert reloaded["innoluxModel"] == "gemini-4-hydrogen"
    assert reloaded["innoluxApiKey"] == "runtime-secret"


def test_unmanaged_mode_preserves_legacy_behavior(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.delenv("TECH_EXPLAINER_MANAGED_BY", raising=False)
    monkeypatch.delenv("INNOLUX_API_KEY", raising=False)
    monkeypatch.delenv("INNOLUX_TTS_API_KEY", raising=False)

    assert is_managed_by_skill_store() is False
    saved = save_ai_config(str(tmp_path), {"innoluxApiKey": "local-key", "defaultChannelName": "Demo"})
    assert saved["innoluxApiKey"] == "local-key"
    on_disk = json.loads((tmp_path / "workbench" / ".ai_config.json").read_text(encoding="utf-8"))
    assert on_disk["innoluxApiKey"] == "local-key"
