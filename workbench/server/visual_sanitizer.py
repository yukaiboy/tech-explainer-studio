"""
Schema-driven 視覺積木通用清洗與轉換引擎：
直接從 src/shared/visual_registry.json 的 102 個積木原型推導預設骨架，
以通用遞迴清洗取代近 2,000 行手寫 if/elif 分支，並對 custom-svg XSS 淨化、
圖片百分比座標夾限與圖表索引邊界保留專屬 Hook。
"""

from __future__ import annotations

import copy
import json
import re
from typing import Any

from workbench.server.visual_registry import (
    ALL_SCHEMA_EXAMPLES,
    ALLOWED_VISUAL_TYPES,
)

VALID_ICONS = {
    "star", "wrench", "shield", "terminal", "folder", "cpu", "zap", "globe",
    "smartphone", "laptop", "alert", "check", "x", "bot", "layers", "lock",
    "unlock", "code", "git", "thumbs-up", "help", "file", "image", "wand", "type",
}

ICON_ALIASES = {
    "rocket": "zap", "bolt": "zap", "lightning": "zap", "gear": "wrench",
    "settings": "wrench", "tool": "wrench", "tools": "wrench", "warning": "alert",
    "error": "x", "success": "check", "server": "layers", "database": "layers",
    "db": "layers", "stack": "layers", "cloud": "globe", "web": "globe",
    "link": "globe", "network": "globe", "user": "bot", "agent": "bot",
    "ai": "star", "sparkles": "wand", "magic": "wand", "doc": "file",
    "document": "file", "pdf": "file", "photo": "image", "text": "type",
    "security": "shield", "key": "lock", "branch": "git", "github": "git",
    "pc": "laptop", "computer": "laptop", "phone": "smartphone", "question": "help",
}

_PRIMARY_TITLE_KEYS = {"headline", "title", "heading", "quote", "statement", "text", "effectTitle"}


def fix_icon(raw: Any, fallback: str = "star") -> str:
    val = str(raw or "").strip().lower()
    if val in VALID_ICONS:
        return val
    if val in ICON_ALIASES:
        return ICON_ALIASES[val]
    return fallback if fallback in VALID_ICONS else "star"


def sanitize_svg_layer_py(raw: Any) -> str:
    """與前端 CustomSvgScene.tsx 同步之嚴格 SVG 淨化規則，阻擋 XSS 與外部圖片"""
    if not isinstance(raw, str) or not raw.strip():
        return ""
    clean = raw
    clean = re.sub(
        r"<\s*(script|foreignObject|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\s*/\s*\1\s*>",
        "",
        clean,
        flags=re.IGNORECASE,
    )
    clean = re.sub(
        r"<\s*(script|foreignObject|iframe|object|embed)\b[^>]*\/?>",
        "",
        clean,
        flags=re.IGNORECASE,
    )
    clean = re.sub(
        r"""\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""",
        "",
        clean,
        flags=re.IGNORECASE,
    )
    clean = re.sub(
        r"""(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript):[^"]*"|'\s*(?:javascript|vbscript):[^']*')""",
        "",
        clean,
        flags=re.IGNORECASE,
    )
    clean = re.sub(
        r"""<\s*image\b[^>]*href\s*=\s*["']\s*https?://[^"']*["'][^>]*\/?>""",
        "",
        clean,
        flags=re.IGNORECASE,
    )
    return clean.strip()


def _build_schema_templates() -> dict[str, dict[str, Any]]:
    templates: dict[str, dict[str, Any]] = {}
    for vtype, raw in ALL_SCHEMA_EXAMPLES.items():
        idx = raw.find("{")
        if idx < 0:
            continue
        try:
            parsed = json.loads(raw[idx:])
            if isinstance(parsed, dict):
                templates[vtype] = parsed
        except Exception:
            continue
    return templates


_SCHEMA_TEMPLATES: dict[str, dict[str, Any]] = _build_schema_templates()


def _to_number(val: Any, default: int | float) -> int | float:
    if isinstance(val, bool):
        return default
    if isinstance(val, (int, float)):
        return int(val) if isinstance(default, int) and float(val).is_integer() else float(val)
    if isinstance(val, str):
        try:
            num = float(val.strip().rstrip("%"))
            return int(num) if isinstance(default, int) and num.is_integer() else num
        except ValueError:
            return default
    return default


