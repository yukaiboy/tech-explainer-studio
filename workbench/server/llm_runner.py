"""
多引擎 AI 劇本直連生成器與 102 種視覺積木校驗／去重／單幕重寫引擎：
1. 支援 4 種引擎：antigravity (CLI 單幕快寫) / local (Ollama & LM Studio) / innolux (gemini) / openai_compat
2. 完整支援 102 種（101 標準 + custom-svg）2D 動態視覺積木規格校驗與自動容錯補齊
3. 內建「單集嚴格不重複去重器」(deduplicate_script_visuals)：101 幕內自動將重複積木無損轉為相近未登場積木
4. 支援單一分鏡「AI 重寫此幕畫面」(regenerate_single_beat_visual) 與單幕草稿生成
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import mimetypes
import os
import re
import subprocess
from typing import Any

import httpx

logger = logging.getLogger(__name__)

from workbench.server.visual_registry import (
    ALL_VISUAL_TYPES,
    ALLOWED_VISUAL_TYPES,
    CUSTOM_ESCAPE_TYPES,
    MEDIA_VISUAL_TYPES,
    SEMANTIC_SIBLINGS,
    STANDARD_VISUAL_COUNT,
    TOTAL_VISUAL_COUNT,
    VISUAL_INDEX_TABLE,
    VISUAL_SPECS_CATALOG_ALL as VISUAL_SPECS_CATALOG,
    build_subset_schema_catalog,
    select_candidate_types_for_single_beat,
)
from workbench.server.visual_sanitizer import (
    ICON_ALIASES,
    VALID_ICONS,
    convert_visual_dict,
    fix_icon as _fix_icon,
    sanitize_visual as _sanitize_visual,
)

VALID_SFX = {"whoosh", "pop", "click", "chime", "none"}
VALID_TRANSITIONS = {
    "fade",
    "zoom-in",
    "slide-left",
    "slide-up",
    "blur-dissolve",
    "wipe-right",
    "iris-reveal",
    "clock-wipe",
    "flip-3d",
    "none",
}
VALID_PATTERNS = {"grid", "dots", "diagonal", "scanline", "plain"}

_CUSTOM_SVG_THEME_RULE = (
    "【custom-svg 深淺主題通吃與分層順序規範】：\n"
    "1. 所有卡片底框、分隔線與文字顏色一律優先使用 CSS 語意變數 "
    "`var(--bg-card)`（卡片主底）、`var(--bg-card-elevated)`（次級區塊底）、`var(--surface-muted)`（內嵌條列或淺霧膠囊底）、"
    "`var(--border-subtle)`（外框與格線）、`var(--text-primary)`（主要深／淺文字）、`var(--text-secondary)`（副標說明）、"
    "`var(--text-muted)`（輔助文字）、`var(--accent)`／`var(--accent-bright)`／`var(--accent-soft)`（主強調色）、"
    "`var(--success)`、`var(--danger)`；**強調色文字、項目符號與細線描邊請優先用 `var(--accent-bright)`（深淺主題皆清晰）**，而 `var(--accent)` 適合用於實心膠囊或按鈕底色；**若在 `var(--accent)`、`var(--accent-bright)`、`var(--success)`、`var(--danger)` 等實心強調色膠囊標籤內放文字，文字必須用 `var(--text-on-accent)`**（或改用 `var(--accent-soft)` 淺底＋`var(--accent)` 框線配 `var(--text-primary)`），**嚴禁把 `var(--text-primary)` 直接放在 `var(--accent)` 實心底上，也嚴禁硬編碼深色外底框 `#0f172a`／`#1e293b`**。\n"
    "2. **嚴禁把箭頭與流程連線放在 `svgLayers[0]`（第 0 層），也嚴禁把所有箭頭統一塞到最後一層！** 第 0 層只能放最外層底框／背景容器（不可出現任何孤立指向空氣的箭頭）；**請將每段連接箭頭併入其「目標區域」的同一圖層**，依閱讀與口播順序接力登場，例如：`[0] 底框容器 → [1] 區域 A → [2] (A→B 箭頭＋區域 B) → [3] (B→C 箭頭＋區域 C)`，讓畫面從一區推到下一區時箭頭同步跑出來。"
)

INNOLUX_PROXY_BASE = "http://innoai.cminl.oa/agency/proxy"

INNOLUX_LLM_MODELS: list[dict[str, str]] = [
    {"platform": "google", "name": "gemini-4-hydrogen", "label": "gemini-4-hydrogen"},
    {"platform": "google", "name": "gemini-3.1-pro-preview", "label": "gemini-3.1-pro-preview"},
    {"platform": "google", "name": "gemini-3-flash-preview", "label": "gemini-3-flash-preview"},
    {"platform": "google", "name": "gemini-3.5-flash-lite", "label": "gemini-3.5-flash-lite"},
    {"platform": "google", "name": "gemini-3.8-flash", "label": "gemini-3.8-flash"},
    {"platform": "google", "name": "gemini-3.1-flash-lite", "label": "gemini-3.1-flash-lite"},
    {"platform": "azure", "name": "gpt-5.4-mini", "label": "gpt-5.4-mini"},
    {"platform": "azure", "name": "gpt-6-luna", "label": "gpt-6-luna"},
    {"platform": "azure", "name": "gpt-5.1", "label": "Azure gpt-5.1"},
    {"platform": "azure", "name": "gpt-5-mini", "label": "Azure gpt-5-mini"},
    {"platform": "azure", "name": "gpt-5.4-nano", "label": "gpt-5.4-nano"},
]

INNOLUX_MODEL_PLATFORM: dict[str, str] = {
    m["name"]: m["platform"] for m in INNOLUX_LLM_MODELS
}

DEFAULT_AI_CONFIG: dict[str, Any] = {
    "provider": "antigravity",
    "localBaseUrl": "http://127.0.0.1:11434/v1",
    "localModel": "qwen2.5:14b",
    "localApiKey": "ollama",
    "innoluxApiKey": "",
    "innoluxModel": "gemini-3-flash-preview",
    "openaiBaseUrl": "https://api.openai.com/v1",
    "openaiApiKey": "",
    "openaiModel": "gpt-4o-mini",
    "ttsProvider": "edge",
    "ttsBaseUrl": "http://127.0.0.1:8880/v1",
    "ttsApiKey": "",
    "ttsModel": "kokoro",
    "ttsVoice": "zf_xiaoxiao",
    "innoluxTtsEndpoint": "http://innoai.cminl.oa/agency/proxy/google/v1beta/models/gemini-3.1-flash-tts-preview:generateContent",
    "innoluxTtsApiKey": "",
    "innoluxTtsVoice": "Kore",
    "ttsOfflineVoice": "",
    "ttsFallbackOffline": "true",
    "defaultChannelName": "YuKai AI影片",
    "outputDir": "out",
}


def resolve_output_dir(project_root: str, raw_dir: str | None = None) -> str:
    """將設定中的 outputDir 解析為規範化絕對路徑（支援相對路徑如 out 或任意磁碟絕對路徑）"""
    target = (raw_dir if raw_dir is not None else load_ai_config(project_root).get("outputDir", "out")).strip()
    if not target:
        target = "out"
    if os.path.isabs(target):
        return os.path.normpath(target)
    return os.path.normpath(os.path.join(project_root, target))

SCRIPT_SYSTEM_INSTRUCTION = f"""你是台灣頂尖的 2D 動態圖解科技解說影片導演與編劇。
請將使用者的需求與來源素材，轉換為嚴格符合下方 JSON 規格的單集劇本物件（純 JSON 輸出，不要加 Markdown ```json 外框或任何解釋文字）。

【語言、節奏與嚴格不重複鐵律】
1. 全程一律使用「繁體中文（台灣用語）」（例如：專案、檔案、終端機、權限、系統提示詞、執行緒、伺服器、資料庫、套件）。
2. **第 1 幕（開場破題鐵律）**：必須開門見山說清楚「這個主題／工具／架構是什麼」以及「它能做到什麼核心能力或解決什麼問題」，讓觀眾 5 秒內抓到重點，嚴禁一開始就跳進細碎實作。
3. **最後一幕（總結與感謝收看鐵律）**：禁止講完最後一個技術細節就突然結束！最後一幕必須整理本集核心總結，並以自然親切的道別收尾（例如「以上就是今天的重點解析，感謝收看！」），視覺優先選用 `key-takeaways`、`tldr-banner` 或 `quote-callout`，`sfx` 設為 `chime`。
4. 每個分鏡（Beat）的 `narration` 口播台詞長度請依節奏混搭短衝擊（12～20 字）與深度講解（32～52 字），節奏明快有起伏。
5. **單行字幕與標點鐵律**：`subtitleLines` 必須是 `narration` 的逐字原文切分（不可濃縮、不可改寫、不可省略任何字），且**每一條都應落在「自然單行」長度（約 18～28 個中文字，中英混排視覺寬度不超過 29 個全形字）**——既不要過長折行到第二行，也不要切得太碎（避免出現少於 10 字的孤兒短句）。另 **`narration` 與 `subtitleLines` 嚴禁使用分號（`；` 或 `;`）**，一律改用逗號（`，`）或句號（`。`）斷句。並在 `highlights` 挑選 2～3 個關鍵詞。
6. `icon` 欄位只能從以下清單挑選：`star`, `wrench`, `shield`, `terminal`, `folder`, `cpu`, `zap`, `globe`, `smartphone`, `laptop`, `alert`, `check`, `x`, `bot`, `layers`, `lock`, `unlock`, `code`, `git`, `thumbs-up`, `help`, `file`, `image`, `wand`, `type`。
7. `sfx` 只能是：`whoosh`（章節開頭）、`pop`（一般登場）、`click`（切換）、`chime`（結尾總結）。

【頂層 JSON 結構】
{{
  "episodeId": "字串",
  "title": "吸引人的繁體中文影片標題",
  "voice": "zh-TW-HsiaoChenNeural",
  "rate": "+10%",
  "fps": 30,
  "beats": [
    {{
      "id": "beat-01",
      "chapter": {{ "badgeText": "1", "title": "章節短標題（僅在章節轉折幕需要）" }},
      "narration": "口播旁白全文...",
      "subtitleLines": ["第一行字幕", "第二行字幕"],
      "highlights": ["關鍵字1", "關鍵字2"],
      "sfx": "whoosh",
      "visual": {{ ...從下方 {STANDARD_VISUAL_COUNT} 種標準積木挑選且不重複... }}
    }}
  ]
}}

{VISUAL_SPECS_CATALOG}
"""


MANAGED_SECRET_KEYS = (
    "innoluxApiKey",
    "innoluxTtsApiKey",
    "openaiApiKey",
    "geminiApiKey",
    "localApiKey",
    "ttsApiKey",
)


def is_managed_by_skill_store() -> bool:
    """是否由 Skill Store 託管啟動（強制使用環境變數注入之金鑰且不落地寫入磁碟）。"""
    return os.environ.get("TECH_EXPLAINER_MANAGED_BY", "").strip().lower() == "skill-store"


def load_ai_config(project_root: str) -> dict[str, Any]:
    cfg_path = os.path.join(project_root, "workbench", ".ai_config.json")
    data = dict(DEFAULT_AI_CONFIG)
    saved_model = ""
    saved_channel = ""
    if os.path.exists(cfg_path):
        try:
            with open(cfg_path, "r", encoding="utf-8") as f:
                saved = json.load(f)
                if isinstance(saved, dict):
                    saved_model = str(saved.get("innoluxModel") or "").strip()
                    saved_channel = str(saved.get("defaultChannelName") or "").strip()
                    data.update(saved)
        except Exception as exc:
            logger.warning("讀取 AI 設定檔 %s 失敗: %s", cfg_path, exc)
    if data.get("provider") == "gemini":
        data["provider"] = "innolux"

    if is_managed_by_skill_store():
        env_key = os.environ.get("INNOLUX_API_KEY", "").strip()
        env_tts_key = os.environ.get("INNOLUX_TTS_API_KEY", "").strip() or env_key
        env_model = os.environ.get("INNOLUX_MODEL", "").strip()
        env_channel = os.environ.get("TECH_EXPLAINER_DEFAULT_CHANNEL", "").strip()
        if env_key:
            data["provider"] = "innolux"
            data["innoluxApiKey"] = env_key
        if not saved_model and env_model:
            data["innoluxModel"] = env_model
        if not saved_channel and env_channel:
            data["defaultChannelName"] = env_channel
        if env_tts_key:
            data["ttsProvider"] = "innolux_tts"
            data["innoluxTtsApiKey"] = env_tts_key
        if not str(data.get("innoluxModel") or "").strip():
            data["innoluxModel"] = "gemini-3-flash-preview"
        return data

    if not data.get("innoluxApiKey") and os.environ.get("INNOLUX_API_KEY"):
        data["innoluxApiKey"] = os.environ["INNOLUX_API_KEY"]
    if not str(data.get("innoluxModel") or "").strip():
        data["innoluxModel"] = "gemini-3-flash-preview"
    if not data.get("openaiApiKey") and os.environ.get("OPENAI_API_KEY"):
        data["openaiApiKey"] = os.environ["OPENAI_API_KEY"]
    if not data.get("innoluxTtsApiKey") and os.environ.get("INNOLUX_TTS_API_KEY"):
        data["innoluxTtsApiKey"] = os.environ["INNOLUX_TTS_API_KEY"]
    return data


def save_ai_config(project_root: str, updates: dict[str, Any]) -> dict[str, Any]:
    current = load_ai_config(project_root)
    managed = is_managed_by_skill_store()
    for k in DEFAULT_AI_CONFIG:
        if k in updates and updates[k] is not None:
            if managed and k in MANAGED_SECRET_KEYS:
                continue
            current[k] = str(updates[k]).strip()
    to_persist = dict(current)
    if managed:
        for secret_key in MANAGED_SECRET_KEYS:
            to_persist[secret_key] = ""
    cfg_path = os.path.join(project_root, "workbench", ".ai_config.json")
    os.makedirs(os.path.dirname(cfg_path), exist_ok=True)
    with open(cfg_path, "w", encoding="utf-8") as f:
        json.dump(to_persist, f, ensure_ascii=False, indent=2)
    return load_ai_config(project_root) if managed else current


def _split_subtitles_fallback(narration: str) -> list[str]:
    from scripts.build_audio import auto_wrap_narration

    return auto_wrap_narration(narration)





def deduplicate_script_visuals(script_obj: dict[str, Any]) -> dict[str, Any]:
    """
    嚴格不重複校驗器：
    同一集在前 80 幕內，若出現已經使用過的標準 visual.type，自動挑選語意最相近且尚未登場的標準積木無損轉換！
    （custom-svg 為自由創作逃生門，允許通過並嚴格淨化，但不納入自動去重替換候選池）
    """
    beats = script_obj.get("beats")
    if not isinstance(beats, list):
        return script_obj

    used: set[str] = set()
    for beat in beats:
        if len(used) >= len(ALL_VISUAL_TYPES):
            used.clear()
        vis = beat.get("visual") or {}
        vtype = str(vis.get("type") or "prompt-template")
        narration = str(beat.get("narration") or "")

        if vtype in CUSTOM_ESCAPE_TYPES:
            beat["visual"] = _sanitize_visual(vis, narration)
            continue

        if vtype not in ALL_VISUAL_TYPES or vtype in used:
            candidates = SEMANTIC_SIBLINGS.get(vtype, []) + ALL_VISUAL_TYPES
            chosen = next((c for c in candidates if c not in used and c not in CUSTOM_ESCAPE_TYPES), "prompt-template")
            beat["visual"] = convert_visual_dict(vis, chosen, narration)
            used.add(chosen)
        else:
            beat["visual"] = _sanitize_visual(vis, narration)
            used.add(vtype)

    return script_obj


def _parse_json_object_loose(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"<think>[\s\S]*?</think>", "", cleaned, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError(f"AI 回傳內容不包含有效 JSON 物件：{cleaned[:200]}")
    obj = json.loads(cleaned[start : end + 1])
    if not isinstance(obj, dict):
        raise ValueError("AI 回傳結構不是 JSON 物件")
    return obj


def extract_and_sanitize_script(
    raw_text: str,
    episode_id: str,
    voice: str,
    rate: str,
) -> dict[str, Any]:
    obj = _parse_json_object_loose(raw_text)
    raw_beats = obj.get("beats")
    if not isinstance(raw_beats, list) or len(raw_beats) == 0:
        raise ValueError("AI 回傳的劇本缺少 beats 分鏡陣列")

    from scripts.build_audio import resolve_subtitle_lines, sanitize_no_semicolon

    sanitized_beats: list[dict[str, Any]] = []
    for idx, b in enumerate(raw_beats, start=1):
        if not isinstance(b, dict):
            continue
        narration = sanitize_no_semicolon(str(b.get("narration") or "").strip())
        if not narration:
            continue
        sub_lines = b.get("subtitleLines")
        raw_subs = (
            [str(x).strip() for x in sub_lines if str(x).strip()]
            if isinstance(sub_lines, list)
            else None
        )
        clean_subs = resolve_subtitle_lines(narration, raw_subs)

        hl = b.get("highlights")
        clean_hl = (
            [str(x).strip() for x in hl if str(x).strip()][:5]
            if isinstance(hl, list)
            else []
        )
        sfx = str(b.get("sfx") or "pop").strip().lower()
        if sfx not in VALID_SFX:
            sfx = "pop"

        raw_vis = b.get("visual")
        if not isinstance(raw_vis, dict) and b.get("visualType"):
            raw_vis = {"type": str(b.get("visualType"))}

        beat_item: dict[str, Any] = {
            "id": f"beat-{idx:02d}",
            "narration": narration,
            "subtitleLines": clean_subs,
            "highlights": clean_hl,
            "sfx": sfx,
            "visual": _sanitize_visual(raw_vis, narration),
        }
        vb = str(b.get("visualBrief") or "").strip()
        if vb:
            beat_item["visualBrief"] = vb
        trans = str(b.get("transition") or "").strip().lower()
        if trans in VALID_TRANSITIONS:
            beat_item["transition"] = trans

        chap = b.get("chapter")
        if isinstance(chap, dict) and chap.get("title"):
            chap_out: dict[str, Any] = {
                "badgeText": str(chap.get("badgeText") or str(idx))[:4],
                "title": str(chap.get("title")).strip()[:48],
            }
            c_pat = str(chap.get("bgPattern") or "").strip().lower()
            if c_pat in VALID_PATTERNS:
                chap_out["bgPattern"] = c_pat
            beat_item["chapter"] = chap_out
        sanitized_beats.append(beat_item)

    if not sanitized_beats:
        raise ValueError("校驗後無有效分鏡內容")

    result: dict[str, Any] = {
        "episodeId": episode_id,
        "title": str(obj.get("title") or episode_id).strip(),
        "voice": voice,
        "rate": rate,
        "fps": 30,
        "beats": sanitized_beats,
    }
    top_pat = str(obj.get("bgPattern") or "").strip().lower()
    if top_pat in VALID_PATTERNS:
        result["bgPattern"] = top_pat
    return deduplicate_script_visuals(result)


async def list_local_models(base_url: str, api_key: str = "") -> list[str]:
    base = base_url.rstrip("/")
    headers: dict[str, str] = {}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    async with httpx.AsyncClient(timeout=5.0) as client:
        try:
            r = await client.get(f"{base}/models", headers=headers)
            if r.status_code == 200:
                items = r.json().get("data") or []
                names = [str(m.get("id")) for m in items if m.get("id")]
                if names:
                    return names
        except Exception as exc:
            logger.debug("查詢 /models 失敗 (%s): %s", base, exc)

        ollama_root = re.sub(r"/v1$", "", base)
        try:
            r2 = await client.get(f"{ollama_root}/api/tags")
            if r2.status_code == 200:
                models = r2.json().get("models") or []
                return [str(m.get("name")) for m in models if m.get("name")]
        except Exception as exc:
            logger.debug("查詢 Ollama /api/tags 失敗 (%s): %s", ollama_root, exc)

    return []


def _resolve_innolux_platform(model: str) -> str:
    clean = (model or "").strip()
    if clean in INNOLUX_MODEL_PLATFORM:
        return INNOLUX_MODEL_PLATFORM[clean]
    if clean.lower().startswith("gemini"):
        return "google"
    return "azure"


async def _post_chat_completions(
    url: str,
    headers: dict[str, str],
    model: str,
    user_prompt: str,
    system_prompt: str,
    multimodal_paths: list[str] | None = None,
    temperature: float | None = None,
    error_label: str = "模型端點",
) -> str:
    """共用的 OpenAI-compatible /chat/completions 請求與多模態重試器"""
    image_blocks: list[dict[str, Any]] = []
    for p in multimodal_paths or []:
        if not os.path.exists(p) or os.path.getsize(p) > 10 * 1024 * 1024:
            continue
        mime, _ = mimetypes.guess_type(p)
        if mime and mime.startswith("image/"):
            with open(p, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            image_blocks.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})

    def _build_payload(messages: list[dict[str, Any]], json_mode: bool = False) -> dict[str, Any]:
        payload: dict[str, Any] = {"model": model.strip(), "messages": messages}
        if temperature is not None:
            payload["temperature"] = temperature
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        return payload

    attempts: list[dict[str, Any]] = []
    if image_blocks:
        attempts.append(_build_payload([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": [*image_blocks, {"type": "text", "text": user_prompt}]},
        ]))
    attempts.append(_build_payload([
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ], json_mode=True))
    attempts.append(_build_payload([
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]))

    last_err = ""
    async with httpx.AsyncClient(timeout=360.0) as client:
        for payload in attempts:
            try:
                resp = await client.post(url, headers=headers, json=payload)
                if resp.status_code >= 400:
                    last_err = f"HTTP {resp.status_code}: {resp.text[:280]}"
                    continue
                msg = ((resp.json().get("choices") or [{}])[0].get("message") or {}).get("content", "")
                if isinstance(msg, str) and msg.strip():
                    return msg
            except Exception as exc:
                last_err = str(exc)
    raise RuntimeError(f"{error_label} 呼叫失敗: {last_err}")


async def _call_antigravity_cli_or_fallback(
    ai_cfg: dict[str, Any],
    usr_p: str,
    sys_p: str,
    multimodal_paths: list[str] | None = None,
) -> str:
    """Antigravity 模式下優先呼叫本機 CLI；若 CLI 失敗則自動備援至已設定的 API / 本機端點"""
    raw = await _run_fast_cli(f"{sys_p}\n\n{usr_p}")
    if raw:
        return raw

    if (ai_cfg.get("innoluxApiKey") or "").strip():
        try:
            return await _call_innolux_llm(
                api_key=ai_cfg["innoluxApiKey"],
                model=ai_cfg.get("innoluxModel", "gemini-3-flash-preview"),
                user_prompt=usr_p,
                system_prompt=sys_p,
                multimodal_paths=multimodal_paths,
            )
        except Exception as exc:
            logger.warning("CLI 失敗後自動備援 INNOLUX API 失敗: %s", exc)

    if (ai_cfg.get("openaiApiKey") or "").strip():
        try:
            return await _call_openai_compatible(
                base_url=ai_cfg.get("openaiBaseUrl", "https://api.openai.com/v1"),
                api_key=ai_cfg["openaiApiKey"],
                model=ai_cfg.get("openaiModel", "gpt-4o-mini"),
                user_prompt=usr_p,
                system_prompt=sys_p,
                multimodal_paths=multimodal_paths,
            )
        except Exception as exc:
            logger.warning("CLI 失敗後自動備援 OpenAI 相容端點失敗: %s", exc)

    if (ai_cfg.get("localBaseUrl") or "").strip() and (ai_cfg.get("localModel") or "").strip():
        try:
            return await _call_openai_compatible(
                base_url=ai_cfg["localBaseUrl"],
                api_key=ai_cfg.get("localApiKey", "ollama"),
                model=ai_cfg["localModel"],
                user_prompt=usr_p,
                system_prompt=sys_p,
                multimodal_paths=multimodal_paths,
            )
        except Exception as exc:
            logger.warning("CLI 失敗後自動備援本機模型端點失敗: %s", exc)

    return ""


async def _run_fast_cli(prompt_text: str) -> str:
    """呼叫本機 gemini / claude CLI（短 prompt 直接帶 -p，超長 prompt 透過 stdin 傳遞避開 Windows 命令列上限）"""
    def _invoke() -> str:
        use_stdin = len(prompt_text) >= 12000
        p_arg = "請依標準輸入（stdin）提供的任務指示輸出純 JSON 物件" if use_stdin else prompt_text
        stdin_data = prompt_text if use_stdin else None
        for cmd_bin in (
            ["gemini.cmd" if os.name == "nt" else "gemini", "-p", p_arg],
            ["claude.cmd" if os.name == "nt" else "claude", "-p", p_arg],
        ):
            try:
                proc = subprocess.run(
                    cmd_bin,
                    input=stdin_data,
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    timeout=45,
                )
                out = (proc.stdout or "").strip()
                if proc.returncode == 0 and "{" in out:
                    return out
                if proc.returncode != 0:
                    logger.warning("CLI %s 結束碼 %s: %s", cmd_bin[0], proc.returncode, (proc.stderr or "")[:200])
            except Exception as exc:
                logger.warning("呼叫本機 CLI %s 失敗: %s", cmd_bin[0], exc)
                continue
        return ""

    return await asyncio.to_thread(_invoke)


async def _call_innolux_llm(
    api_key: str,
    model: str,
    user_prompt: str,
    system_prompt: str = SCRIPT_SYSTEM_INSTRUCTION,
    multimodal_paths: list[str] | None = None,
) -> str:
    key = (api_key or "").strip()
    if not key:
        raise ValueError("尚未填寫 INNOLUX API Key")
    clean_model = (model or "gemini-3-flash-preview").strip() or "gemini-3-flash-preview"
    platform = _resolve_innolux_platform(clean_model)

    if platform == "google":
        parts: list[dict[str, Any]] = []
        for p in multimodal_paths or []:
            if not os.path.exists(p) or os.path.getsize(p) > 15 * 1024 * 1024:
                continue
            mime, _ = mimetypes.guess_type(p)
            if mime and (mime.startswith("image/") or mime == "application/pdf"):
                with open(p, "rb") as f:
                    b64 = base64.b64encode(f.read()).decode("ascii")
                parts.append({"inlineData": {"mimeType": mime, "data": b64}})

        parts.append({"text": user_prompt})
        url = f"{INNOLUX_PROXY_BASE}/google/v1beta/models/{clean_model}:generateContent"
        headers = {
            "Content-Type": "application/json",
            "X-API-KEY": key,
        }
        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"temperature": 0.45, "responseMimeType": "application/json"},
        }

        async with httpx.AsyncClient(timeout=240.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            if resp.status_code >= 400:
                raise RuntimeError(
                    f"INNOLUX API (Google / {clean_model}) 錯誤 ({resp.status_code}): {resp.text[:300]}"
                )
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                raise RuntimeError("INNOLUX API (Google) 未回傳候選內容")
            c_parts = (candidates[0].get("content") or {}).get("parts") or []
            return "\n".join(p.get("text", "") for p in c_parts if "text" in p)

    # Azure 平台模型走 /azure/platform/chat/completions（OpenAI 相容格式）
    url = f"{INNOLUX_PROXY_BASE}/azure/platform/chat/completions"
    headers = {
        "Content-Type": "application/json",
        "X-API-KEY": key,
        "Authorization": f"Bearer {key}",
    }
    return await _post_chat_completions(
        url=url,
        headers=headers,
        model=clean_model,
        user_prompt=user_prompt,
        system_prompt=system_prompt,
        multimodal_paths=multimodal_paths,
        temperature=None,
        error_label=f"INNOLUX API (Azure / {clean_model})",
    )


async def _call_openai_compatible(
    base_url: str,
    api_key: str,
    model: str,
    user_prompt: str,
    system_prompt: str = SCRIPT_SYSTEM_INSTRUCTION,
    multimodal_paths: list[str] | None = None,
) -> str:
    base = base_url.rstrip("/")
    if not base:
        raise ValueError("尚未填寫 API Base URL")
    if not model.strip():
        raise ValueError("尚未指定模型名稱 (Model)")

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    return await _post_chat_completions(
        url=f"{base}/chat/completions",
        headers=headers,
        model=model,
        user_prompt=user_prompt,
        system_prompt=system_prompt,
        multimodal_paths=multimodal_paths,
        temperature=0.45,
        error_label=f"模型端點 ({base})",
    )


PASS1_PLANNER_INSTRUCTION = f"""你是台灣頂尖的 2D 動態圖解科技解說影片導演與編劇（兩階段生成 — Pass 1：分鏡節奏與視覺選角規劃）。
請輸出純 JSON 物件（不要加 Markdown ```json 外框或任何解釋文字）。

