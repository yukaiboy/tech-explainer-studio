"""
視覺積木單一真實來源（Single Source of Truth）載入器：
從 src/shared/visual_registry.json 動態組裝 102 種積木的型別清單、分類索引表、
語意鄰居表（去重用）與精準 Schema 範例，消除前後端與 Prompt 規格脫節。
"""

from __future__ import annotations

import json
import os
from typing import Any

_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_REGISTRY_PATH = os.path.join(_PROJECT_ROOT, "src", "shared", "visual_registry.json")


def _load_registry_data() -> dict[str, Any]:
    with open(_REGISTRY_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


_REGISTRY_DATA: dict[str, Any] = _load_registry_data()
_BLOCKS: list[dict[str, Any]] = _REGISTRY_DATA.get("blocks", [])
_CATEGORIES: list[dict[str, Any]] = _REGISTRY_DATA.get("categories", [])

TOTAL_VISUAL_COUNT: int = len(_BLOCKS)
STANDARD_VISUAL_COUNT: int = len([b for b in _BLOCKS if not b.get("isEscape")])

ALL_VISUAL_TYPES: list[str] = [b["type"] for b in _BLOCKS if not b.get("isEscape")]
CUSTOM_ESCAPE_TYPES: set[str] = {b["type"] for b in _BLOCKS if b.get("isEscape")}
ALLOWED_VISUAL_TYPES: set[str] = {b["type"] for b in _BLOCKS}
MEDIA_VISUAL_TYPES: set[str] = {b["type"] for b in _BLOCKS if b.get("isMedia")}

SEMANTIC_SIBLINGS: dict[str, list[str]] = {
    b["type"]: list(b.get("siblings") or []) for b in _BLOCKS
}
ALL_SCHEMA_EXAMPLES: dict[str, str] = {
    b["type"]: str(b.get("schemaExample") or "") for b in _BLOCKS
}
BLOCK_BY_TYPE: dict[str, dict[str, Any]] = {b["type"]: b for b in _BLOCKS}


def build_visual_index_table() -> str:
    """動態產生供 Pass 1 選角使用的完整分類索引表（含全部 102 種積木）。"""
    by_cat: dict[str, list[dict[str, Any]]] = {}
    for b in _BLOCKS:
        cat = str(b.get("category") or "未分類")
        by_cat.setdefault(cat, []).append(b)

    lines: list[str] = [
        f"【{STANDARD_VISUAL_COUNT}+1 視覺積木 {len(_CATEGORIES)} 大分類索引表（Pass 1 選角用，共 {TOTAL_VISUAL_COUNT} 種）】"
    ]
    for cat_info in _CATEGORIES:
        idx = cat_info.get("index", "")
        name = str(cat_info.get("name") or "")
        items = by_cat.get(name, [])
        if not items:
            continue
        lines.append(f"{idx}. {name} ({len(items)}):")
        for b in items:
            lines.append(f"   - `{b['type']}`: {b.get('summary', '')}")
    return "\n".join(lines)


def build_full_schema_catalog() -> str:
    """動態產生包含全部標準積木的完整 Schema 清單（取代舊版僅 52 種的靜態清單）。"""
    lines: list[str] = [
        f"【{STANDARD_VISUAL_COUNT} 種標準 `visual` 積木規格（單集嚴格禁止重複使用同一種 type！）】"
    ]
    for idx, b in enumerate(_BLOCKS, start=1):
        schema = b.get("schemaExample", "")
        if schema:
            lines.append(f"{idx}. {schema}")
    return "\n".join(lines)


def build_subset_schema_catalog(
    selected_types: list[str],
    _legacy_base_catalog_text: str | None = None,
) -> str:
    """依選定的 type 清單，從統一 Registry 抽取精準 Schema 子集（Progressive Disclosure）。"""
    lines: list[str] = ["【本次選用積木的精準 JSON 欄位規格】"]
    seen: set[str] = set()
    idx = 1
    for t in selected_types:
        if t in seen:
            continue
        seen.add(t)
        schema = ALL_SCHEMA_EXAMPLES.get(t)
        if schema:
            lines.append(f"{idx}. {schema}")
            idx += 1
    return "\n".join(lines)


def select_candidate_types_for_single_beat(
    used_types: list[str] | None = None,
    has_media: bool = False,
    prompt_text: str = "",
    limit: int = 28,
) -> list[str]:
    """
    為單幕生成挑選均衡的候選積木（取代舊版硬切 [:20] 導致後 70 種永遠選不到的問題）。
    優先納入媒體積木（如有圖片）、關鍵字命中的積木，再依分類輪流抽樣補足 limit 個。
    """
    used_set = set(used_types or [])
    available = [b for b in _BLOCKS if not b.get("isEscape") and b["type"] not in used_set]
    selected: list[str] = []
    seen: set[str] = set()

    def _add(vtype: str) -> None:
        if vtype not in seen and vtype not in used_set and vtype in ALLOWED_VISUAL_TYPES:
            seen.add(vtype)
            selected.append(vtype)

    if has_media:
        for mt in (
            "image-spotlight",
            "image-split",
            "image-cursor-walkthrough",
            "image-callout-pins",
            "image-sequence-steps",
            "video-clip",
        ):
            _add(mt)

    # 依關鍵字簡易比對 summary 與 type，提升後段積木命中率
    kw_text = prompt_text.lower()
    if kw_text:
        for b in available:
            if len(selected) >= limit:
                break
            tokens = [t for t in b["type"].split("-") if len(t) >= 3]
            if any(tok in kw_text for tok in tokens) or any(
                w in (b.get("summary") or "") for w in kw_text.split() if len(w) >= 2
            ):
                _add(b["type"])

    # 依分類輪流抽樣（Round-Robin），確保 11 個分類（含文字動態、進階圖表等）均衡入選
    by_cat: dict[str, list[str]] = {}
    for b in available:
        by_cat.setdefault(str(b.get("category") or ""), []).append(b["type"])

    cat_queues = [q for q in by_cat.values() if q]
    while len(selected) < limit and cat_queues:
        next_queues: list[list[str]] = []
        for q in cat_queues:
            if len(selected) >= limit:
                break
            while q:
                candidate = q.pop(0)
                if candidate not in seen:
                    _add(candidate)
                    break
            if q:
                next_queues.append(q)
        cat_queues = next_queues

    return selected


VISUAL_INDEX_TABLE: str = build_visual_index_table()
VISUAL_SPECS_CATALOG_ALL: str = build_full_schema_catalog()