def _clamp(val: Any, lo: float, hi: float, default: float) -> float:
    num = float(_to_number(val, default))
    return max(lo, min(hi, num))


def _sanitize_value(
    raw_val: Any,
    tmpl_val: Any,
    key_name: str,
    narration: str,
    has_key: bool,
) -> Any:
    if key_name in ("icon", "guardIcon"):
        return fix_icon(raw_val, str(tmpl_val or "star"))

    if isinstance(tmpl_val, bool):
        return bool(raw_val) if has_key else tmpl_val

    if isinstance(tmpl_val, (int, float)):
        return _to_number(raw_val, tmpl_val) if has_key else tmpl_val

    if isinstance(tmpl_val, str):
        if has_key and raw_val is not None:
            s = str(raw_val)
            # 若使用者未填文字且為主標題欄位，僅在完全未提供時補 narration
            return s
        if key_name in _PRIMARY_TITLE_KEYS and narration.strip():
            return narration.strip()[:28]
        return tmpl_val

    if isinstance(tmpl_val, dict):
        src = raw_val if isinstance(raw_val, dict) else {}
        out: dict[str, Any] = {}
        for k, sub_tmpl in tmpl_val.items():
            out[k] = _sanitize_value(src.get(k), sub_tmpl, k, narration, k in src)
        # 保留來源中額外可選欄位（如 highlight, featured, badge）
        for k, v in src.items():
            if k not in out and v is not None:
                out[k] = fix_icon(v) if k in ("icon", "guardIcon") else v
        return out

    if isinstance(tmpl_val, list):
        raw_list = raw_val if isinstance(raw_val, list) else []
        if not tmpl_val:
            return raw_list
        elem_tmpl = tmpl_val[0]
        if isinstance(elem_tmpl, dict):
            cleaned_objs = [
                _sanitize_value(item, elem_tmpl, key_name, narration, True)
                for item in raw_list[:8]
                if isinstance(item, dict)
            ]
            return cleaned_objs if cleaned_objs else copy.deepcopy(tmpl_val)
        if isinstance(elem_tmpl, (int, float)):
            cleaned_nums = [_to_number(x, elem_tmpl) for x in raw_list[:12]]
            return cleaned_nums if cleaned_nums else copy.deepcopy(tmpl_val)
        cleaned_strs = [str(x).strip() for x in raw_list[:12] if str(x).strip()]
        return cleaned_strs if cleaned_strs else copy.deepcopy(tmpl_val)

    return raw_val if has_key else copy.deepcopy(tmpl_val)


