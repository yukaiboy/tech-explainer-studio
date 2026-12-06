"""
驗證視覺積木單一真實來源（Single Source of Truth）：src/shared/visual_registry.json
檢查 Python 後端（workbench/server/visual_registry.py）、TypeScript（src/types/episode.ts）
與前端目錄（workbench/ui/visualCatalog.ts）的積木數量與型別是否完全一致。
"""

from __future__ import annotations

import json
import os
import re
import sys

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PROJECT_ROOT)


def verify_all() -> list[str]:
    from workbench.server import visual_registry

    reg_path = os.path.join(PROJECT_ROOT, "src", "shared", "visual_registry.json")
    with open(reg_path, "r", encoding="utf-8") as f:
        registry = json.load(f)

    errors: list[str] = []
    reg_types = {b["type"] for b in registry.get("blocks", [])}

    for b in registry.get("blocks", []):
        if not b.get("schemaExample"):
            errors.append(f"Registry 缺少 schemaExample: {b['type']}")
        if not b.get("summary"):
            errors.append(f"Registry 缺少 summary: {b['type']}")

    if visual_registry.ALLOWED_VISUAL_TYPES != reg_types:
        errors.append("Python visual_registry.ALLOWED_VISUAL_TYPES 與 JSON 不一致")

    ep_ts_path = os.path.join(PROJECT_ROOT, "src", "types", "episode.ts")
    with open(ep_ts_path, "r", encoding="utf-8") as f:
        ep_ts = f.read()
    ts_types = set(re.findall(r"type:\s*'([a-z0-9-]+)'", ep_ts))
    if reg_types - ts_types:
        errors.append(f"src/types/episode.ts 缺少積木: {sorted(reg_types - ts_types)}")
    if ts_types - reg_types:
        errors.append(f"src/types/episode.ts 多出未註冊積木: {sorted(ts_types - reg_types)}")

    vc_path = os.path.join(PROJECT_ROOT, "workbench", "ui", "visualCatalog.ts")
    with open(vc_path, "r", encoding="utf-8") as f:
        vc_ts = f.read()
    vc_types = set(re.findall(r"^\s*type:\s*'([a-z0-9-]+)'", vc_ts, flags=re.MULTILINE))
    if reg_types - vc_types:
        errors.append(f"visualCatalog.ts 缺少積木: {sorted(reg_types - vc_types)}")
    if vc_types - reg_types:
        errors.append(f"visualCatalog.ts 多出未註冊積木: {sorted(vc_types - reg_types)}")

    return errors


if __name__ == "__main__":
    errs = verify_all()
    if errs:
        print("一致性檢查發現問題：")
        for e in errs:
            print(" -", e)
        sys.exit(1)
    from workbench.server import visual_registry
    print(
        f"一致性檢查通過：JSON Registry / Python / TypeScript / visualCatalog 完全同步"
        f"（共 {visual_registry.TOTAL_VISUAL_COUNT} 種，標準 {visual_registry.STANDARD_VISUAL_COUNT} 種）！"
    )