【語言、節奏與選角鐵律】
1. 全程一律使用「繁體中文（台灣用語）」。
2. **第 1 幕（開場定義＋價值破題鐵律）**：
   - 第 1 幕的口播與畫面必須明確交代兩件事：**「本集主題／工具／系統是什麼」** 以及 **「它能做到什麼核心功能、解決什麼痛點」**，讓觀眾一開場就掌握全片價值，切忌空泛暖場或直接跳進細部規格。
   - **禁止無腦每次都選 `hero-orbit`**，依主題類型強制分流開場：
     - 工具 / CLI / 斜線指令 / AI 技能 ➔ `command-palette-hook` 或 `kinetic-text`
     - 除錯 / 踩坑 / 資安防護 / 反常識迷思 ➔ `terminal-error-hook` 或 `glitch-alert-text`
     - 效能優化 / 數據對比 / 降本增效 ➔ `kinetic-metric-hook`
     - 核心概念定義 / 強烈單一主張 ➔ `big-word-impact` 或 `kinetic-word-stack`
     - 多章節完整系統或產品導覽 ➔ `bento-teaser-hook` 或 `split-headline`（僅在完全無法歸類時才考慮 `hero-orbit`）
3. **最後一幕（精華總結＋感謝收看鐵律）**：
   - **絕對禁止講完最後一個技術細節就突然切斷結束！**
   - 最後一幕必須是完整的結尾收斂幕：口播先用 1～2 句濃縮本集關鍵重點或行動建議，**並明確加上自然收尾致謝詞（例如：「以上就是今天的完整解析，感謝收看，我們下次見！」）**。
   - 最後一幕視覺依風格輪替選用 `typewriter-highlight`（金句螢光筆收尾）、`floating-word-cloud`（核心關鍵字總結）、`tldr-banner`（一句話濃縮）、`quote-callout` 或 `key-takeaways`，避免每集結尾都長一樣，且 `sfx` 必須設為 `"chime"`。