def _apply_special_hooks(vtype: str, out: dict[str, Any], raw: dict[str, Any]) -> None:
    if vtype == "custom-svg":
        layers_raw = raw.get("svgLayers") if isinstance(raw.get("svgLayers"), list) else out.get("svgLayers", [])
        cleaned_layers = [s for s in (sanitize_svg_layer_py(x) for x in layers_raw[:16]) if s]
        out["svgLayers"] = cleaned_layers or [
            '<rect x="120" y="100" width="1360" height="560" rx="24" fill="var(--bg-card)" stroke="var(--accent-bright)" stroke-width="3"/>',
            '<text x="800" y="390" text-anchor="middle" fill="var(--text-primary)" font-size="42" font-weight="700">自訂圖解畫布</text>',
        ]
        if not out.get("viewBox"):
            out["viewBox"] = "0 0 1600 760"

    elif vtype == "image-spotlight":
        out["zoomScale"] = round(_clamp(out.get("zoomScale"), 1.05, 3.0, 1.5), 2)
        for f in out.get("focuses") or []:
            if isinstance(f, dict):
                f["x"] = round(_clamp(f.get("x"), 0, 100, 15), 2)
                f["y"] = round(_clamp(f.get("y"), 0, 100, 20), 2)
                f["width"] = round(_clamp(f.get("width"), 5, 100, 30), 2)
                f["height"] = round(_clamp(f.get("height"), 5, 100, 35), 2)

    elif vtype == "image-cursor-walkthrough":
        for st in out.get("steps") or []:
            if isinstance(st, dict):
                st["x"] = round(_clamp(st.get("x"), 0, 100, 30), 2)
                st["y"] = round(_clamp(st.get("y"), 0, 100, 45), 2)

    elif vtype == "image-callout-pins":
        for pin in out.get("pins") or []:
            if isinstance(pin, dict):
                pin["x"] = round(_clamp(pin.get("x"), 0, 100, 25), 2)
                pin["y"] = round(_clamp(pin.get("y"), 0, 100, 40), 2)

    elif vtype == "mode-toggle":
        out["switchRatio"] = round(_clamp(out.get("switchRatio"), 0.15, 0.85, 0.38), 2)

    elif vtype == "state-machine":
        max_idx = max(0, len(out.get("states") or []) - 1)
        for tr in out.get("transitions") or []:
            if isinstance(tr, dict):
                tr["fromIndex"] = int(_clamp(tr.get("fromIndex"), 0, max_idx, 0))
                tr["toIndex"] = int(_clamp(tr.get("toIndex"), 0, max_idx, min(1, max_idx)))

    elif vtype == "sequence-diagram":
        max_idx = max(0, len(out.get("actors") or []) - 1)
        for msg in out.get("messages") or []:
            if isinstance(msg, dict):
                msg["fromIndex"] = int(_clamp(msg.get("fromIndex"), 0, max_idx, 0))
                msg["toIndex"] = int(_clamp(msg.get("toIndex"), 0, max_idx, min(1, max_idx)))

    elif vtype == "dependency-chord":
        max_idx = max(0, len(out.get("modules") or []) - 1)
        for lk in out.get("links") or []:
            if isinstance(lk, dict):
                lk["fromIndex"] = int(_clamp(lk.get("fromIndex"), 0, max_idx, 0))
                lk["toIndex"] = int(_clamp(lk.get("toIndex"), 0, max_idx, min(1, max_idx)))


def sanitize_visual(raw: Any, narration: str = "") -> dict[str, Any]:
    """Schema-driven 視覺積木校驗與自動容錯補齊（支援全部 102 種積木）"""
    vis = raw if isinstance(raw, dict) else {}
    vtype = str(vis.get("type") or "").strip()
    if vtype not in ALLOWED_VISUAL_TYPES:
        vtype = "feature-grid"

    tmpl = _SCHEMA_TEMPLATES.get(vtype)
    if not tmpl:
        return {"type": vtype, "heading": narration[:28] or "重點解析"}

    out: dict[str, Any] = {"type": vtype}
    for k, tmpl_val in tmpl.items():
        if k == "type":
            continue
        out[k] = _sanitize_value(vis.get(k), tmpl_val, k, narration, k in vis)

    # 保留合法的可選擴充屬性（如 frameStyle, layout, badge, subtitle 等）
    for k, v in vis.items():
        if k not in out and k != "type" and v is not None:
            out[k] = fix_icon(v) if k in ("icon", "guardIcon") else v

    _apply_special_hooks(vtype, out, vis)
    return out


def convert_visual_dict(
    old_vis: dict[str, Any] | None,
    target_type: str,
    narration: str = "",
) -> dict[str, Any]:
    """將既有積木字典無損轉換為 target_type，保留共用標題與文字清單"""
    if target_type not in ALLOWED_VISUAL_TYPES:
        target_type = "feature-grid"
    src = old_vis if isinstance(old_vis, dict) else {}
    merged: dict[str, Any] = {"type": target_type}

    # 抽取常見共用標題
    shared_title = (
        src.get("headline")
        or src.get("heading")
        or src.get("title")
        or src.get("centerTitle")
        or src.get("quote")
        or ""
    )
    tmpl = _SCHEMA_TEMPLATES.get(target_type, {})
    if shared_title:
        for tk in ("headline", "heading", "title", "centerTitle", "quote", "statement"):
            if tk in tmpl:
                merged[tk] = shared_title
                break

    # 同名欄位直接繼承
    for k, v in src.items():
        if k != "type" and k in tmpl and v is not None:
            merged[k] = v

    return sanitize_visual(merged, narration)
