"""
向後相容轉接模組：所有視覺積木規格與 Schema-driven 清洗邏輯已統一遷移至
`workbench.server.visual_registry`（讀取 `src/shared/visual_registry.json`）
與 `workbench.server.visual_sanitizer`。
"""

from __future__ import annotations

from workbench.server.visual_registry import (
    ALL_VISUAL_TYPES,
    ALLOWED_VISUAL_TYPES,
    CUSTOM_ESCAPE_TYPES,
    SEMANTIC_SIBLINGS,
    VISUAL_INDEX_TABLE,
    build_subset_schema_catalog,
)
from workbench.server.visual_sanitizer import (
    convert_visual_dict as convert_extra_visual_dict,
    sanitize_svg_layer_py,
    sanitize_visual as sanitize_extra_visual,
)

__all__ = [
    "ALL_VISUAL_TYPES",
    "ALLOWED_VISUAL_TYPES",
    "CUSTOM_ESCAPE_TYPES",
    "SEMANTIC_SIBLINGS",
    "VISUAL_INDEX_TABLE",
    "build_subset_schema_catalog",
    "convert_extra_visual_dict",
    "sanitize_extra_visual",
    "sanitize_svg_layer_py",
]