4. **刻意製造快慢節奏落差**：混合「短衝擊分鏡（10～18 字，約 3～4 秒）」與「深度圖解分鏡（38～52 字，約 9～12 秒）」，打破均勻節拍器感。
5. **單行字幕與禁用分號鐵律**：`subtitleLines` 必須是 `narration` 的逐字原文切分（不可刪減改寫），**每條請落在自然單行長度（約 18～28 個中文字，中英混排不超過 29 個全形寬度）**，既不折行到第二行，也不切出少於 10 字的零碎短行；且 **`narration` 與 `subtitleLines` 嚴禁出現分號（`；` 或 `;`）**，請改用逗號（`，`）或句號（`。`）斷句。並在 `highlights` 挑選 2～3 個關鍵詞。
6. **強制文字呼吸點與禁止連續同質排版**：
   - 不得連續兩幕使用同類型的對稱多格卡片（例如 `feature-grid` 接 `three-tier-cards`）。
   - **強制節奏鐵律**：每連續 3 幕圖表／架構／看板之後，**第 4 幕必須穿插 1 幕「✍️ 文字動態（`kinetic-text`、`big-word-impact`、`typewriter-highlight`、`glitch-alert-text`、`floating-word-cloud`）」或大字留白呼吸點（`tldr-banner`、`quote-callout`、`chapter-spotlight`）**；超過 8 幕的影片全集至少必須包含 **2～3 幕純文字動態積木**，徹底打破「整集都在看圖表簡報」的疲勞感。
7. **單集嚴格不重複**：{STANDARD_VISUAL_COUNT} 幕以內每一幕必須選擇不同的 `visualType`。`custom-svg` 僅在無合適標準積木或使用者明確要求原創插畫時才選用。
8. **原圖直接動畫解說（教學／功能示範智慧分流）**：若來源素材中包含「可直接置入影片的圖片素材路徑（`media/...`）」，請依圖片內容智慧分流選用：
   - 操作按鈕／功能點擊教學示範 ➔ `image-cursor-walkthrough`（設定 `x/y` 百分比游標點擊座標）
   - 介面多區域總覽導覽 ➔ `image-callout-pins`（設定 `①②③` 百分比標註點座標）
   - 多張連續操作截圖 ➔ `image-sequence-steps`（將 2～5 張連拍截圖合併成步驟輪播）
   - 單圖局部放大聚焦 ➔ `image-spotlight`（設定 `x/y/width/height` 百分比縮放區域）
   - 截圖搭配條列重點 ➔ `image-split`
   並將 `imagePath` 精準填入對應的 `media/...` 路徑。
9. 可為每幕選擇合適的 `transition`（`fade`、`zoom-in`、`slide-left`、`slide-up`、`blur-dissolve`、`wipe-right`、`iris-reveal`、`clock-wipe`、`flip-3d`，相鄰兩幕不可相同）與章節 `bgPattern`（`grid`、`dots`、`diagonal`、`plain`）。

【Pass 1 輸出 JSON 結構】
{{
  "episodeId": "字串",
  "title": "繁體中文影片標題",
  "beats": [
    {{
      "id": "beat-01",
      "chapter": {{ "badgeText": "1", "title": "章節短標（僅章節轉折幕需要）", "bgPattern": "grid" }},
      "narration": "口播旁白全文...",
      "subtitleLines": ["第一行", "第二行"],
      "highlights": ["關鍵詞1", "關鍵詞2"],
      "sfx": "whoosh",
      "transition": "zoom-in",
      "visualType": "從下方索引表挑選的 type",
      "visualBrief": "一句話描述這幕畫面要呈現的具體資訊重點與數據"
    }}
  ]
}}

{VISUAL_INDEX_TABLE}
"""


def build_pass2_system_prompt(selected_types: list[str]) -> str:
    subset_catalog = build_subset_schema_catalog(selected_types, VISUAL_SPECS_CATALOG)
    svg_extra = f"\n\n{_CUSTOM_SVG_THEME_RULE}" if "custom-svg" in selected_types else ""
    return (
        "你是台灣頂尖的 2D 動態圖解資料結構工程師（兩階段生成 — Pass 2：精準填寫 visual JSON 欄位）。\n"
        "請根據 Pass 1 規劃好的劇本分鏡，為每一幕填入嚴格符合下方指定 `type` 規格的完整 `visual` 物件。\n"
        "請輸出純 JSON 物件（不要加 Markdown 外框），保留 Pass 1 的 `title`、`narration`、`subtitleLines`、`highlights`、`chapter`、`visualBrief`、`sfx`、`transition`，\n"
        "並將每幕的 `visualType` + `visualBrief` 展開為完整的 `visual` 物件。\n"
        "注意：`icon` 僅能使用 `star`, `wrench`, `shield`, `terminal`, `folder`, `cpu`, `zap`, `globe`, `smartphone`, `laptop`, `alert`, `check`, `x`, `bot`, `layers`, `lock`, `unlock`, `code`, `git`, `thumbs-up`, `help`, `file`, `image`, `wand`, `type`。"
        f"{svg_extra}\n\n"
        f"{subset_catalog}"
    )


async def _call_provider(
    ai_cfg: dict[str, Any],
    user_prompt: str,
    system_prompt: str,
    multimodal_paths: list[str] | None = None,
) -> str:
    provider = ai_cfg.get("provider", "local")
    if provider in ("innolux", "gemini"):
        return await _call_innolux_llm(
            api_key=ai_cfg.get("innoluxApiKey", ""),
            model=ai_cfg.get("innoluxModel", "gemini-3-flash-preview"),
            user_prompt=user_prompt,
            system_prompt=system_prompt,
            multimodal_paths=multimodal_paths,
        )
    if provider == "openai_compat":
        return await _call_openai_compatible(
            base_url=ai_cfg.get("openaiBaseUrl", "https://api.openai.com/v1"),
            api_key=ai_cfg.get("openaiApiKey", ""),
            model=ai_cfg.get("openaiModel", "gpt-4o-mini"),
            user_prompt=user_prompt,
            system_prompt=system_prompt,
            multimodal_paths=multimodal_paths,
        )
    return await _call_openai_compatible(
        base_url=ai_cfg.get("localBaseUrl", "http://127.0.0.1:11434/v1"),
        api_key=ai_cfg.get("localApiKey", "ollama"),
        model=ai_cfg.get("localModel", "qwen2.5:14b"),
        user_prompt=user_prompt,
        system_prompt=system_prompt,
        multimodal_paths=multimodal_paths,
    )


async def generate_script_direct(
    ai_cfg: dict[str, Any],
    episode_id: str,
    voice: str,
    rate: str,
    brief_markdown: str,
    multimodal_paths: list[str] | None = None,
) -> dict[str, Any]:
    """
    真兩階段（Two-Pass）劇本生成管線：
    - Pass 1：僅載入 8 大分類索引表，專注規劃旁白節奏、開場分流與每幕 visualType
    - Pass 2：僅動態注入被選中的那 10～20 個積木完整 schema，精準填寫每幕 visual 欄位
    - 降級保護：若 Pass 2 呼叫失敗、超時或解析錯誤，自動以 Pass 1 規劃＋sanitize/convert 無縫補齊不中斷
    """
    pass1_user_prompt = (
        f"請根據以下製片需求書與來源素材，完成 `{episode_id}` 的 Pass 1 分鏡與選角規劃 JSON"
        "（務必確保：① 第 1 幕清楚說明主題是什麼、能做到什麼；② 最後一幕做精華總結並加上感謝收看道別、`sfx` 設為 `chime`；③ 開場依主題分流、禁止連續同質排版、每幕 visualType 不可重複）：\n\n"
        f"{brief_markdown}"
    )

    raw_pass1 = await _call_provider(
        ai_cfg=ai_cfg,
        user_prompt=pass1_user_prompt,
        system_prompt=PASS1_PLANNER_INSTRUCTION,
        multimodal_paths=multimodal_paths,
    )
    plan_obj = _parse_json_object_loose(raw_pass1)
    plan_beats = plan_obj.get("beats") if isinstance(plan_obj.get("beats"), list) else []

    selected_types: list[str] = []
    for b in plan_beats:
        if not isinstance(b, dict):
            continue
        vt = str(b.get("visualType") or (b.get("visual") or {}).get("type") or "").strip()
        if vt in ALLOWED_VISUAL_TYPES and vt not in selected_types:
            selected_types.append(vt)

    # 若 Pass 1 已回傳完整 visual 且沒有未展開的 visualType，或找不到合法選角，直接走校驗
    if selected_types:
        try:
            pass2_sys = build_pass2_system_prompt(selected_types)
            pass2_user = (
                f"以下是 Pass 1 規劃好的 `{episode_id}` 分鏡與選角草案：\n"
                f"```json\n{json.dumps(plan_obj, ensure_ascii=False, indent=2)}\n```\n\n"
                f"原始參考摘要（供精準填寫數據與細節）：\n{brief_markdown[:4000]}\n\n"
                "請將上述每幕的 `visualType` 與 `visualBrief` 展開為完整的 `visual` 物件，直接輸出完整單集 JSON："
            )
            raw_pass2 = await _call_provider(
                ai_cfg=ai_cfg,
                user_prompt=pass2_user,
                system_prompt=pass2_sys,
                multimodal_paths=None,
            )
            return extract_and_sanitize_script(raw_pass2, episode_id, voice, rate)
        except Exception as exc:
            # Pass 2 失敗時自動降級：沿用 Pass 1 規劃並透過 extract_and_sanitize_script 無損補齊
            logger.warning("Pass 2 劇本展開失敗 (%s)，降級沿用 Pass 1 規劃 (%s)", episode_id, exc)

    return extract_and_sanitize_script(raw_pass1, episode_id, voice, rate)


async def revise_script_direct(
    ai_cfg: dict[str, Any],
    current_script: dict[str, Any],
    instruction: str,
    attachment_markdown: str = "",
    multimodal_paths: list[str] | None = None,
) -> dict[str, Any]:
    episode_id = current_script["episodeId"]
    voice = current_script.get("voice", "zh-TW-HsiaoChenNeural")
    rate = current_script.get("rate", "+10%")

    # 動態抽取目前劇本用到的積木＋語意鄰居＋5 個新開場＋留白呼吸積木，避免塞入 81 個完整 schema
    focus_types: list[str] = [
        "command-palette-hook",
        "terminal-error-hook",
        "kinetic-metric-hook",
        "kinetic-word-stack",
        "bento-teaser-hook",
        "tldr-banner",
    ]
    for b in current_script.get("beats") or []:
        if isinstance(b, dict):
            vt = str((b.get("visual") or {}).get("type") or "")
            if vt in ALLOWED_VISUAL_TYPES:
                focus_types.append(vt)
                for sib in SEMANTIC_SIBLINGS.get(vt, [])[:2]:
                    focus_types.append(sib)
    if "svg" in instruction.lower() or "手繪" in instruction or "原創" in instruction:
        focus_types.append("custom-svg")
    has_media_images = bool(multimodal_paths) or ("media/" in attachment_markdown)
    if has_media_images:
        focus_types.extend([
            "image-cursor-walkthrough",
            "image-callout-pins",
            "image-sequence-steps",
            "image-spotlight",
            "image-split",
        ])

    media_hint = (
        "\n⚠️ 本次附帶原圖素材，請優先為新圖片新增或更新分鏡，依需求選用 `image-cursor-walkthrough`（游標點擊示範）、`image-callout-pins`（①②③ 區域標註）、`image-sequence-steps`（多圖步驟輪播）、`image-spotlight`（局部縮放聚光燈）或 `image-split`（原圖與重點圖文並列），`imagePath` 請務必填入下方提供的 `media/...` 路徑。"
        if has_media_images
        else ""
    )

    svg_hint = (
        f"\n⚠️ {_CUSTOM_SVG_THEME_RULE}"
        if "custom-svg" in focus_types
        else ""
    )
    subset_sys = (
        "你是台灣頂尖的 2D 動態圖解科技解說影片導演與編劇。\n"
        "請依據使用者的修改指令調整劇本，輸出純 JSON 物件（全程繁體中文台灣用語，保留未被要求改動的分鏡，同一集內 visual.type 不可重複；每條 subtitleLines 控制在自然單行 18～28 字內，不折行也不切出過碎短句，且 narration／subtitleLines 嚴禁使用分號 ； 或 ;）。"
        f"{media_hint}{svg_hint}\n\n"
        f"{build_subset_schema_catalog(focus_types, VISUAL_SPECS_CATALOG)}"
    )
    attachment_block = (
        f"\n\n【本次附加的新參考檔案內容（請結合以下內容與圖片新增或修改對應畫面）】：\n{attachment_markdown.strip()[:12000]}"
        if attachment_markdown.strip()
        else ""
    )
    user_prompt = (
        f"以下是單集 `{episode_id}` 目前的完整劇本 JSON：\n"
        f"```json\n{json.dumps(current_script, ensure_ascii=False, indent=2)}\n```\n\n"
        f"【使用者的修改指令】：\n{instruction.strip()}{attachment_block}\n\n"
        "請依據修改指令調整劇本，直接輸出修改後的「完整單集 JSON 物件」。"
    )
    raw = await _call_provider(
        ai_cfg=ai_cfg,
        user_prompt=user_prompt,
        system_prompt=subset_sys,
        multimodal_paths=multimodal_paths,
    )
    return extract_and_sanitize_script(raw, episode_id, voice, rate)


async def generate_single_beat_draft(
    ai_cfg: dict[str, Any],
    episode_title: str,
    prompt_text: str,
    prev_narration: str = "",
    next_narration: str = "",
    used_types: list[str] | None = None,
    available_media: list[str] | None = None,
    multimodal_paths: list[str] | None = None,
    target_visual_type: str | None = None,
) -> dict[str, Any]:
    """根據使用者輸入的一句話或圖片，結合前後幕脈絡生成單一分鏡草稿（含 narration、subtitleLines、highlights、sfx、visual）"""
    normalized_target = (target_visual_type or "").strip()
    if normalized_target and normalized_target not in ALLOWED_VISUAL_TYPES:
        raise ValueError(f"不支援的視覺積木類型: {normalized_target}")

    if normalized_target:
        # 使用者明確指定積木時，只注入該積木的精準 Schema 強制鎖定輸出類型
        focus_types = [normalized_target]
    else:
        # 依媒體需求、關鍵字與分類均衡挑選候選積木（涵蓋全部 101 種標準積木）
        focus_types = select_candidate_types_for_single_beat(
            used_types=used_types,
            has_media=bool(available_media or multimodal_paths),
            prompt_text=prompt_text,
            limit=28,
        )

    media_block = ""
    if available_media:
        if normalized_target == "image-sequence-steps":
            media_hint = "請將以下多張圖片依序或依步驟邏輯填入 `steps[*].imagePath` 中"
        elif normalized_target and normalized_target in MEDIA_VISUAL_TYPES:
            media_hint = f"請從以下圖片路徑中挑選最適合 `{normalized_target}` 的一張填入 `imagePath`"
        elif normalized_target:
            media_hint = f"以下為使用者附上的視覺參考圖片（請結合圖片內容撰寫 `{normalized_target}` 的台詞與畫面文字）"
        elif len(available_media) > 1:
            media_hint = (
                "使用者一次附上了多張圖片，請優先考慮選用多圖積木 `image-sequence-steps` 將圖片串成連續步驟，"
                "或依圖意選用 `image-cursor-walkthrough`、`image-callout-pins`、`image-spotlight`、`image-split` 等最適合的單一積木並填入對應 `imagePath`"
            )
        else:
            media_hint = "請優先選用 `image-cursor-walkthrough`、`image-callout-pins`、`image-sequence-steps`、`image-spotlight` 或 `image-split` 並將 `imagePath` 設為以下路徑"

        media_block = (
            f"\n【可用的影片內嵌圖片路徑（{media_hint}）】：\n"
            + "\n".join(f"- `{m}`" for m in available_media)
        )

    visual_rule = (
        f"4. `visual.type` **必須嚴格為 `{normalized_target}`**，並填滿下方該積木所需的所有欄位。"
        if normalized_target
        else "4. `visual` 必須從下方規格挑一種最適合的 `type` 並填滿所需欄位。"
    )

    rich_visual_types = {
        "custom-svg",
        "image-sequence-steps",
        "image-callout-pins",
        "image-cursor-walkthrough",
        "image-spotlight",
        "image-split",
        "architecture-layers",
        "sequence-diagram",
        "topology-flow",
        "swimlane-board",
        "mind-map",
    }
    has_rich_visual = bool(available_media or multimodal_paths) or (
        normalized_target in rich_visual_types
    )
    narration_rule = (
        "1. 全程使用繁體中文（台灣用語）。因本幕包含圖片或複雜圖解架構，請撰寫約 55～110 字（切分為 2～4 句）的完整口播旁白，"
        "依架構分區或圖層順序逐步講解重點，切勿只寫十幾個字的過短一句話（否則畫面動畫還沒演完就會換頁）。"
        if has_rich_visual
        else "1. 全程使用繁體中文（台灣用語），`narration` 長度約 25～55 字，語氣自然銜接前後幕。"
    )
    svg_layer_rule = (
        f"\n5. 若使用 `custom-svg`，請將元件有條理地整併為 4～6 個語意清楚的 `svgLayers`（例如：分區底框、階段一、階段一→二箭頭＋階段二、階段二→三箭頭＋階段三），"
        f"確保原圖所有區塊與文字皆完整包含於 `svgLayers` 內，並與旁白句數節奏呼應。{_CUSTOM_SVG_THEME_RULE}"
        if (normalized_target == "custom-svg" or not normalized_target)
        else ""
    )

    sys_p = (
        "你是台灣頂尖的 2D 動態圖解科技解說影片導演與編劇。\n"
        "請根據使用者想補充的內容（與附加圖片），產出一幕可直接插入影片的單一分鏡 JSON（純 JSON 物件，不要加 Markdown 外框）。\n"
        "規範：\n"
        f"{narration_rule}\n"
        "2. `subtitleLines` 為 `narration` 的逐字切分（每行約 16～26 字），`narration` 與 `subtitleLines` 嚴禁使用分號（`；` 或 `;`）。\n"
        "3. `highlights` 挑選 2～3 個關鍵詞；`sfx` 從 `whoosh`, `pop`, `click`, `chime` 挑一。\n"
        f"{visual_rule}"
        f"{svg_layer_rule}\n"
        "輸出格式：\n"
        '{ "narration": "...", "subtitleLines": ["..."], "highlights": ["..."], "sfx": "pop", "visual": { "type": "...", ... } }\n\n'
        f"{build_subset_schema_catalog(focus_types, VISUAL_SPECS_CATALOG)}"
    )

    target_hint_line = (
        f"\n【指定視覺積木】：`{normalized_target}`（請務必使用此積木）"
        if normalized_target
        else ""
    )

    usr_p = (
        f"影片主題：{episode_title}\n"
        f"上一幕旁白：{prev_narration.strip() or '（此為片頭第一幕）'}\n"
        f"下一幕旁白：{next_narration.strip() or '（此為片尾最後一幕）'}"
        f"{target_hint_line}\n"
        f"【使用者想在這兩幕之間插入的內容／需求】：\n{prompt_text.strip() or '請根據附加圖片生成一幕圖解說明'}"
        f"{media_block}\n\n"
        "請輸出這新的一幕完整 JSON 物件："
    )

    provider = ai_cfg.get("provider", "antigravity")
    raw = ""
    if provider in ("innolux", "gemini", "openai_compat", "local"):
        raw = await _call_provider(
            ai_cfg=ai_cfg,
            user_prompt=usr_p,
            system_prompt=sys_p,
            multimodal_paths=multimodal_paths,
        )
    else:
        # Antigravity 模式下以本機 CLI 同步生成，失敗時自動備援已設定之引擎
        raw = await _call_antigravity_cli_or_fallback(
            ai_cfg=ai_cfg,
            usr_p=usr_p,
            sys_p=sys_p,
            multimodal_paths=multimodal_paths,
        )

    from scripts.build_audio import resolve_subtitle_lines, sanitize_no_semicolon

    parsed = _parse_json_object_loose(raw) if raw else {}
    narration = sanitize_no_semicolon(
        str(parsed.get("narration") or prompt_text.strip() or "補充說明此處重點細節。")
    ).strip()
    sub_raw = parsed.get("subtitleLines")
    sub_lines = resolve_subtitle_lines(
        narration,
        [str(x) for x in sub_raw] if isinstance(sub_raw, list) else None,
    ) or [narration]
    hl_raw = parsed.get("highlights")
    highlights = (
        [str(x).strip() for x in hl_raw if str(x).strip()][:4]
        if isinstance(hl_raw, list)
        else []
    )
    sfx = str(parsed.get("sfx") or "pop").strip()
    if sfx not in ("whoosh", "pop", "click", "chime", "none"):
        sfx = "pop"

    raw_vis = parsed.get("visual") if isinstance(parsed.get("visual"), dict) else {}
    if normalized_target:
        # 若使用者有明確指定積木，確保輸出型別一定符合指定
        if raw_vis.get("type") != normalized_target:
            raw_vis = {**raw_vis, "type": normalized_target}
    elif available_media and not raw_vis.get("type"):
        if len(available_media) > 1:
            raw_vis = {
                "type": "image-sequence-steps",
                "heading": prompt_text.strip()[:18] or "連續圖解步驟",
                "steps": [
                    {"stepTitle": f"步驟 {idx}", "caption": narration[:28], "imagePath": m}
                    for idx, m in enumerate(available_media, start=1)
                ],
            }
        else:
            raw_vis = {
                "type": "image-spotlight",
                "heading": prompt_text.strip()[:18] or "圖片重點解析",
                "imagePath": available_media[0],
                "focuses": [{"label": "重點區域", "desc": narration[:28], "x": 20, "y": 20, "width": 40, "height": 40}],
            }
    visual = _sanitize_visual(raw_vis, narration)
    if available_media and visual.get("type") in MEDIA_VISUAL_TYPES:
        if visual.get("type") == "image-sequence-steps":
            steps = visual.get("steps")
            if isinstance(steps, list):
                for idx, st in enumerate(steps):
                    if isinstance(st, dict) and st.get("imagePath") not in available_media:
                        st["imagePath"] = available_media[idx % len(available_media)]
        elif visual.get("type") != "video-clip" and visual.get("imagePath") not in available_media:
            visual["imagePath"] = available_media[0]

    out_beat: dict[str, Any] = {
        "narration": narration,
        "subtitleLines": sub_lines,
        "highlights": highlights,
        "sfx": sfx,
        "visual": visual,
    }
    if visual.get("type") == "custom-svg":
        out_beat["holdSec"] = 1.2
    return out_beat


_LOCAL_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}


def extract_visual_image_paths(visual: dict[str, Any] | None, public_dir: str) -> list[str]:
    """遞迴掃描單幕 visual 內的本地圖片路徑（media/...），驗證存在且不越界 public_dir 後回傳最多 6 筆"""
    if not isinstance(visual, dict) or not public_dir:
        return []
    public_root = os.path.realpath(public_dir)
    found: list[str] = []
    seen: set[str] = set()

    def _walk(node: Any) -> None:
        if len(found) >= 6:
            return
        if isinstance(node, dict):
            for v in node.values():
                _walk(v)
        elif isinstance(node, list):
            for item in node:
                _walk(item)
        elif isinstance(node, str):
            raw = node.strip().replace("\\", "/")
            if not raw:
                return
            if raw.startswith("/public/"):
                raw = raw[len("/public/") :]
            elif raw.startswith("/"):
                raw = raw.lstrip("/")
            if not raw.startswith("media/"):
                return
            ext = os.path.splitext(raw)[1].lower()
            if ext not in _LOCAL_IMAGE_EXTS:
                return
            candidate = os.path.realpath(os.path.join(public_root, raw))
            try:
                if os.path.commonpath([public_root, candidate]) != public_root:
                    return
            except ValueError:
                return
            if os.path.isfile(candidate) and candidate not in seen:
                seen.add(candidate)
                found.append(candidate)

    _walk(visual)
    return found


async def _call_single_beat_llm(
    ai_cfg: dict[str, Any],
    usr_p: str,
    sys_p: str,
    multimodal_paths: list[str] | None = None,
) -> str:
    """單幕快速重寫共用的 AI 引擎呼叫（支援 Antigravity CLI 備援及各 API 端點）"""
    provider = ai_cfg.get("provider", "antigravity")
    if provider in ("innolux", "gemini", "openai_compat", "local"):
        return await _call_provider(
            ai_cfg=ai_cfg,
            user_prompt=usr_p,
            system_prompt=sys_p,
            multimodal_paths=multimodal_paths,
        )
    raw = await _call_antigravity_cli_or_fallback(
        ai_cfg=ai_cfg,
        usr_p=usr_p,
        sys_p=sys_p,
        multimodal_paths=multimodal_paths,
    )
    if not raw:
        raise RuntimeError(
            "本機 Gemini/Claude CLI 執行失敗（若使用 Google Workspace 帳號請設定 GOOGLE_CLOUD_PROJECT 環境變數），且備援引擎均無法連線，請於「AI 引擎設定」檢查端點或金鑰"
        )
    return raw


async def regenerate_single_beat_visual(
    ai_cfg: dict[str, Any],
    target_type: str,
    narration: str,
    episode_title: str = "",
    visual_brief: str = "",
) -> dict[str, Any]:
    """針對單一分鏡的口播台詞與畫面提示，請 AI 重新量身撰寫指定 target_type 的 visual JSON 物件"""
    if target_type not in ALLOWED_VISUAL_TYPES:
        raise ValueError(f"不支援的視覺積木類型: {target_type}")

    clean_brief = (visual_brief or "").strip()
    target_schema = build_subset_schema_catalog([target_type], VISUAL_SPECS_CATALOG)
    svg_theme_extra = (
        f"\n\n{_CUSTOM_SVG_THEME_RULE}"
        "請將元件有條理地分為 4～6 個語意清楚的 `svgLayers`。"
        if target_type == "custom-svg"
        else ""
    )
    brief_rule = (
        "若使用者有提供「畫面提示」，請**優先依畫面提示的構圖、視覺元素與資訊重點設計**，並確保與口播台詞一致。"
        if clean_brief
        else ""
    )
    sys_p = (
        "你是台灣繁體中文 2D 動態圖解設計師。請根據使用者提供的單幕口播台詞"
        + ("與畫面提示，" if clean_brief else "，")
        + f"產出嚴格符合 `{target_type}` 規格的單一 JSON 物件（直接輸出 `visual` 物件本身，不要包外層 markdown，全程繁體中文台灣用語）。{brief_rule}{svg_theme_extra}\n\n"
        f"{target_schema}"
    )
    brief_line = f"本幕畫面提示（優先遵循）：{clean_brief}\n" if clean_brief else ""
    usr_p = (
        f"影片主題：{episode_title}\n"
        f"本幕口播台詞：「{narration}」\n"
        f"{brief_line}"
        f"指定視覺積木 `type`：`{target_type}`\n"
        f"請直接輸出 `{{\"type\": \"{target_type}\", ...}}` 完整 JSON："
    )

    raw = await _call_single_beat_llm(ai_cfg=ai_cfg, usr_p=usr_p, sys_p=sys_p)

    parsed = _parse_json_object_loose(raw)
    if "visual" in parsed and isinstance(parsed["visual"], dict):
        parsed = parsed["visual"]
    parsed["type"] = target_type
    return _sanitize_visual(parsed, narration)


async def regenerate_single_beat_visual_brief(
    ai_cfg: dict[str, Any],
    narration: str,
    visual_type: str = "",
    episode_title: str = "",
) -> str:
    """依據單一分鏡的口播台詞與視覺積木類型，產出一句具體精簡的畫面提示（visualBrief）"""
    clean_narration = (narration or "").strip()
    if not clean_narration:
        raise ValueError("請先填寫本幕口播旁白，再產生畫面提示")

    vtype = (visual_type or "").strip()
    vtype_line = f"本幕視覺積木類型：`{vtype}`\n" if vtype else ""
    sys_p = (
        "你是台灣繁體中文 2D 動態圖解分鏡企劃師。請根據使用者提供的單幕口播台詞"
        + ("與視覺積木類型，" if vtype else "，")
        + "撰寫一句具體、可直接交給圖解設計展開的「畫面提示（visualBrief）」。\n"
        "輸出規範：\n"
        "- 全程使用繁體中文（台灣用語），只輸出畫面提示純文字本身（不要加引號、標題、前綴或 Markdown）。\n"
        "- 長度控制在 35～90 字內，精準描述這幕畫面應呈現的構圖分區、關鍵視覺元素、流程關係或核心數據。\n"
        "- 若有指定視覺積木類型，請讓構圖描述自然貼合該版型特色，不要照抄整段口播。"
    )
    usr_p = (
        (f"影片主題：{episode_title}\n" if episode_title else "")
        + vtype_line
        + f"本幕口播台詞：「{clean_narration}」\n"
        + "請直接輸出畫面提示："
    )
    raw = await _call_single_beat_llm(ai_cfg=ai_cfg, usr_p=usr_p, sys_p=sys_p)
    brief = raw.strip()
    # 部分模型（尤其強制 JSON 模式）會回傳 {"visualBrief": "..."}，需先解開 JSON 外殼
    if brief.startswith("{") or "```" in brief:
        try:
            obj = _parse_json_object_loose(brief)
            for key in ("visualBrief", "brief", "prompt", "visual_brief", "description"):
                val = obj.get(key)
                if isinstance(val, str) and val.strip():
                    brief = val.strip()
                    break
        except Exception:
            pass
    brief = brief.strip().strip("「」\"'`").strip()
    # 移除模型可能多加的「畫面提示：」前綴
    brief = re.sub(r"^(畫面提示|visualBrief)\s*[:：]\s*", "", brief, flags=re.IGNORECASE).strip()
    if not brief:
        raise RuntimeError("AI 未回傳有效的畫面提示內容")
    return brief


async def regenerate_single_beat_narration(
    ai_cfg: dict[str, Any],
    visual: dict[str, Any],
    instruction: str = "",
    current_narration: str = "",
    prev_narration: str = "",
    next_narration: str = "",
    chapter_title: str = "",
    episode_title: str = "",
    multimodal_paths: list[str] | None = None,
) -> dict[str, Any]:
    """依據單一分鏡目前的視覺畫面（JSON＋原圖）與前後幕脈絡，重新生成口播旁白、字幕斷句與高亮關鍵字"""
    vtype = str((visual or {}).get("type") or "").strip()
    rich_visual_types = {
        "custom-svg",
        "diagram-card",
        "image-annotated",
        "image-compare",
        "image-sequence-steps",
        "image-callout-pins",
        "image-cursor-walkthrough",
        "image-spotlight",
        "image-split",
        "architecture-layers",
        "sequence-diagram",
        "topology-flow",
        "swimlane-board",
        "mind-map",
    }
    has_rich_visual = bool(multimodal_paths) or (vtype in rich_visual_types)
    length_rule = (
        "若使用者未另行指定字數，因畫面包含圖片或複雜圖解架構，請撰寫約 55～110 字（切分為 2～4 句）的完整口播旁白，"
        "依畫面分區、步驟或圖層順序逐步說明重點，讓旁白能配合畫面動畫完整說完。"
        if has_rich_visual
        else "若使用者未另行指定字數，請撰寫約 25～60 字（1～2 句）精準呼應畫面文字與重點的口播旁白，語氣自然銜接前後幕。"
    )

    sys_p = (
        "你是台灣頂尖的 2D 動態圖解科技解說影片編劇。\n"
        "請仔細閱讀這幕的「畫面積木資料 JSON」（若有附加截圖／原圖請一併看圖辨識），"
        "並結合前後幕旁白與使用者的補充指令，重新撰寫這一幕的口播旁白、字幕斷句與高亮關鍵詞（輸出純 JSON 物件，不要加 Markdown 外框）。\n"
        "規範：\n"
        f"1. 全程使用繁體中文（台灣用語）。{length_rule}\n"
        "2. 若使用者在補充指令指定了長度、語氣或著重區域，請優先遵守使用者指令。\n"
        "3. `subtitleLines` 為 `narration` 的逐字切分（每行約 16～26 字，不要切出少於 8 字的零碎短句），`narration` 與 `subtitleLines` 嚴禁使用分號（`；` 或 `;`）。\n"
        "4. `highlights` 挑選 2～4 個必須實際出現於 `narration` 內的關鍵詞。\n"
        "輸出格式：\n"
        '{ "narration": "...", "subtitleLines": ["..."], "highlights": ["..."] }'
    )

    visual_json = json.dumps(visual or {}, ensure_ascii=False, indent=2)
    if len(visual_json) > 9000:
        visual_json = visual_json[:9000] + "\n...（視覺內容過長已截斷）"

    usr_p = (
        f"影片主題：{episode_title}\n"
        f"本幕章節：{chapter_title.strip() or '（無）'}\n"
        f"上一幕旁白：{prev_narration.strip() or '（此為第一幕）'}\n"
        f"下一幕旁白：{next_narration.strip() or '（此為最後一幕）'}\n"
        f"既有旁白參考（可大幅改寫）：{current_narration.strip() or '（無）'}\n"
        f"【使用者補充指令】：{instruction.strip() or '請忠實依照目前畫面內容與重點，產出流暢自然的口播旁白'}\n\n"
        f"【目前畫面積木 JSON (`{vtype}`)】：\n```json\n{visual_json}\n```\n\n"
        "請輸出 `{ \"narration\": ..., \"subtitleLines\": [...], \"highlights\": [...] }` 純 JSON："
    )

    raw = await _call_single_beat_llm(
        ai_cfg=ai_cfg,
        usr_p=usr_p,
        sys_p=sys_p,
        multimodal_paths=multimodal_paths or None,
    )

    from scripts.build_audio import resolve_subtitle_lines, sanitize_no_semicolon

    parsed = _parse_json_object_loose(raw) if raw else {}
    narration = sanitize_no_semicolon(str(parsed.get("narration") or "").strip()).strip()
    if not narration:
        raise RuntimeError("AI 未能產生有效的旁白文字，請重試或調整指令")

    sub_raw = parsed.get("subtitleLines")
    sub_lines = resolve_subtitle_lines(
        narration,
        [str(x) for x in sub_raw] if isinstance(sub_raw, list) else None,
    ) or [narration]
    hl_raw = parsed.get("highlights")
    highlights = (
        [str(x).strip() for x in hl_raw if str(x).strip() and str(x).strip() in narration][:4]
        if isinstance(hl_raw, list)
        else []
    )
    return {
        "narration": narration,
        "subtitleLines": sub_lines,
        "highlights": highlights,
    }


async def test_ai_connection(ai_cfg: dict[str, Any]) -> dict[str, Any]:
    provider = ai_cfg.get("provider", "antigravity")
    if provider in ("innolux", "gemini"):
        key = ai_cfg.get("innoluxApiKey", "").strip()
        model = ai_cfg.get("innoluxModel", "gemini-3-flash-preview").strip() or "gemini-3-flash-preview"
        if not key:
            return {"ok": False, "message": "請先輸入 INNOLUX API Key"}
        platform = _resolve_innolux_platform(model)
        if platform == "google":
            url = f"{INNOLUX_PROXY_BASE}/google/v1beta/models/{model}:generateContent"
            async with httpx.AsyncClient(timeout=20.0) as client:
                r = await client.post(
                    url,
                    headers={"Content-Type": "application/json", "X-API-KEY": key},
                    json={"contents": [{"parts": [{"text": "請回覆 OK"}]}]},
                )
                if r.status_code == 200:
                    return {"ok": True, "message": f"✅ INNOLUX API（Google · {model}）連線測試成功！"}
                return {"ok": False, "message": f"❌ INNOLUX API 回應錯誤 ({r.status_code}): {r.text[:180]}"}
        else:
            url = f"{INNOLUX_PROXY_BASE}/azure/platform/chat/completions"
            async with httpx.AsyncClient(timeout=25.0) as client:
                r = await client.post(
                    url,
                    headers={
                        "Content-Type": "application/json",
                        "X-API-KEY": key,
                        "Authorization": f"Bearer {key}",
                    },
                    json={
                        "model": model,
                        "messages": [{"role": "user", "content": "Reply OK"}],
                    },
                )
                if r.status_code == 200:
                    return {"ok": True, "message": f"✅ INNOLUX API（Azure · {model}）連線測試成功！"}
                return {"ok": False, "message": f"❌ INNOLUX API 回應錯誤 ({r.status_code}): {r.text[:180]}"}

    if provider in ("local", "openai_compat"):
        base = (
            ai_cfg.get("localBaseUrl", "")
            if provider == "local"
            else ai_cfg.get("openaiBaseUrl", "")
        ).rstrip("/")
        key = (
            ai_cfg.get("localApiKey", "")
            if provider == "local"
            else ai_cfg.get("openaiApiKey", "")
        ).strip()
        model = (
            ai_cfg.get("localModel", "")
            if provider == "local"
            else ai_cfg.get("openaiModel", "")
        ).strip()
        if not base or not model:
            return {"ok": False, "message": "請填寫完整的 Base URL 與模型名稱"}

        headers = {"Content-Type": "application/json"}
        if key:
            headers["Authorization"] = f"Bearer {key}"
        async with httpx.AsyncClient(timeout=25.0) as client:
            r = await client.post(
                f"{base}/chat/completions",
                headers=headers,
                json={
                    "model": model,
                    "max_tokens": 12,
                    "messages": [{"role": "user", "content": "Reply OK"}],
                },
            )
            if r.status_code == 200:
                return {"ok": True, "message": f"✅ 模型 `{model}` ({base}) 連線測試成功！"}
            return {"ok": False, "message": f"❌ 端點錯誤 ({r.status_code}): {r.text[:180]}"}

    return {"ok": True, "message": "目前設定為 Antigravity 本機對話模式"}


def normalize_storyboard(
    raw_obj: dict[str, Any],
    episode_id: str,
    voice: str = "zh-TW-HsiaoChenNeural",
    rate: str = "+10%",
) -> dict[str, Any]:
    """將 Pass 1 / 編輯後的分鏡大綱標準化為一致的 storyboard.json 結構"""
    raw_beats = raw_obj.get("beats") if isinstance(raw_obj.get("beats"), list) else []
    beats: list[dict[str, Any]] = []
    used_types: set[str] = set()

    for idx, b in enumerate(raw_beats):
        if not isinstance(b, dict):
            continue
        narration = str(b.get("narration") or "").strip().replace("；", "，").replace(";", "，")
        raw_subs = b.get("subtitleLines")
        if isinstance(raw_subs, list):
            subs = [str(x).strip().replace("；", "，").replace(";", "，") for x in raw_subs if str(x).strip()]
        else:
            subs = []
        if not subs and narration:
            subs = [s.strip() for s in re.split(r"(?<=[。！？，])", narration) if s.strip()][:4]
        if not narration and subs:
            narration = "".join(subs)

        vt = str(b.get("visualType") or (b.get("visual") or {}).get("type") or "").strip()
        if vt not in ALLOWED_VISUAL_TYPES:
            vt = "step-pipeline" if idx > 0 else "split-headline"
        # 若有重複且在語意鄰居表內，挑一個未登場的替換
        if vt in used_types and vt in SEMANTIC_SIBLINGS:
            for alt in SEMANTIC_SIBLINGS[vt]:
                if alt in ALLOWED_VISUAL_TYPES and alt not in used_types:
                    vt = alt
                    break
        used_types.add(vt)

        sfx = str(b.get("sfx") or "").strip()
        if sfx not in VALID_SFX:
            sfx = "chime" if idx == len(raw_beats) - 1 else ("whoosh" if idx == 0 else "pop")

        transition = str(b.get("transition") or "").strip()
        if transition not in VALID_TRANSITIONS:
            transition = "fade"

        chapter_raw = b.get("chapter")
        chapter = None
        if isinstance(chapter_raw, dict) and str(chapter_raw.get("title") or "").strip():
            bg = str(chapter_raw.get("bgPattern") or "grid").strip()
            if bg not in VALID_PATTERNS:
                bg = "grid"
            chapter = {
                "badgeText": str(chapter_raw.get("badgeText") or (len(beats) + 1)).strip(),
                "title": str(chapter_raw.get("title") or "").strip(),
                "bgPattern": bg,
            }

        raw_hi = b.get("highlights")
        highlights = [str(x).strip() for x in raw_hi if str(x).strip()][:4] if isinstance(raw_hi, list) else []

        beats.append(
            {
                "id": f"beat-{idx + 1:02d}",
                "chapter": chapter,
                "narration": narration,
                "subtitleLines": subs,
                "highlights": highlights,
                "sfx": sfx,
                "transition": transition,
                "visualType": vt,
                "visualBrief": str(b.get("visualBrief") or "").strip(),
            }
        )

    return {
        "episodeId": episode_id,
        "title": str(raw_obj.get("title") or episode_id).strip(),
        "voice": str(raw_obj.get("voice") or voice).strip(),
        "rate": str(raw_obj.get("rate") or rate).strip(),
        "fps": int(raw_obj.get("fps") or 30),
        "beats": beats,
    }


async def plan_storyboard_direct(
    ai_cfg: dict[str, Any],
    episode_id: str,
    voice: str,
    rate: str,
    brief_markdown: str,
    multimodal_paths: list[str] | None = None,
) -> dict[str, Any]:
    """僅執行 Pass 1 分鏡規劃，產出輕量 storyboard 供人員審核（不展開複雜 JSON、不合成語音）"""
    pass1_user_prompt = (
        f"請根據以下製片需求書與來源素材，完成 `{episode_id}` 的 Pass 1 分鏡與選角規劃 JSON"
        "（務必確保：① 第 1 幕清楚說明主題是什麼、能做到什麼；② 最後一幕做精華總結並加上感謝收看道別、`sfx` 設為 `chime`；③ 開場依主題分流、禁止連續同質排版、每幕 visualType 不可重複）：\n\n"
        f"{brief_markdown}"
    )
    raw_pass1 = await _call_provider(
        ai_cfg=ai_cfg,
        user_prompt=pass1_user_prompt,
        system_prompt=PASS1_PLANNER_INSTRUCTION,
        multimodal_paths=multimodal_paths,
    )
    plan_obj = _parse_json_object_loose(raw_pass1)
    return normalize_storyboard(plan_obj, episode_id, voice, rate)


async def expand_storyboard_to_script(
    ai_cfg: dict[str, Any],
    storyboard: dict[str, Any],
    episode_id: str,
    brief_markdown: str = "",
) -> dict[str, Any]:
    """將人員審核確認後之 storyboard 交由 Pass 2 展開為完整 102 種視覺積木 script.json"""
    voice = str(storyboard.get("voice") or "zh-TW-HsiaoChenNeural")
    rate = str(storyboard.get("rate") or "+10%")
    norm = normalize_storyboard(storyboard, episode_id, voice, rate)

    selected_types: list[str] = []
    for b in norm["beats"]:
        vt = str(b.get("visualType") or "").strip()
        if vt in ALLOWED_VISUAL_TYPES and vt not in selected_types:
            selected_types.append(vt)

    if selected_types:
        try:
            pass2_sys = build_pass2_system_prompt(selected_types)
            pass2_user = (
                f"以下是人員審核確認後的 `{episode_id}` 分鏡大綱（請嚴格保留人員確認的幕數、`title`、`narration`、`subtitleLines`、`chapter` 與各幕 `visualType`）：\n"
                f"```json\n{json.dumps(norm, ensure_ascii=False, indent=2)}\n```\n\n"
                + (
                    f"原始參考摘要（供精準填寫數據與細節）：\n{brief_markdown[:4000]}\n\n"
                    if brief_markdown
                    else ""
                )
                + "請將上述每幕的 `visualType` 與 `visualBrief` 展開為完整的 `visual` 物件，直接輸出完整單集 JSON："
            )
            raw_pass2 = await _call_provider(
                ai_cfg=ai_cfg,
                user_prompt=pass2_user,
                system_prompt=pass2_sys,
                multimodal_paths=None,
            )
            script_obj = extract_and_sanitize_script(raw_pass2, episode_id, voice, rate)
            # 強制從審核後的分鏡大綱回填 visualBrief，避免 LLM 展開時遺漏或改寫
            for i, sb_beat in enumerate(norm["beats"]):
                if i < len(script_obj.get("beats") or []):
                    vb = str(sb_beat.get("visualBrief") or "").strip()
                    if vb:
                        script_obj["beats"][i]["visualBrief"] = vb
            return script_obj
        except Exception as exc:
            logger.warning("從分鏡大綱展開 Pass 2 失敗 (%s)，降級由規劃補齊 (%s)", episode_id, exc)

    fallback_obj = extract_and_sanitize_script(json.dumps(norm, ensure_ascii=False), episode_id, voice, rate)
    for i, sb_beat in enumerate(norm["beats"]):
        if i < len(fallback_obj.get("beats") or []):
            vb = str(sb_beat.get("visualBrief") or "").strip()
            if vb:
                fallback_obj["beats"][i]["visualBrief"] = vb
    return fallback_obj


async def revise_storyboard_direct(
    ai_cfg: dict[str, Any],
    current_storyboard: dict[str, Any],
    feedback: str,
    episode_id: str,
    brief_markdown: str = "",
) -> dict[str, Any]:
    """依修改意見（或留空重抽）重新規劃整份分鏡大綱"""
    voice = str(current_storyboard.get("voice") or "zh-TW-HsiaoChenNeural")
    rate = str(current_storyboard.get("rate") or "+10%")
    fb = feedback.strip()
    if fb:
        user_prompt = (
            f"請依據使用者的修改意見，重新規劃 `{episode_id}` 的分鏡大綱 JSON。\n"
            f"【使用者修改意見】：{fb}\n\n"
            f"【目前分鏡大綱】：\n```json\n{json.dumps(current_storyboard, ensure_ascii=False, indent=2)}\n```\n\n"
            + (f"【原始需求參考】：\n{brief_markdown[:4000]}" if brief_markdown else "")
        )
    else:
        user_prompt = (
            f"請換一種切入角度與更好的敘事節奏，為 `{episode_id}` 重新規劃一版全新的分鏡大綱 JSON（避免與上一版結構雷同）。\n\n"
            + (f"【製片需求書】：\n{brief_markdown[:6000]}" if brief_markdown else json.dumps(current_storyboard, ensure_ascii=False))
        )

    if ai_cfg.get("provider") == "antigravity":
        raw = await _call_antigravity_cli_or_fallback(ai_cfg, user_prompt, PASS1_PLANNER_INSTRUCTION)
    else:
        raw = await _call_provider(ai_cfg, user_prompt, PASS1_PLANNER_INSTRUCTION)
    plan_obj = _parse_json_object_loose(raw)
    return normalize_storyboard(plan_obj, episode_id, voice, rate)


async def regenerate_storyboard_beat_direct(
    ai_cfg: dict[str, Any],
    current_storyboard: dict[str, Any],
    beat_index: int,
    instruction: str = "",
) -> dict[str, Any]:
    """單幕分鏡大綱 AI 重寫：僅回傳該幕更新後的 narration / subtitleLines / visualBrief / visualType / chapter"""
    beats = current_storyboard.get("beats") or []
    if beat_index < 0 or beat_index >= len(beats):
        raise ValueError(f"無效的分鏡索引：{beat_index}")

    target_beat = beats[beat_index]
    used_other = [
        str(b.get("visualType") or "")
        for i, b in enumerate(beats)
        if i != beat_index and b.get("visualType")
    ]
    sys_prompt = (
        "你是台灣頂尖的科技解說影片編導。請只重寫指定的「單一分鏡大綱」，輸出純 JSON 物件（不要 Markdown 外框）。\n"
        "格式如下：\n"
        "{\n"
        '  "chapter": { "badgeText": "1", "title": "章節短標（若非章節轉折可為 null）", "bgPattern": "grid" },\n'
        '  "narration": "繁體中文台灣用語口播台詞（嚴禁分號）",\n'
        '  "subtitleLines": ["自然單行字幕1", "自然單行字幕2"],\n'
        '  "highlights": ["關鍵詞1", "關鍵詞2"],\n'
        '  "visualType": "從下方索引表挑選的單一積木 type（勿與其他幕重複）",\n'
        '  "visualBrief": "一句話具體描述這幕畫面要怎麼呈現"\n'
        "}\n\n"
        f"{VISUAL_INDEX_TABLE}"
    )
    user_prompt = (
        f"影片標題：{current_storyboard.get('title', '')}\n"
        f"這是第 {beat_index + 1} / {len(beats)} 幕。\n"
        f"其他幕已使用的積木（請避開）：{', '.join(used_other)}\n"
        f"原本該幕內容：{json.dumps(target_beat, ensure_ascii=False)}\n"
        + (f"使用者額外指示：{instruction.strip()}\n" if instruction.strip() else "請寫出更生動、口語流暢且畫面感更強的新版本。")
    )

    if ai_cfg.get("provider") == "antigravity":
        raw = await _call_antigravity_cli_or_fallback(ai_cfg, user_prompt, sys_prompt)
    else:
        raw = await _call_provider(ai_cfg, user_prompt, sys_prompt)
    new_beat = _parse_json_object_loose(raw)

    updated_beats = [dict(b) for b in beats]
    merged = dict(target_beat)
    for k in ("chapter", "narration", "subtitleLines", "highlights", "visualType", "visualBrief"):
        if k in new_beat and new_beat[k] is not None:
            merged[k] = new_beat[k]
    updated_beats[beat_index] = merged

    updated_sb = dict(current_storyboard)
    updated_sb["beats"] = updated_beats
    return normalize_storyboard(
        updated_sb,
        str(current_storyboard.get("episodeId") or "episode"),
        str(current_storyboard.get("voice") or "zh-TW-HsiaoChenNeural"),
        str(current_storyboard.get("rate") or "+10%"),
    )
