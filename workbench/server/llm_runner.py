"""
多引擎 AI 劇本直連生成器與 27 種視覺積木校驗／去重／單幕重寫引擎：
1. 支援 4 種引擎：antigravity (CLI 單幕快寫) / local (Ollama & LM Studio) / gemini / openai_compat
2. 完整支援 27 種 2D 動態視覺積木規格校驗與自動容錯補齊
3. 內建「單集嚴格不重複去重器」(deduplicate_script_visuals)：27 幕內自動將重複積木無損轉為相近未登場積木
4. 支援單一分鏡「AI 重寫此幕畫面」(regenerate_single_beat_visual)
"""

from __future__ import annotations

import asyncio
import base64
import json
import mimetypes
import os
import re
import subprocess
from typing import Any

import httpx

from workbench.server.visual_registry_ext import (
    CUSTOM_ESCAPE_TYPES,
    EXTRA_SEMANTIC_SIBLINGS,
    EXTRA_STANDARD_TYPES,
    VISUAL_INDEX_TABLE,
    build_subset_schema_catalog,
    convert_extra_visual_dict,
    sanitize_extra_visual,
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

ALL_VISUAL_TYPES = [
    # 開場與破題 (4 + 5 = 9)
    "hero-orbit", "quote-callout", "chapter-spotlight", "split-headline",
    # 對比與決策 (7 + 4 = 11)
    "comparison-split", "before-after", "mode-toggle", "checklist-table",
    "quadrant-matrix", "pros-cons", "three-tier-cards",
    # 流程、看板與狀態 (8 + 4 = 12)
    "step-pipeline", "milestone-timeline", "topology-flow", "funnel-flow",
    "swimlane-board", "loop-flywheel", "kanban-board", "state-machine",
    # 數據與趨勢看板 (8 + 4 = 12)
    "bar-chart", "stat-counter", "donut-chart",
    "line-trend", "radar-chart", "gauge-meter", "waterfall-chart", "heatmap-grid",
    # 系統、API 與日誌 (9 + 4 = 13)
    "code-diff", "sequence-diagram", "file-tree", "system-prompt", "sandbox-diagram",
    "api-endpoint", "db-schema", "architecture-layers", "log-stream",
    # 重點、踩坑與問答 (5 + 3 = 8)
    "feature-grid", "prompt-template", "faq-cards", "warning-pitfall", "key-takeaways",
    # 結構與根因拆解 (7 + 2 = 9)
    "hex-swarm", "mind-map", "pyramid-layers",
    "fishbone-cause", "venn-diagram", "org-tree", "sankey-flow",
    # 互動裝置與推播 (4 + 2 = 6)
    "chat-bubbles", "browser-mockup", "phone-mockup", "notification-feed",
    # 新增 28 個全類別標準積木（總計達 80 個極限邊界值）
    *EXTRA_STANDARD_TYPES,
]

# 合法的總積木集合（80 標準 + custom-svg 自由繪圖逃生門 = 81）
ALLOWED_VISUAL_TYPES: set[str] = set(ALL_VISUAL_TYPES) | CUSTOM_ESCAPE_TYPES

# 語意相近替換優先順序表（當 AI 不小心重複使用同一積木時，優先挑選同語意家族中尚未使用的積木）
SEMANTIC_SIBLINGS: dict[str, list[str]] = {
    "hero-orbit": ["chapter-spotlight", "split-headline", "quote-callout", "stat-counter"],
    "quote-callout": ["chapter-spotlight", "key-takeaways", "split-headline", "hero-orbit"],
    "chapter-spotlight": ["split-headline", "hero-orbit", "quote-callout", "milestone-timeline"],
    "split-headline": ["chapter-spotlight", "hero-orbit", "feature-grid", "key-takeaways"],
    "comparison-split": ["before-after", "pros-cons", "checklist-table", "quadrant-matrix"],
    "before-after": ["pros-cons", "comparison-split", "warning-pitfall", "mode-toggle"],
    "mode-toggle": ["before-after", "comparison-split", "state-machine", "browser-mockup"],
    "checklist-table": ["pros-cons", "three-tier-cards", "comparison-split", "heatmap-grid"],
    "quadrant-matrix": ["radar-chart", "three-tier-cards", "comparison-split", "venn-diagram"],
    "pros-cons": ["comparison-split", "warning-pitfall", "before-after", "checklist-table"],
    "three-tier-cards": ["feature-grid", "pyramid-layers", "checklist-table", "kanban-board"],
    "step-pipeline": ["swimlane-board", "milestone-timeline", "state-machine", "loop-flywheel"],
    "milestone-timeline": ["step-pipeline", "loop-flywheel", "state-machine", "kanban-board"],
    "topology-flow": ["sankey-flow", "swimlane-board", "architecture-layers", "sequence-diagram"],
    "funnel-flow": ["sankey-flow", "waterfall-chart", "pyramid-layers", "step-pipeline"],
    "swimlane-board": ["sequence-diagram", "step-pipeline", "kanban-board", "topology-flow"],
    "loop-flywheel": ["hex-swarm", "mind-map", "step-pipeline", "milestone-timeline"],
    "kanban-board": ["swimlane-board", "three-tier-cards", "state-machine", "browser-mockup"],
    "state-machine": ["step-pipeline", "sequence-diagram", "swimlane-board", "mode-toggle"],
    "bar-chart": ["line-trend", "waterfall-chart", "stat-counter", "radar-chart"],
    "stat-counter": ["gauge-meter", "bar-chart", "line-trend", "donut-chart"],
    "donut-chart": ["sankey-flow", "gauge-meter", "bar-chart", "waterfall-chart"],
    "line-trend": ["bar-chart", "waterfall-chart", "gauge-meter", "stat-counter"],
    "radar-chart": ["quadrant-matrix", "bar-chart", "heatmap-grid", "checklist-table"],
    "gauge-meter": ["stat-counter", "donut-chart", "line-trend", "browser-mockup"],
    "waterfall-chart": ["bar-chart", "funnel-flow", "sankey-flow", "line-trend"],
    "heatmap-grid": ["checklist-table", "radar-chart", "bar-chart", "feature-grid"],
    "code-diff": ["api-endpoint", "log-stream", "system-prompt", "file-tree"],
    "sequence-diagram": ["swimlane-board", "api-endpoint", "state-machine", "topology-flow"],
    "file-tree": ["org-tree", "db-schema", "architecture-layers", "code-diff"],
    "system-prompt": ["log-stream", "sandbox-diagram", "code-diff", "warning-pitfall"],
    "sandbox-diagram": ["architecture-layers", "system-prompt", "state-machine", "topology-flow"],
    "api-endpoint": ["sequence-diagram", "code-diff", "db-schema", "log-stream"],
    "db-schema": ["org-tree", "file-tree", "api-endpoint", "architecture-layers"],
    "architecture-layers": ["pyramid-layers", "org-tree", "topology-flow", "sandbox-diagram"],
    "log-stream": ["notification-feed", "system-prompt", "api-endpoint", "code-diff"],
    "feature-grid": ["three-tier-cards", "key-takeaways", "split-headline", "prompt-template"],
    "prompt-template": ["key-takeaways", "warning-pitfall", "feature-grid", "faq-cards"],
    "faq-cards": ["warning-pitfall", "chat-bubbles", "pros-cons", "prompt-template"],
    "warning-pitfall": ["pros-cons", "before-after", "faq-cards", "system-prompt"],
    "key-takeaways": ["prompt-template", "feature-grid", "split-headline", "quote-callout"],
    "hex-swarm": ["loop-flywheel", "mind-map", "org-tree", "topology-flow"],
    "mind-map": ["org-tree", "fishbone-cause", "venn-diagram", "hex-swarm"],
    "pyramid-layers": ["architecture-layers", "funnel-flow", "org-tree", "three-tier-cards"],
    "fishbone-cause": ["mind-map", "warning-pitfall", "org-tree", "pros-cons"],
    "venn-diagram": ["quadrant-matrix", "comparison-split", "mind-map", "sankey-flow"],
    "org-tree": ["mind-map", "architecture-layers", "file-tree", "pyramid-layers"],
    "sankey-flow": ["topology-flow", "funnel-flow", "waterfall-chart", "donut-chart"],
    "chat-bubbles": ["notification-feed", "faq-cards", "phone-mockup", "sequence-diagram"],
    "browser-mockup": ["gauge-meter", "kanban-board", "phone-mockup", "stat-counter"],
    "phone-mockup": ["notification-feed", "browser-mockup", "chat-bubbles", "feature-grid"],
    "notification-feed": ["log-stream", "phone-mockup", "chat-bubbles", "warning-pitfall"],
    **EXTRA_SEMANTIC_SIBLINGS,
}

INNOLUX_PROXY_BASE = "http://innoai.cminl.oa/agency/proxy"

INNOLUX_LLM_MODELS: list[dict[str, str]] = [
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

VISUAL_SPECS_CATALOG = """【52 種可用的 `visual` 積木規格（52 幕以內嚴格禁止重複使用同一種 type！）】
1. `hero-orbit`（開場星軌）: { "type": "hero-orbit", "headline": "主標", "subheadline": "副標", "badges": [{ "text": "標籤", "icon": "zap" }, { "text": "標籤2", "icon": "wand" }] }
2. `quote-callout`（金句引言）: { "type": "quote-callout", "quote": "震撼核心金句", "author": "來源或結論", "roleOrSource": "補充說明", "badge": "KEY INSIGHT" }
3. `chapter-spotlight`（巨型章節聚光燈）: { "type": "chapter-spotlight", "chapterNum": "01", "kicker": "CHAPTER FOCUS", "title": "章節大標", "subtitle": "副標", "tags": ["關鍵詞1", "關鍵詞2"] }
4. `split-headline`（雙欄破題搶先看）: { "type": "split-headline", "kicker": "ROADMAP", "headline": "大標題", "subheadline": "導言", "previews": [{ "title": "預告1", "desc": "說明", "icon": "zap" }, { "title": "預告2", "desc": "說明", "icon": "shield" }] }
5. `comparison-split`（左右雙卡PK）: { "type": "comparison-split", "heading": "對比標題", "left": { "tag": "舊做法", "title": "痛點", "subtitle": "說明", "icon": "alert", "highlight": false, "statusType": "negative" }, "right": { "tag": "新方案", "title": "優勢", "subtitle": "說明", "icon": "check", "highlight": true, "statusType": "positive" } }
6. `before-after`（前後演進卡）: { "type": "before-after", "heading": "轉型前後對照", "beforeTitle": "導入前", "beforePoints": ["痛點1", "痛點2"], "afterTitle": "導入後", "afterPoints": ["優勢1", "優勢2"], "impactBadge": "效率提升 5x" }
7. `mode-toggle`（滑動開關切換）: { "type": "mode-toggle", "windowTitle": "模式切換", "leftLabel": "模式A", "rightLabel": "模式B", "leftDesc": "說明A", "rightDesc": "說明B", "switchRatio": 0.38 }
8. `checklist-table`（多維對照表）: { "type": "checklist-table", "leftHeader": "傳統方案", "rightHeader": "新架構", "rows": [{ "dimension": "維度1", "leftText": "受限", "rightText": "完整支援" }, { "dimension": "維度2", "leftText": "手動", "rightText": "全自動" }] }
9. `quadrant-matrix`（2x2象限矩陣）: { "type": "quadrant-matrix", "heading": "定位矩陣", "xAxisLeft": "成本高", "xAxisRight": "速度快", "yAxisBottom": "效益低", "yAxisTop": "價值高", "quadrantLabels": ["長線區", "黃金區", "觀察區", "快勝區"], "items": [{ "label": "舊架構", "x": 25, "y": 35 }, { "label": "新方案", "x": 82, "y": 85, "highlight": true }] }
10. `pros-cons`（優缺點雙欄權衡）: { "type": "pros-cons", "heading": "優劣勢評估", "prosTitle": "核心優勢", "pros": ["優點1", "優點2"], "consTitle": "潛在限制", "cons": ["限制1", "限制2"], "verdict": "綜合決策建議" }
11. `three-tier-cards`（三欄方案並列）: { "type": "three-tier-cards", "heading": "分級方案比較", "tiers": [{ "tag": "BASIC", "title": "入門", "metric": "單機", "points": ["重點1"] }, { "tag": "RECOMMENDED", "title": "主力", "metric": "團隊", "points": ["重點1", "重點2"], "featured": true }, { "tag": "PRO", "title": "旗艦", "metric": "叢集", "points": ["重點1"] }] }
12. `step-pipeline`（橫向步驟流水線）: { "type": "step-pipeline", "heading": "關鍵步驟", "steps": [{ "stepNum": "01", "title": "步驟一", "desc": "說明", "icon": "folder" }, { "stepNum": "02", "title": "步驟二", "desc": "說明", "icon": "wand" }, { "stepNum": "03", "title": "步驟三", "desc": "說明", "icon": "check" }] }
13. `milestone-timeline`（時間軸里程碑）: { "type": "milestone-timeline", "heading": "演進時間軸", "milestones": [{ "phase": "階段 1", "title": "起點", "desc": "說明", "icon": "file" }, { "phase": "階段 2", "title": "突破", "desc": "說明", "icon": "zap" }, { "phase": "階段 3", "title": "成熟", "desc": "說明", "icon": "star" }] }
14. `topology-flow`（資料流拓撲）: { "type": "topology-flow", "sources": [{ "label": "輸入A", "sublabel": "說明", "icon": "file" }], "hub": { "label": "核心中樞", "sublabel": "引擎", "icon": "cpu" }, "targets": [{ "label": "輸出B", "sublabel": "結果", "icon": "star" }] }
15. `funnel-flow`（漏斗收斂圖）: { "type": "funnel-flow", "heading": "篩選漏斗", "stages": [{ "label": "原始輸入", "metric": "100%", "desc": "大量資料" }, { "label": "過濾清洗", "metric": "40%", "desc": "結構提取" }, { "label": "精準產出", "metric": "10%", "desc": "關鍵決策" }] }
16. `swimlane-board`（跨角色泳道交接）: { "type": "swimlane-board", "heading": "跨模組協作泳道", "lanes": [{ "actor": "前端", "icon": "laptop", "steps": ["送出請求", "呈現畫面"] }, { "actor": "後端", "icon": "cpu", "steps": ["驗證權限", "執行運算"] }] }
17. `loop-flywheel`（閉環飛輪循環）: { "type": "loop-flywheel", "centerTitle": "正向飛輪", "centerSub": "持續強化", "nodes": [{ "title": "收集", "desc": "說明", "icon": "file" }, { "title": "分析", "desc": "說明", "icon": "cpu" }, { "title": "優化", "desc": "說明", "icon": "zap" }] }
18. `kanban-board`（三欄WIP看板）: { "type": "kanban-board", "heading": "任務流量看板", "columns": [{ "title": "待處理", "badge": "2", "cards": [{ "title": "任務A", "tag": "QUEUE" }] }, { "title": "進行中", "badge": "WIP", "cards": [{ "title": "任務B", "tag": "ACTIVE", "highlight": true }] }, { "title": "已完成", "badge": "9", "cards": [{ "title": "任務C", "tag": "DONE" }] }] }
19. `state-machine`（狀態機護欄圖）: { "type": "state-machine", "heading": "任務狀態機", "states": [{ "name": "待命", "desc": "等待觸發", "kind": "initial" }, { "name": "執行中", "desc": "處理資料", "kind": "active" }, { "name": "完成", "desc": "寫入紀錄", "kind": "done" }], "transitions": [{ "fromIndex": 0, "toIndex": 1, "guard": "事件到達" }, { "fromIndex": 1, "toIndex": 2, "guard": "校驗通過" }] }
20. `bar-chart`（動態長條圖）: { "type": "bar-chart", "heading": "指標比較", "unit": "ms", "bars": [{ "label": "傳統架構", "value": 420, "sublabel": "延遲高", "highlight": false }, { "label": "新架構", "value": 65, "sublabel": "極速回應", "highlight": true }] }
21. `stat-counter`（大數字KPI看板）: { "type": "stat-counter", "heading": "量化成效", "stats": [{ "value": "99.9%", "label": "穩定度", "trend": "↑ 提升", "icon": "shield", "highlight": true }, { "value": "3.5x", "label": "速度", "trend": "加速", "icon": "zap", "highlight": false }] }
22. `donut-chart`（圓環佔比圖）: { "type": "donut-chart", "heading": "佔比分析", "centerValue": "75%", "centerLabel": "自動化率", "segments": [{ "label": "AI 自動處理", "value": 75, "desc": "主力", "highlight": true }, { "label": "人工審核", "value": 25, "desc": "把關", "highlight": false }] }
23. `line-trend`（折線趨勢面積圖）: { "type": "line-trend", "heading": "成長趨勢走勢", "unit": "%", "points": [{ "label": "Q1", "value": 45 }, { "label": "Q2", "value": 68 }, { "label": "Q3", "value": 94, "highlight": true }] }
24. `radar-chart`（多維雷達圖）: { "type": "radar-chart", "heading": "五維能力對比", "seriesName": "新架構", "baselineName": "舊版", "axes": [{ "label": "速度", "score": 92, "baseline": 45 }, { "label": "安全", "score": 95, "baseline": 50 }, { "label": "彈性", "score": 88, "baseline": 40 }, { "label": "可視化", "score": 90, "baseline": 38 }] }
25. `gauge-meter`（半圓稼動率儀表板）: { "type": "gauge-meter", "heading": "系統健康稼動率", "value": 96.4, "maxValue": 100, "unit": "%", "statusLabel": "● 優於基準", "subMetrics": [{ "label": "可用率", "value": "99.9%" }, { "label": "良率", "value": "98.5%" }] }
26. `waterfall-chart`（瀑布增減橋接圖）: { "type": "waterfall-chart", "heading": "耗時拆解橋接", "unit": "ms", "steps": [{ "label": "原始耗時", "delta": 300, "isTotal": true }, { "label": "快取減免", "delta": -140 }, { "label": "平行減免", "delta": -90 }, { "label": "最終耗時", "delta": 70, "isTotal": true }] }
27. `heatmap-grid`（矩陣熱力圖）: { "type": "heatmap-grid", "heading": "時段與模組熱力分布", "colHeaders": ["早班", "午班", "晚班"], "rows": [{ "rowLabel": "產線 A", "cells": [95, 98, 92] }, { "rowLabel": "產線 B", "cells": [84, 89, 76] }] }
28. `code-diff`（程式碼紅綠Diff）: { "type": "code-diff", "windowTitle": "config.ts", "language": "TypeScript", "lines": [{ "kind": "remove", "code": "const mode = 'polling';" }, { "kind": "add", "code": "const mode = 'event_stream';" }] }
29. `sequence-diagram`（API互動時序圖）: { "type": "sequence-diagram", "heading": "請求回應時序", "actors": ["前端", "伺服器", "DB"], "messages": [{ "fromIndex": 0, "toIndex": 1, "label": "1. 查詢", "style": "solid" }, { "fromIndex": 1, "toIndex": 0, "label": "2. 回傳", "style": "dashed" }] }
30. `file-tree`（專案目錄樹）: { "type": "file-tree", "windowTitle": "project", "entries": [{ "path": "src/", "depth": 0, "isFolder": true }, { "path": "engine.ts", "depth": 1, "highlight": true, "note": "核心" }], "calloutTitle": "模組化結構", "calloutDesc": "職責清晰" }
31. `system-prompt`（終端機與權限膠囊）: { "type": "system-prompt", "windowTitle": "terminal", "roleTitle": "系統護欄", "guardLabel": "最小權限控制", "guardIcon": "shield", "terminalLines": ["$ verify", "✓ PASS"], "pills": [{ "label": "允許讀取", "allowed": true }, { "label": "禁止越權", "allowed": false }] }
32. `sandbox-diagram`（沙盒安全邊界）: { "type": "sandbox-diagram", "externalLabel": "外部請求", "sandboxLabel": "隔離沙盒", "windowTitle": "Guard", "blockedText": "攔截越權" }
33. `api-endpoint`（API請求回應雙窗）: { "type": "api-endpoint", "method": "POST", "endpoint": "/api/v1/sync", "statusText": "200 OK", "latency": "12ms", "requestLines": ["{ \\"id\\": 1 }"], "responseLines": ["{ \\"ok\\": true }"] }
34. `db-schema`（資料表PK/FK關聯）: { "type": "db-schema", "heading": "資料表關聯結構", "relationLabel": "1 : N", "tables": [{ "tableName": "orders", "fields": [{ "name": "id", "dataType": "UUID", "keyKind": "PK" }] }, { "tableName": "items", "fields": [{ "name": "order_id", "dataType": "UUID", "keyKind": "FK" }] }] }
35. `architecture-layers`（橫向系統分層架構）: { "type": "architecture-layers", "heading": "平台分層架構", "layers": [{ "layerName": "展示層", "badge": "UI", "modules": ["看板", "報表"] }, { "layerName": "核心層", "badge": "CORE", "modules": ["規則引擎", "快取"], "highlight": true }] }
36. `log-stream`（即時監控日誌滾動流）: { "type": "log-stream", "windowTitle": "monitor.log", "summaryBadge": "LIVE", "logs": [{ "time": "09:00:01", "level": "INFO", "message": "服務啟動" }, { "time": "09:00:04", "level": "WARN", "message": "負載升高" }, { "time": "09:00:05", "level": "OK", "message": "自動擴容完成" }] }
37. `feature-grid`（多格特色網格）: { "type": "feature-grid", "heading": "核心特色", "items": [{ "title": "特色一", "desc": "說明", "icon": "zap", "badge": "FAST" }, { "title": "特色二", "desc": "說明", "icon": "shield" }, { "title": "特色三", "desc": "說明", "icon": "layers" }] }
38. `prompt-template`（黃金規則視窗）: { "type": "prompt-template", "windowTitle": "設計準則", "headerBadge": "RULES", "rules": [{ "tag": "原則 1", "desc": "說明", "icon": "star" }, { "tag": "原則 2", "desc": "說明", "icon": "check" }] }
39. `faq-cards`（Q&A問答解惑卡）: { "type": "faq-cards", "heading": "常見疑問", "items": [{ "question": "問題一？", "answer": "解答說明。" }, { "question": "問題二？", "answer": "解答說明。" }] }
40. `warning-pitfall`（踩坑警報與正解）: { "type": "warning-pitfall", "heading": "避坑指南", "pitfallTitle": "常見錯誤做法", "pitfallDesc": "導致的風險後果", "fixTitle": "正確最佳實踐", "fixDesc": "具體解決方式", "tipBadge": "BEST PRACTICE" }
41. `key-takeaways`（片尾編號精華總結）: { "type": "key-takeaways", "heading": "重點總結回顧", "badge": "TAKEAWAYS", "takeaways": [{ "title": "重點一", "desc": "說明" }, { "title": "重點二", "desc": "說明" }, { "title": "重點三", "desc": "說明" }] }
42. `hex-swarm`（六邊形蜂巢協作）: { "type": "hex-swarm", "centerLabel": "協調核心", "workerLabels": ["節點1", "節點2", "節點3", "節點4", "節點5", "節點6"], "title": "平行協作", "subtitle": "分工架構" }
43. `mind-map`（放射心智圖）: { "type": "mind-map", "centerTitle": "核心主題", "centerSub": "全貌拆解", "branches": [{ "title": "面向一", "desc": "說明", "icon": "cpu" }, { "title": "面向二", "desc": "說明", "icon": "globe" }, { "title": "面向三", "desc": "說明", "icon": "shield" }, { "title": "面向四", "desc": "說明", "icon": "zap" }] }
44. `pyramid-layers`（金字塔分層架構）: { "type": "pyramid-layers", "heading": "價值金字塔", "layers": [{ "levelLabel": "TOP", "title": "決策層", "desc": "說明" }, { "levelLabel": "MID", "title": "邏輯層", "desc": "說明" }, { "levelLabel": "BASE", "title": "資料層", "desc": "說明" }] }
45. `fishbone-cause`（魚骨圖根因分析）: { "type": "fishbone-cause", "effectTitle": "核心異常結果", "categories": [{ "name": "資料層", "causes": ["無索引", "鎖表"], "icon": "layers" }, { "name": "網路層", "causes": ["頻寬壅塞"], "icon": "globe" }] }
46. `venn-diagram`（雙圓交集文氏圖）: { "type": "venn-diagram", "heading": "跨領域交集", "leftCircle": { "title": "領域A", "points": ["特點1"] }, "rightCircle": { "title": "領域B", "points": ["特點2"] }, "overlapTitle": "黃金交集", "overlapDesc": "雙重優勢" }
47. `org-tree`（樹狀層級拆解圖）: { "type": "org-tree", "rootTitle": "系統總中樞", "rootSub": "Root", "childrenNodes": [{ "title": "子系統A", "sub": "Mod A", "items": ["功能1"] }, { "title": "子系統B", "sub": "Mod B", "items": ["功能2"], "highlight": true }] }
48. `sankey-flow`（桑基分流比例圖）: { "type": "sankey-flow", "heading": "流量分流佔比", "sourceTitle": "總輸入", "sourceTotal": "100%", "flows": [{ "targetTitle": "快取命中", "amountLabel": "70%", "weight": 70, "highlight": true }, { "targetTitle": "後端運算", "amountLabel": "30%", "weight": 30 }] }
49. `chat-bubbles`（雙向對話泡泡）: { "type": "chat-bubbles", "windowTitle": "對話實況", "messages": [{ "sender": "user", "text": "提問內容？" }, { "sender": "ai", "tag": "Executed", "text": "系統精準回覆！" }] }
50. `browser-mockup`（瀏覽器看板示意）: { "type": "browser-mockup", "url": "https://dashboard.local/live", "pageTitle": "即時看板", "statusBadge": "LIVE", "cards": [{ "label": "良率", "value": "99.1%", "desc": "穩定", "icon": "check" }, { "label": "延遲", "value": "12ms", "desc": "極速", "icon": "zap" }] }
51. `phone-mockup`（行動App畫面示意）: { "type": "phone-mockup", "appTitle": "行動戰情室", "screenSubtitle": "即時推播", "screenItems": [{ "title": "告警通道", "status": "ON", "icon": "zap" }], "sidePoints": [{ "title": "秒級通知", "desc": "異常直達手機" }] }
52. `notification-feed`（即時推播通知堆疊）: { "type": "notification-feed", "heading": "即時異常推播", "channelLabel": "ALERT FEED", "notifications": [{ "time": "剛剛", "title": "異常預警", "body": "已自動啟動保護機制", "urgent": true, "icon": "alert" }, { "time": "2分前", "title": "排程完成", "body": "指標已同步更新", "icon": "check" }] }"""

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
      "visual": {{ ...從下方 52 種積木挑選且不重複... }}
    }}
  ]
}}

{VISUAL_SPECS_CATALOG}
"""


def load_ai_config(project_root: str) -> dict[str, Any]:
    cfg_path = os.path.join(project_root, "workbench", ".ai_config.json")
    data = dict(DEFAULT_AI_CONFIG)
    if os.path.exists(cfg_path):
        try:
            with open(cfg_path, "r", encoding="utf-8") as f:
                saved = json.load(f)
                if isinstance(saved, dict):
                    data.update(saved)
        except Exception:
            pass
    if data.get("provider") == "gemini":
        data["provider"] = "innolux"
    if not data.get("innoluxApiKey") and os.environ.get("INNOLUX_API_KEY"):
        data["innoluxApiKey"] = os.environ["INNOLUX_API_KEY"]
    if not data.get("innoluxModel") or data["innoluxModel"] not in INNOLUX_MODEL_PLATFORM:
        data["innoluxModel"] = "gemini-3-flash-preview"
    if not data.get("openaiApiKey") and os.environ.get("OPENAI_API_KEY"):
        data["openaiApiKey"] = os.environ["OPENAI_API_KEY"]
    if not data.get("innoluxTtsApiKey") and os.environ.get("INNOLUX_TTS_API_KEY"):
        data["innoluxTtsApiKey"] = os.environ["INNOLUX_TTS_API_KEY"]
    return data


def save_ai_config(project_root: str, updates: dict[str, Any]) -> dict[str, Any]:
    current = load_ai_config(project_root)
    for k in DEFAULT_AI_CONFIG:
        if k in updates and updates[k] is not None:
            current[k] = str(updates[k]).strip()
    cfg_path = os.path.join(project_root, "workbench", ".ai_config.json")
    os.makedirs(os.path.dirname(cfg_path), exist_ok=True)
    with open(cfg_path, "w", encoding="utf-8") as f:
        json.dump(current, f, ensure_ascii=False, indent=2)
    return current


def _fix_icon(val: Any, default: str = "star") -> str:
    s = str(val or "").strip().lower()
    if s in VALID_ICONS:
        return s
    if s in ICON_ALIASES:
        return ICON_ALIASES[s]
    return default


def _split_subtitles_fallback(narration: str) -> list[str]:
    from scripts.build_audio import auto_wrap_narration

    return auto_wrap_narration(narration)


def _extract_generic_content(vis: dict[str, Any], narration: str) -> tuple[str, str, list[tuple[str, str, str]]]:
    """從任意舊積木抽取 (主標題, 副標題, [(項目名, 說明, icon), ...]) 供無損轉換積木型別"""
    title = str(
        vis.get("headline")
        or vis.get("heading")
        or vis.get("title")
        or vis.get("pageTitle")
        or vis.get("appTitle")
        or vis.get("centerTitle")
        or vis.get("windowTitle")
        or vis.get("quote")
        or narration[:18]
    )[:28]
    sub = str(
        vis.get("subheadline")
        or vis.get("subtitle")
        or vis.get("centerSub")
        or vis.get("screenSubtitle")
        or vis.get("guardLabel")
        or ""
    )[:36]

    pairs: list[tuple[str, str, str]] = []
    if isinstance(vis.get("items"), list):
        for it in vis["items"]:
            if isinstance(it, dict):
                pairs.append((
                    str(it.get("title") or it.get("question") or "重點"),
                    str(it.get("desc") or it.get("answer") or ""),
                    _fix_icon(it.get("icon"), "zap"),
                ))
    elif isinstance(vis.get("steps"), list):
        for s in vis["steps"]:
            if isinstance(s, dict):
                pairs.append((str(s.get("title") or "步驟"), str(s.get("desc") or ""), _fix_icon(s.get("icon"), "zap")))
    elif isinstance(vis.get("rules"), list):
        for r in vis["rules"]:
            if isinstance(r, dict):
                pairs.append((str(r.get("tag") or "原則"), str(r.get("desc") or ""), _fix_icon(r.get("icon"), "star")))
    elif isinstance(vis.get("rows"), list):
        for r in vis["rows"]:
            if isinstance(r, dict):
                pairs.append((str(r.get("dimension") or "維度"), f"{r.get('leftText', '')} → {r.get('rightText', '')}", "check"))
    elif isinstance(vis.get("left"), dict) and isinstance(vis.get("right"), dict):
        l, r = vis["left"], vis["right"]
        pairs.append((str(l.get("title") or "傳統做法"), str(l.get("subtitle") or ""), _fix_icon(l.get("icon"), "alert")))
        pairs.append((str(r.get("title") or "升級方案"), str(r.get("subtitle") or ""), _fix_icon(r.get("icon"), "check")))
    elif isinstance(vis.get("badges"), list):
        for b in vis["badges"]:
            if isinstance(b, dict):
                pairs.append((str(b.get("text") or "重點"), "", _fix_icon(b.get("icon"), "star")))

    if not pairs:
        clauses = [c.strip() for c in re.split(r"[，。！？；]+", narration) if c.strip()]
        for idx, c in enumerate(clauses[:3], start=1):
            pairs.append((f"核心重點 {idx}", c[:26], "zap" if idx == 1 else "check"))
    while len(pairs) < 3:
        pairs.append((f"關鍵面向 {len(pairs) + 1}", narration[:22], "star"))

    return title, sub, pairs


def convert_visual_dict(old_vis: dict[str, Any], target_type: str, narration: str) -> dict[str, Any]:
    """將任意積木字典無損轉換為指定 target_type 並通過完整校驗"""
    title, sub, pairs = _extract_generic_content(old_vis, narration)
    extra_converted = convert_extra_visual_dict(target_type, title, sub, pairs, narration, _fix_icon)
    if extra_converted is not None:
        return extra_converted
    seed: dict[str, Any] = {"type": target_type, "heading": title, "headline": title, "windowTitle": title}

    if target_type == "quote-callout":
        seed.update({"quote": narration[:44], "author": title, "badge": "KEY INSIGHT"})
    elif target_type == "before-after":
        seed.update({
            "beforeTitle": pairs[0][0],
            "beforePoints": [pairs[0][1] or "人工繁瑣耗時", "難以標準化擴展"],
            "afterTitle": pairs[1][0],
            "afterPoints": [pairs[1][1] or "全自動標準管線", pairs[2][1] or "高效率穩定輸出"],
            "impactBadge": "全面升級",
        })
    elif target_type == "bar-chart":
        seed.update({
            "unit": "%",
            "bars": [
                {"label": pairs[0][0][:16], "value": 38, "sublabel": pairs[0][1][:16], "highlight": False},
                {"label": pairs[1][0][:16], "value": 92, "sublabel": pairs[1][1][:16], "highlight": True},
            ],
        })
    elif target_type == "stat-counter":
        seed.update({
            "stats": [
                {"value": "3.5x", "label": pairs[0][0][:14], "trend": pairs[0][1][:12] or "↑ 顯著提升", "icon": pairs[0][2], "highlight": True},
                {"value": "99%", "label": pairs[1][0][:14], "trend": pairs[1][1][:12] or "穩定可靠", "icon": pairs[1][2], "highlight": False},
                {"value": "100%", "label": pairs[2][0][:14], "trend": "完整涵蓋", "icon": pairs[2][2], "highlight": False},
            ]
        })
    elif target_type == "donut-chart":
        seed.update({
            "centerValue": "80%",
            "centerLabel": title[:10],
            "segments": [
                {"label": pairs[0][0][:16], "value": 80, "desc": pairs[0][1][:20], "highlight": True},
                {"label": pairs[1][0][:16], "value": 20, "desc": pairs[1][1][:20], "highlight": False},
            ],
        })
    elif target_type == "milestone-timeline":
        seed.update({
            "milestones": [
                {"phase": f"STAGE 0{i + 1}", "title": p[0][:14], "desc": p[1][:22] or p[0], "icon": p[2]}
                for i, p in enumerate(pairs[:3])
            ]
        })
    elif target_type == "code-diff":
        seed.update({
            "language": "Config",
            "lines": [
                {"kind": "remove", "code": f"// 舊做法：{pairs[0][0]} ({pairs[0][1][:20]})"},
                {"kind": "add", "code": f"// 新架構：{pairs[1][0]} ({pairs[1][1][:20]})"},
                {"kind": "context", "code": f"status: '{pairs[2][0]}'"},
            ],
        })
    elif target_type == "sequence-diagram":
        seed.update({
            "actors": [pairs[0][0][:10] or "輸入端", "核心引擎", pairs[1][0][:10] or "目標端"],
            "messages": [
                {"fromIndex": 0, "toIndex": 1, "label": pairs[0][1][:18] or "1. 發起請求", "style": "solid"},
                {"fromIndex": 1, "toIndex": 2, "label": pairs[1][1][:18] or "2. 執行處理", "style": "solid"},
                {"fromIndex": 2, "toIndex": 0, "label": pairs[2][1][:18] or "3. 回傳成果", "style": "dashed"},
            ],
        })
    elif target_type == "file-tree":
        seed.update({
            "entries": [
                {"path": "project/", "depth": 0, "isFolder": True},
                {"path": pairs[0][0][:18], "depth": 1, "highlight": True, "note": pairs[0][1][:14]},
                {"path": pairs[1][0][:18], "depth": 1, "highlight": False, "note": pairs[1][1][:14]},
                {"path": pairs[2][0][:18], "depth": 1, "highlight": False, "note": pairs[2][1][:14]},
            ],
            "calloutTitle": title,
            "calloutDesc": sub or narration[:36],
        })
    elif target_type == "feature-grid":
        seed.update({
            "items": [
                {"title": p[0][:16], "desc": p[1][:28] or narration[:24], "icon": p[2]}
                for p in pairs[:3]
            ]
        })
    elif target_type == "faq-cards":
        seed.update({
            "items": [
                {"question": f"為什麼需要關注「{pairs[0][0]}」？", "answer": pairs[0][1] or narration[:36]},
                {"question": f"如何落實「{pairs[1][0]}」？", "answer": pairs[1][1] or pairs[2][1] or title},
            ]
        })
    elif target_type == "mind-map":
        seed.update({
            "centerTitle": title[:14],
            "centerSub": sub[:16],
            "branches": [
                {"title": p[0][:14], "desc": p[1][:18], "icon": p[2]}
                for p in (pairs + pairs)[:4]
            ],
        })
    elif target_type == "pyramid-layers":
        seed.update({
            "layers": [
                {"levelLabel": f"L{i + 1}", "title": p[0][:16], "desc": p[1][:24] or p[0]}
                for i, p in enumerate(pairs[:3])
            ]
        })
    elif target_type == "funnel-flow":
        seed.update({
            "stages": [
                {"label": p[0][:16], "metric": f"{100 - i * 30}%", "desc": p[1][:22] or p[0]}
                for i, p in enumerate(pairs[:3])
            ]
        })
    elif target_type == "chat-bubbles":
        seed.update({
            "messages": [
                {"sender": "user", "text": f"請問「{title}」該如何解決痛點？"},
                {"sender": "ai", "tag": pairs[0][0][:18], "text": narration[:46]},
            ]
        })
    elif target_type == "browser-mockup":
        seed.update({
            "url": "https://studio.internal/dashboard",
            "pageTitle": title,
            "statusBadge": "ACTIVE",
            "cards": [
                {"label": p[0][:12], "value": f"0{i + 1}", "desc": p[1][:18], "icon": p[2]}
                for i, p in enumerate(pairs[:3])
            ],
        })
    elif target_type == "phone-mockup":
        seed.update({
            "appTitle": title[:12],
            "screenSubtitle": sub[:18] or "即時狀態一覽",
            "screenItems": [
                {"title": p[0][:10], "status": "ON", "icon": p[2]}
                for p in pairs[:3]
            ],
            "sidePoints": [
                {"title": p[0][:16], "desc": p[1][:28] or narration[:26]}
                for p in pairs[:2]
            ],
        })
    elif target_type == "chapter-spotlight":
        seed.update({"chapterNum": "01", "kicker": "CHAPTER FOCUS", "title": title, "subtitle": sub or narration[:28], "tags": [p[0][:10] for p in pairs[:3]]})
    elif target_type == "split-headline":
        seed.update({"kicker": "OVERVIEW", "headline": title, "subheadline": sub or narration[:30], "previews": [{"title": p[0][:14], "desc": p[1][:20] or "核心環節", "icon": p[2]} for p in pairs[:3]]})
    elif target_type == "line-trend":
        seed.update({"unit": "%", "points": [{"label": p[0][:8], "value": 45 + i * 20, "highlight": i == 2} for i, p in enumerate(pairs[:3])]})
    elif target_type == "radar-chart":
        seed.update({"seriesName": "升級方案", "baselineName": "傳統基準", "axes": [{"label": p[0][:8], "score": 88 + (i % 3) * 4, "baseline": 44 + i * 3} for i, p in enumerate((pairs + pairs)[:5])]})
    elif target_type == "gauge-meter":
        seed.update({"value": 95.0, "maxValue": 100, "unit": "%", "statusLabel": sub or "● 表現優異", "subMetrics": [{"label": p[0][:12], "value": f"{92 + i * 3}%"} for i, p in enumerate(pairs[:3])]})
    elif target_type == "waterfall-chart":
        seed.update({"unit": "", "steps": [{"label": pairs[0][0][:8], "delta": 100, "isTotal": True}, {"label": pairs[1][0][:8], "delta": -40, "isTotal": False}, {"label": pairs[2][0][:8], "delta": 60, "isTotal": True}]})
    elif target_type == "heatmap-grid":
        seed.update({"colHeaders": ["早班", "午班", "晚班"], "rows": [{"rowLabel": p[0][:10], "cells": [84 + i * 4, 92 + i * 2, 88 + i * 3]} for i, p in enumerate(pairs[:3])]})
    elif target_type == "quadrant-matrix":
        seed.update({"xAxisLeft": "成本高", "xAxisRight": "速度快", "yAxisBottom": "效益低", "yAxisTop": "價值高", "items": [{"label": pairs[0][0][:10], "x": 28, "y": 36, "highlight": False}, {"label": pairs[1][0][:10], "x": 82, "y": 84, "highlight": True}]})
    elif target_type == "pros-cons":
        seed.update({"prosTitle": "核心優勢", "pros": [pairs[0][0], pairs[1][0]], "consTitle": "注意事項", "cons": [pairs[2][0]], "verdict": sub or narration[:26]})
    elif target_type == "three-tier-cards":
        seed.update({"tiers": [{"tag": "BASIC", "title": pairs[0][0][:12], "metric": "入門", "points": [pairs[0][1][:18] or "快速啟動"], "featured": False}, {"tag": "RECOMMENDED", "title": pairs[1][0][:12], "metric": "主力", "points": [pairs[1][1][:18] or "完整效能"], "featured": True}, {"tag": "PRO", "title": pairs[2][0][:12], "metric": "進階", "points": [pairs[2][1][:18] or "叢集擴展"], "featured": False}]})
    elif target_type == "swimlane-board":
        seed.update({"lanes": [{"actor": p[0][:10], "icon": p[2], "steps": [p[1][:16] or "接收請求", "完成交接"]} for p in pairs[:3]]})
    elif target_type == "loop-flywheel":
        seed.update({"centerTitle": title[:10], "centerSub": sub[:16], "nodes": [{"title": p[0][:10], "desc": p[1][:16] or "持續循環", "icon": p[2]} for p in (pairs + pairs)[:4]]})
    elif target_type == "kanban-board":
        seed.update({"columns": [{"title": "待處理", "badge": "2", "cards": [{"title": pairs[0][0][:14], "tag": "QUEUE", "highlight": False}]}, {"title": "進行中 WIP", "badge": "ACTIVE", "cards": [{"title": pairs[1][0][:14], "tag": "RUNNING", "highlight": True}]}, {"title": "已完成", "badge": "DONE", "cards": [{"title": pairs[2][0][:14], "tag": "DONE", "highlight": False}]}]})
    elif target_type == "state-machine":
        seed.update({"states": [{"name": pairs[0][0][:10], "desc": "初始狀態", "kind": "initial"}, {"name": pairs[1][0][:10], "desc": "執行中", "kind": "active"}, {"name": pairs[2][0][:10], "desc": "已完成", "kind": "done"}], "transitions": [{"fromIndex": 0, "toIndex": 1, "guard": "觸發條件"}, {"fromIndex": 1, "toIndex": 2, "guard": "校驗通過"}]})
    elif target_type == "api-endpoint":
        seed.update({"method": "POST", "endpoint": "/api/v1/execute", "statusText": "200 OK", "latency": "14ms", "requestLines": ["{", f'  "action": "{pairs[0][0][:14]}"', "}"], "responseLines": ["{", '  "ok": true,', f'  "result": "{pairs[1][0][:14]}"', "}"]})
    elif target_type == "db-schema":
        seed.update({"relationLabel": "1 : N", "tables": [{"tableName": "primary_table", "fields": [{"name": "id", "dataType": "UUID", "keyKind": "PK"}, {"name": "title", "dataType": "TEXT", "keyKind": "NONE"}]}, {"tableName": "relation_logs", "fields": [{"name": "log_id", "dataType": "BIGINT", "keyKind": "PK"}, {"name": "ref_id", "dataType": "UUID", "keyKind": "FK"}]}]})
    elif target_type == "architecture-layers":
        seed.update({"layers": [{"layerName": p[0][:10], "badge": f"L{i + 1}", "modules": [p[1][:12] or "模組 A", "模組 B"], "highlight": i == 1} for i, p in enumerate(pairs[:3])]})
    elif target_type == "log-stream":
        seed.update({"summaryBadge": "LIVE", "logs": [{"time": "09:00:01", "level": "INFO", "message": pairs[0][0]}, {"time": "09:00:03", "level": "WARN", "message": pairs[1][0]}, {"time": "09:00:04", "level": "OK", "message": pairs[2][0]}]})
    elif target_type == "fishbone-cause":
        seed.update({"effectTitle": title, "categories": [{"name": p[0][:10], "causes": [p[1][:18] or "關鍵影響因素"], "icon": p[2]} for p in (pairs + pairs)[:4]]})
    elif target_type == "venn-diagram":
        seed.update({"leftCircle": {"title": pairs[0][0][:12], "points": [pairs[0][1][:18] or "特點 A"]}, "rightCircle": {"title": pairs[1][0][:12], "points": [pairs[1][1][:18] or "特點 B"]}, "overlapTitle": sub[:12] or "黃金交集", "overlapDesc": pairs[2][0][:16]})
    elif target_type == "org-tree":
        seed.update({"rootTitle": title, "rootSub": sub[:18] or "System Hierarchy", "childrenNodes": [{"title": p[0][:12], "sub": f"Node 0{i + 1}", "items": [p[1][:16] or "核心職責"], "highlight": i == 1} for i, p in enumerate(pairs[:3])]})
    elif target_type == "sankey-flow":
        seed.update({"sourceTitle": "總輸入", "sourceTotal": "100%", "flows": [{"targetTitle": pairs[0][0][:12], "amountLabel": "65%", "weight": 65, "highlight": True}, {"targetTitle": pairs[1][0][:12], "amountLabel": "35%", "weight": 35, "highlight": False}]})
    elif target_type == "warning-pitfall":
        seed.update({"pitfallTitle": pairs[0][0], "pitfallDesc": pairs[0][1] or "容易導致異常或瓶頸的舊做法", "fixTitle": pairs[1][0], "fixDesc": pairs[1][1] or narration[:36], "tipBadge": "BEST PRACTICE"})
    elif target_type == "key-takeaways":
        seed.update({"badge": "TAKEAWAYS", "takeaways": [{"title": p[0][:16], "desc": p[1][:26] or narration[:24]} for p in pairs[:3]]})
    elif target_type == "notification-feed":
        seed.update({"channelLabel": "ALERT FEED", "notifications": [{"time": "剛剛" if i == 0 else f"{i * 2}分前", "title": p[0][:14], "body": p[1][:24] or narration[:24], "urgent": i == 0, "icon": p[2]} for i, p in enumerate(pairs[:3])]})

    return _sanitize_visual(seed, narration)


def _sanitize_visual(vis: Any, narration: str) -> dict[str, Any]:
    if not isinstance(vis, dict):
        vis = {}
    vtype = str(vis.get("type") or "").strip()

    if vtype == "hero-orbit":
        raw_badges = vis.get("badges") if isinstance(vis.get("badges"), list) else []
        badges = [
            {"text": str(b.get("text") or "核心重點")[:24], "icon": _fix_icon(b.get("icon"), "zap")}
            for b in raw_badges[:3] if isinstance(b, dict)
        ] or [{"text": "核心焦點解析", "icon": "star"}]
        return {
            "type": "hero-orbit",
            "headline": str(vis.get("headline") or narration[:18]),
            "subheadline": str(vis.get("subheadline") or ""),
            "badges": badges,
        }

    if vtype == "comparison-split":
        def _card(raw: Any, pos: bool) -> dict[str, Any]:
            d = raw if isinstance(raw, dict) else {}
            st = str(d.get("statusType") or ("positive" if pos else "negative"))
            if st not in ("positive", "negative", "neutral"):
                st = "positive" if pos else "negative"
            return {
                "tag": str(d.get("tag") or ("新方案" if pos else "傳統做法")),
                "title": str(d.get("title") or "重點項目"),
                "subtitle": str(d.get("subtitle") or ""),
                "icon": _fix_icon(d.get("icon"), "check" if pos else "alert"),
                "highlight": bool(d.get("highlight", pos)),
                "statusType": st,
            }

        return {
            "type": "comparison-split",
            "heading": str(vis.get("heading") or "核心差異對比"),
            "left": _card(vis.get("left"), False),
            "right": _card(vis.get("right"), True),
        }

    if vtype == "topology-flow":
        def _nodes(raw: Any, fb: str, ic: str) -> list[dict[str, Any]]:
            arr = raw if isinstance(raw, list) else []
            out = [
                {"label": str(n.get("label") or fb), "sublabel": str(n.get("sublabel") or ""), "icon": _fix_icon(n.get("icon"), ic)}
                for n in arr[:3] if isinstance(n, dict)
            ]
            return out or [{"label": fb, "sublabel": "", "icon": ic}]

        hub_raw = vis.get("hub") if isinstance(vis.get("hub"), dict) else {}
        return {
            "type": "topology-flow",
            "sources": _nodes(vis.get("sources"), "輸入來源", "file"),
            "hub": {
                "label": str(hub_raw.get("label") or "核心處理引擎"),
                "sublabel": str(hub_raw.get("sublabel") or ""),
                "icon": _fix_icon(hub_raw.get("icon"), "cpu"),
            },
            "targets": _nodes(vis.get("targets"), "輸出成果", "star"),
        }

    if vtype == "step-pipeline":
        raw_steps = vis.get("steps") if isinstance(vis.get("steps"), list) else []
        steps = [
            {
                "stepNum": str(s.get("stepNum") or f"{idx + 1:02d}"),
                "title": str(s.get("title") or f"步驟 {idx + 1}"),
                "desc": str(s.get("desc") or ""),
                "icon": _fix_icon(s.get("icon"), "zap"),
            }
            for idx, s in enumerate(raw_steps[:4]) if isinstance(s, dict)
        ] or [
            {"stepNum": "01", "title": "準備輸入", "desc": "整理需求來源", "icon": "file"},
            {"stepNum": "02", "title": "核心執行", "desc": "自動化處理", "icon": "cpu"},
            {"stepNum": "03", "title": "輸出成果", "desc": "驗證與交付", "icon": "check"},
        ]
        return {"type": "step-pipeline", "heading": str(vis.get("heading") or "關鍵執行步驟"), "steps": steps}

    if vtype == "system-prompt":
        raw_pills = vis.get("pills") if isinstance(vis.get("pills"), list) else []
        pills = [
            {"label": str(p.get("label") or "規則項目"), "allowed": bool(p.get("allowed", True))}
            for p in raw_pills[:4] if isinstance(p, dict)
        ] or [{"label": "核心機制啟用", "allowed": True}]
        t_lines = vis.get("terminalLines")
        clean_lines = [str(x) for x in t_lines[:6]] if isinstance(t_lines, list) and t_lines else None
        res: dict[str, Any] = {
            "type": "system-prompt",
            "windowTitle": str(vis.get("windowTitle") or "system-config"),
            "roleTitle": str(vis.get("roleTitle") or "核心機制"),
            "guardLabel": str(vis.get("guardLabel") or narration[:24]),
            "guardIcon": _fix_icon(vis.get("guardIcon"), "shield"),
            "pills": pills,
        }
        if clean_lines:
            res["terminalLines"] = clean_lines
        return res

    if vtype == "sandbox-diagram":
        return {
            "type": "sandbox-diagram",
            "externalLabel": str(vis.get("externalLabel") or "外部資源"),
            "sandboxLabel": str(vis.get("sandboxLabel") or "安全隔離沙盒"),
            "windowTitle": str(vis.get("windowTitle") or "Sandbox Runtime"),
            "blockedText": str(vis.get("blockedText") or "權限邊界保護中"),
        }

    if vtype == "hex-swarm":
        w_raw = vis.get("workerLabels") if isinstance(vis.get("workerLabels"), list) else []
        workers = [str(x) for x in w_raw[:6] if str(x).strip()]
        while len(workers) < 6:
            workers.append(f"模組 {len(workers) + 1}")
        return {
            "type": "hex-swarm",
            "centerLabel": str(vis.get("centerLabel") or "核心中樞"),
            "workerLabels": workers,
            "title": str(vis.get("title") or "模組化協同架構"),
            "subtitle": str(vis.get("subtitle") or ""),
        }

    if vtype == "checklist-table":
        r_raw = vis.get("rows") if isinstance(vis.get("rows"), list) else []
        rows = [
            {
                "dimension": str(r.get("dimension") or "評估維度"),
                "leftText": str(r.get("leftText") or "受限"),
                "rightText": str(r.get("rightText") or "支援"),
            }
            for r in r_raw[:5] if isinstance(r, dict)
        ] or [{"dimension": "整體效益", "leftText": "傳統人工耗時", "rightText": "自動化高效產出"}]
        return {
            "type": "checklist-table",
            "leftHeader": str(vis.get("leftHeader") or "傳統方案"),
            "rightHeader": str(vis.get("rightHeader") or "升級架構"),
            "rows": rows,
        }

    if vtype == "mode-toggle":
        try:
            ratio = max(0.15, min(0.85, float(vis.get("switchRatio", 0.38))))
        except Exception:
            ratio = 0.38
        return {
            "type": "mode-toggle",
            "windowTitle": str(vis.get("windowTitle") or "Mode Switch"),
            "leftLabel": str(vis.get("leftLabel") or "切換前"),
            "rightLabel": str(vis.get("rightLabel") or "切換後"),
            "leftDesc": str(vis.get("leftDesc") or ""),
            "rightDesc": str(vis.get("rightDesc") or ""),
            "switchRatio": ratio,
        }

    if vtype == "prompt-template":
        rules_raw = vis.get("rules") if isinstance(vis.get("rules"), list) else []
        rules = [
            {"tag": str(r.get("tag") or f"重點 {idx + 1}"), "desc": str(r.get("desc") or ""), "icon": _fix_icon(r.get("icon"), "star")}
            for idx, r in enumerate(rules_raw[:4]) if isinstance(r, dict)
        ] or [{"tag": "關鍵原則", "desc": narration[:28], "icon": "wand"}]
        return {
            "type": "prompt-template",
            "windowTitle": str(vis.get("windowTitle") or "關鍵重點整理"),
            "headerBadge": str(vis.get("headerBadge") or "KEY POINTS"),
            "rules": rules,
        }

    if vtype == "bar-chart":
        b_raw = vis.get("bars") if isinstance(vis.get("bars"), list) else []
        bars = []
        for idx, b in enumerate(b_raw[:6]):
            if isinstance(b, dict):
                try:
                    val = float(b.get("value", (idx + 1) * 35))
                except Exception:
                    val = float((idx + 1) * 35)
                bars.append({
                    "label": str(b.get("label") or f"項目 {idx + 1}"),
                    "value": val,
                    "sublabel": str(b.get("sublabel") or ""),
                    "highlight": bool(b.get("highlight", idx == len(b_raw) - 1)),
                })
        if not bars:
            bars = [
                {"label": "傳統方式", "value": 35, "sublabel": "", "highlight": False},
                {"label": "新方案", "value": 90, "sublabel": "", "highlight": True},
            ]
        return {"type": "bar-chart", "heading": str(vis.get("heading") or "關鍵指標對比"), "unit": str(vis.get("unit") or ""), "bars": bars}

    if vtype == "stat-counter":
        s_raw = vis.get("stats") if isinstance(vis.get("stats"), list) else []
        stats = [
            {
                "value": str(s.get("value") or "99%"),
                "label": str(s.get("label") or f"指標 {idx + 1}"),
                "trend": str(s.get("trend") or ""),
                "icon": _fix_icon(s.get("icon"), "zap"),
                "highlight": bool(s.get("highlight", idx == 0)),
            }
            for idx, s in enumerate(s_raw[:4]) if isinstance(s, dict)
        ] or [
            {"value": "10x", "label": "處理效率", "trend": "↑ 顯著躍升", "icon": "zap", "highlight": True},
            {"value": "99.9%", "label": "系統穩定度", "trend": "零中斷", "icon": "shield", "highlight": False},
        ]
        return {"type": "stat-counter", "heading": str(vis.get("heading") or "關鍵數據指標"), "stats": stats}

    if vtype == "donut-chart":
        seg_raw = vis.get("segments") if isinstance(vis.get("segments"), list) else []
        segs = []
        for idx, sg in enumerate(seg_raw[:5]):
            if isinstance(sg, dict):
                try:
                    val = float(sg.get("value", 50))
                except Exception:
                    val = 50.0
                segs.append({
                    "label": str(sg.get("label") or f"區塊 {idx + 1}"),
                    "value": val,
                    "desc": str(sg.get("desc") or ""),
                    "highlight": bool(sg.get("highlight", idx == 0)),
                })
        if not segs:
            segs = [
                {"label": "核心自動化", "value": 75, "desc": "主力流程", "highlight": True},
                {"label": "人工微調", "value": 25, "desc": "例外處理", "highlight": False},
            ]
        return {
            "type": "donut-chart",
            "heading": str(vis.get("heading") or "結構比例分析"),
            "centerValue": str(vis.get("centerValue") or "75%"),
            "centerLabel": str(vis.get("centerLabel") or "核心佔比"),
            "segments": segs,
        }

    if vtype == "milestone-timeline":
        m_raw = vis.get("milestones") if isinstance(vis.get("milestones"), list) else []
        ms = [
            {
                "phase": str(m.get("phase") or f"PHASE 0{idx + 1}"),
                "title": str(m.get("title") or f"里程碑 {idx + 1}"),
                "desc": str(m.get("desc") or ""),
                "icon": _fix_icon(m.get("icon"), "star"),
            }
            for idx, m in enumerate(m_raw[:5]) if isinstance(m, dict)
        ] or [
            {"phase": "PHASE 01", "title": "啟動階段", "desc": "建立基礎建設", "icon": "folder"},
            {"phase": "PHASE 02", "title": "擴展階段", "desc": "串接自動化流程", "icon": "zap"},
            {"phase": "PHASE 03", "title": "全面落地", "desc": "穩定規模運作", "icon": "check"},
        ]
        return {"type": "milestone-timeline", "heading": str(vis.get("heading") or "演進路線圖"), "milestones": ms}

    if vtype == "before-after":
        bp = vis.get("beforePoints") if isinstance(vis.get("beforePoints"), list) else []
        ap = vis.get("afterPoints") if isinstance(vis.get("afterPoints"), list) else []
        return {
            "type": "before-after",
            "heading": str(vis.get("heading") or "升級前後全貌對照"),
            "beforeTitle": str(vis.get("beforeTitle") or "改造前痛點"),
            "beforePoints": [str(x) for x in bp[:4] if str(x).strip()] or ["人工重複作業耗時", "缺乏即時狀態追蹤"],
            "afterTitle": str(vis.get("afterTitle") or "升級後優勢"),
            "afterPoints": [str(x) for x in ap[:4] if str(x).strip()] or ["自動化一鍵完成", "全局即時透明監控"],
            "impactBadge": str(vis.get("impactBadge") or "全面升級"),
        }

    if vtype == "code-diff":
        l_raw = vis.get("lines") if isinstance(vis.get("lines"), list) else []
        lines = []
        for ln in l_raw[:9]:
            if isinstance(ln, dict):
                k = str(ln.get("kind") or "context")
                if k not in ("context", "remove", "add"):
                    k = "context"
                lines.append({"kind": k, "code": str(ln.get("code") or "")})
        if not lines:
            lines = [
                {"kind": "remove", "code": "legacyProcess({ manual: true });"},
                {"kind": "add", "code": "modernPipeline({ automated: true });"},
            ]
        return {
            "type": "code-diff",
            "windowTitle": str(vis.get("windowTitle") or "workflow.ts"),
            "language": str(vis.get("language") or "Code"),
            "lines": lines,
        }

    if vtype == "sequence-diagram":
        act_raw = vis.get("actors") if isinstance(vis.get("actors"), list) else []
        actors = [str(a) for a in act_raw[:4] if str(a).strip()]
        if len(actors) < 2:
            actors = ["前端請求端", "核心處理服務", "資料儲存層"]
        msg_raw = vis.get("messages") if isinstance(vis.get("messages"), list) else []
        msgs = []
        for m in msg_raw[:5]:
            if isinstance(m, dict):
                try:
                    fi = max(0, min(len(actors) - 1, int(m.get("fromIndex", 0))))
                    ti = max(0, min(len(actors) - 1, int(m.get("toIndex", 1))))
                except Exception:
                    fi, ti = 0, 1
                st = "dashed" if str(m.get("style")) == "dashed" else "solid"
                msgs.append({"fromIndex": fi, "toIndex": ti, "label": str(m.get("label") or "訊息傳遞"), "style": st})
        if not msgs:
            msgs = [
                {"fromIndex": 0, "toIndex": 1, "label": "1. 發送指令", "style": "solid"},
                {"fromIndex": 1, "toIndex": 0, "label": "2. 回傳結果", "style": "dashed"},
            ]
        return {"type": "sequence-diagram", "heading": str(vis.get("heading") or "系統互動時序圖"), "actors": actors, "messages": msgs}

    if vtype == "file-tree":
        e_raw = vis.get("entries") if isinstance(vis.get("entries"), list) else []
        entries = []
        for ent in e_raw[:8]:
            if isinstance(ent, dict):
                try:
                    dp = max(0, min(4, int(ent.get("depth", 0))))
                except Exception:
                    dp = 0
                entries.append({
                    "path": str(ent.get("path") or "module.ts"),
                    "depth": dp,
                    "isFolder": bool(ent.get("isFolder", str(ent.get("path", "")).endswith("/"))),
                    "highlight": bool(ent.get("highlight", False)),
                    "note": str(ent.get("note") or ""),
                })
        if not entries:
            entries = [
                {"path": "workspace/", "depth": 0, "isFolder": True, "highlight": False, "note": ""},
                {"path": "core/", "depth": 1, "isFolder": True, "highlight": True, "note": "核心模組"},
                {"path": "index.ts", "depth": 2, "isFolder": False, "highlight": True, "note": "主入口"},
            ]
        return {
            "type": "file-tree",
            "windowTitle": str(vis.get("windowTitle") or "workspace-tree"),
            "entries": entries,
            "calloutTitle": str(vis.get("calloutTitle") or "清晰目錄結構"),
            "calloutDesc": str(vis.get("calloutDesc") or narration[:36]),
        }

    if vtype == "quote-callout":
        return {
            "type": "quote-callout",
            "quote": str(vis.get("quote") or narration[:46]),
            "author": str(vis.get("author") or ""),
            "roleOrSource": str(vis.get("roleOrSource") or ""),
            "badge": str(vis.get("badge") or "CORE INSIGHT"),
        }

    if vtype == "feature-grid":
        it_raw = vis.get("items") if isinstance(vis.get("items"), list) else []
        items = [
            {
                "title": str(it.get("title") or f"重點 {idx + 1}"),
                "desc": str(it.get("desc") or ""),
                "icon": _fix_icon(it.get("icon"), "zap"),
                "badge": str(it.get("badge") or ""),
            }
            for idx, it in enumerate(it_raw[:6]) if isinstance(it, dict)
        ] or [
            {"title": "高效能架構", "desc": "低延遲即時處理", "icon": "zap", "badge": ""},
            {"title": "安全可靠", "desc": "完整權限與邊界防護", "icon": "shield", "badge": ""},
            {"title": "彈性擴充", "desc": "模組化插拔設計", "icon": "layers", "badge": ""},
        ]
        return {"type": "feature-grid", "heading": str(vis.get("heading") or "核心亮點總覽"), "items": items}

    if vtype == "faq-cards":
        it_raw = vis.get("items") if isinstance(vis.get("items"), list) else []
        items = [
            {"question": str(it.get("question") or "關鍵問題？"), "answer": str(it.get("answer") or narration[:36])}
            for it in it_raw[:3] if isinstance(it, dict)
        ] or [{"question": "核心痛點如何突破？", "answer": narration[:42]}]
        return {"type": "faq-cards", "heading": str(vis.get("heading") or "關鍵問答解析"), "items": items}

    if vtype == "mind-map":
        br_raw = vis.get("branches") if isinstance(vis.get("branches"), list) else []
        branches = [
            {"title": str(b.get("title") or f"分支 {idx + 1}"), "desc": str(b.get("desc") or ""), "icon": _fix_icon(b.get("icon"), "star")}
            for idx, b in enumerate(br_raw[:6]) if isinstance(b, dict)
        ]
        while len(branches) < 4:
            branches.append({"title": f"關鍵面向 {len(branches) + 1}", "desc": "", "icon": "zap"})
        return {
            "type": "mind-map",
            "centerTitle": str(vis.get("centerTitle") or "核心架構"),
            "centerSub": str(vis.get("centerSub") or ""),
            "branches": branches,
        }

    if vtype == "pyramid-layers":
        ly_raw = vis.get("layers") if isinstance(vis.get("layers"), list) else []
        layers = [
            {
                "levelLabel": str(l.get("levelLabel") or f"L{idx + 1}"),
                "title": str(l.get("title") or f"層級 {idx + 1}"),
                "desc": str(l.get("desc") or ""),
            }
            for idx, l in enumerate(ly_raw[:5]) if isinstance(l, dict)
        ] or [
            {"levelLabel": "TOP", "title": "價值應用層", "desc": "直接驅動業務決策"},
            {"levelLabel": "MID", "title": "核心引擎層", "desc": "自動化規則與調度"},
            {"levelLabel": "BASE", "title": "基礎建設層", "desc": "穩定資料與環境底座"},
        ]
        return {"type": "pyramid-layers", "heading": str(vis.get("heading") or "分層架構金字塔"), "layers": layers}

    if vtype == "funnel-flow":
        st_raw = vis.get("stages") if isinstance(vis.get("stages"), list) else []
        stages = [
            {
                "label": str(s.get("label") or f"階段 {idx + 1}"),
                "metric": str(s.get("metric") or ""),
                "desc": str(s.get("desc") or ""),
            }
            for idx, s in enumerate(st_raw[:5]) if isinstance(s, dict)
        ] or [
            {"label": "廣泛收集輸入", "metric": "100%", "desc": "匯聚多方原始素材"},
            {"label": "結構化清洗", "metric": "45%", "desc": "過濾雜訊提煉重點"},
            {"label": "精準交付成果", "metric": "100% 命中", "desc": "高品質最終輸出"},
        ]
        return {"type": "funnel-flow", "heading": str(vis.get("heading") or "價值收斂漏斗"), "stages": stages}

    if vtype == "chat-bubbles":
        m_raw = vis.get("messages") if isinstance(vis.get("messages"), list) else []
        msgs = [
            {
                "sender": "user" if str(m.get("sender")).lower() == "user" else "ai",
                "text": str(m.get("text") or narration[:36]),
                "tag": str(m.get("tag") or ""),
            }
            for m in m_raw[:4] if isinstance(m, dict)
        ] or [
            {"sender": "user", "text": "如何快速搞定這個複雜流程？", "tag": ""},
            {"sender": "ai", "text": narration[:44], "tag": "AI Assistant"},
        ]
        return {"type": "chat-bubbles", "windowTitle": str(vis.get("windowTitle") or "互動對話情境"), "messages": msgs}

    if vtype == "browser-mockup":
        c_raw = vis.get("cards") if isinstance(vis.get("cards"), list) else []
        cards = [
            {
                "label": str(c.get("label") or f"指標 {idx + 1}"),
                "value": str(c.get("value") or "OK"),
                "desc": str(c.get("desc") or ""),
                "icon": _fix_icon(c.get("icon"), "laptop"),
            }
            for idx, c in enumerate(c_raw[:3]) if isinstance(c, dict)
        ] or [
            {"label": "系統狀態", "value": "ONLINE", "desc": "即時監控中", "icon": "check"},
            {"label": "回應時間", "value": "18ms", "desc": "極速同步", "icon": "zap"},
        ]
        return {
            "type": "browser-mockup",
            "url": str(vis.get("url") or "https://app.studio.local/dashboard"),
            "pageTitle": str(vis.get("pageTitle") or narration[:22]),
            "statusBadge": str(vis.get("statusBadge") or "LIVE"),
            "cards": cards,
        }

    if vtype == "phone-mockup":
        si_raw = vis.get("screenItems") if isinstance(vis.get("screenItems"), list) else []
        sp_raw = vis.get("sidePoints") if isinstance(vis.get("sidePoints"), list) else []
        screen_items = [
            {"title": str(x.get("title") or "功能項"), "status": str(x.get("status") or "就緒"), "icon": _fix_icon(x.get("icon"), "smartphone")}
            for x in si_raw[:4] if isinstance(x, dict)
        ] or [
            {"title": "即時推播", "status": "已啟用", "icon": "zap"},
            {"title": "安全防護", "status": "保護中", "icon": "shield"},
        ]
        side_points = [
            {"title": str(p.get("title") or f"亮點 {idx + 1}"), "desc": str(p.get("desc") or "")}
            for idx, p in enumerate(sp_raw[:3]) if isinstance(p, dict)
        ] or [{"title": "行動端即時掌控", "desc": narration[:34]}]
        return {
            "type": "phone-mockup",
            "appTitle": str(vis.get("appTitle") or "行動控制台"),
            "screenSubtitle": str(vis.get("screenSubtitle") or "隨時掌握關鍵動態"),
            "screenItems": screen_items,
            "sidePoints": side_points,
        }

    if vtype == "chapter-spotlight":
        t_raw = vis.get("tags") if isinstance(vis.get("tags"), list) else []
        return {
            "type": "chapter-spotlight",
            "chapterNum": str(vis.get("chapterNum") or "01")[:6],
            "kicker": str(vis.get("kicker") or "CHAPTER FOCUS"),
            "title": str(vis.get("title") or vis.get("heading") or narration[:20]),
            "subtitle": str(vis.get("subtitle") or ""),
            "tags": [str(x) for x in t_raw[:4] if str(x).strip()],
        }

    if vtype == "split-headline":
        p_raw = vis.get("previews") if isinstance(vis.get("previews"), list) else []
        previews = [
            {"title": str(p.get("title") or f"重點 {i + 1}"), "desc": str(p.get("desc") or ""), "icon": _fix_icon(p.get("icon"), "zap")}
            for i, p in enumerate(p_raw[:4]) if isinstance(p, dict)
        ] or [{"title": "核心架構升級", "desc": narration[:24], "icon": "zap"}]
        return {
            "type": "split-headline",
            "kicker": str(vis.get("kicker") or "OVERVIEW"),
            "headline": str(vis.get("headline") or vis.get("heading") or narration[:22]),
            "subheadline": str(vis.get("subheadline") or ""),
            "previews": previews,
        }

    if vtype == "line-trend":
        pt_raw = vis.get("points") if isinstance(vis.get("points"), list) else []
        pts = []
        for i, p in enumerate(pt_raw[:8]):
            if isinstance(p, dict):
                try:
                    v = float(p.get("value", 50 + i * 15))
                except Exception:
                    v = float(50 + i * 15)
                pts.append({"label": str(p.get("label") or f"階段 {i + 1}"), "value": v, "highlight": bool(p.get("highlight", i == len(pt_raw) - 1))})
        if len(pts) < 2:
            pts = [{"label": "初期", "value": 45, "highlight": False}, {"label": "中期", "value": 72, "highlight": False}, {"label": "近期", "value": 96, "highlight": True}]
        return {"type": "line-trend", "heading": str(vis.get("heading") or "指標成長趨勢"), "unit": str(vis.get("unit") or ""), "points": pts}

    if vtype == "radar-chart":
        ax_raw = vis.get("axes") if isinstance(vis.get("axes"), list) else []
        axes = []
        for i, a in enumerate(ax_raw[:6]):
            if isinstance(a, dict):
                try:
                    sc = float(a.get("score", 88))
                except Exception:
                    sc = 88.0
                axes.append({
                    "label": str(a.get("label") or f"維度 {i + 1}"),
                    "score": sc,
                    "baseline": float(a.get("baseline", 45)) if a.get("baseline") is not None else 45.0,
                })
        while len(axes) < 4:
            axes.append({"label": f"指標 {len(axes) + 1}", "score": 90.0, "baseline": 48.0})
        return {
            "type": "radar-chart",
            "heading": str(vis.get("heading") or "多維能力雷達評估"),
            "seriesName": str(vis.get("seriesName") or "新方案"),
            "baselineName": str(vis.get("baselineName") or "傳統基準"),
            "axes": axes,
        }

    if vtype == "gauge-meter":
        try:
            gv = float(vis.get("value", 94.5))
        except Exception:
            gv = 94.5
        try:
            mv = float(vis.get("maxValue", 100))
        except Exception:
            mv = 100.0
        sm_raw = vis.get("subMetrics") if isinstance(vis.get("subMetrics"), list) else []
        subs = [{"label": str(m.get("label") or "子指標"), "value": str(m.get("value") or "98%")} for m in sm_raw[:4] if isinstance(m, dict)] or [{"label": "目標基準", "value": "90%"}]
        return {
            "type": "gauge-meter",
            "heading": str(vis.get("heading") or "核心健康度儀表"),
            "value": gv,
            "maxValue": mv,
            "unit": str(vis.get("unit") or "%"),
            "statusLabel": str(vis.get("statusLabel") or "● 狀態正常"),
            "subMetrics": subs,
        }

    if vtype == "waterfall-chart":
        st_raw = vis.get("steps") if isinstance(vis.get("steps"), list) else []
        steps = []
        for i, s in enumerate(st_raw[:6]):
            if isinstance(s, dict):
                try:
                    dl = float(s.get("delta", 50))
                except Exception:
                    dl = 50.0
                steps.append({"label": str(s.get("label") or f"項目 {i + 1}"), "delta": dl, "isTotal": bool(s.get("isTotal", i == 0))})
        if len(steps) < 2:
            steps = [{"label": "基準值", "delta": 100, "isTotal": True}, {"label": "優化減免", "delta": -45, "isTotal": False}, {"label": "最終結果", "delta": 55, "isTotal": True}]
        return {"type": "waterfall-chart", "heading": str(vis.get("heading") or "增減貢獻拆解"), "unit": str(vis.get("unit") or ""), "steps": steps}

    if vtype == "heatmap-grid":
        ch_raw = vis.get("colHeaders") if isinstance(vis.get("colHeaders"), list) else []
        cols = [str(x) for x in ch_raw[:6] if str(x).strip()] or ["維度 A", "維度 B", "維度 C"]
        r_raw = vis.get("rows") if isinstance(vis.get("rows"), list) else []
        rows = []
        for i, r in enumerate(r_raw[:5]):
            if isinstance(r, dict):
                c_vals = []
                for c in (r.get("cells") if isinstance(r.get("cells"), list) else [])[: len(cols)]:
                    try:
                        c_vals.append(float(c))
                    except Exception:
                        c_vals.append(85.0)
                while len(c_vals) < len(cols):
                    c_vals.append(88.0)
                rows.append({"rowLabel": str(r.get("rowLabel") or f"群組 {i + 1}"), "cells": c_vals})
        if not rows:
            rows = [{"rowLabel": "模組 A", "cells": [92.0] * len(cols)}, {"rowLabel": "模組 B", "cells": [84.0] * len(cols)}]
        return {"type": "heatmap-grid", "heading": str(vis.get("heading") or "矩陣熱力分布"), "colHeaders": cols, "rows": rows}

    if vtype == "quadrant-matrix":
        it_raw = vis.get("items") if isinstance(vis.get("items"), list) else []
        items = []
        for i, it in enumerate(it_raw[:7]):
            if isinstance(it, dict):
                try:
                    px, py = float(it.get("x", 75)), float(it.get("y", 75))
                except Exception:
                    px, py = 75.0, 75.0
                items.append({"label": str(it.get("label") or f"方案 {i + 1}"), "x": px, "y": py, "highlight": bool(it.get("highlight", i == len(it_raw) - 1))})
        if not items:
            items = [{"label": "傳統做法", "x": 28, "y": 32, "highlight": False}, {"label": "推薦方案", "x": 82, "y": 84, "highlight": True}]
        ql_raw = vis.get("quadrantLabels") if isinstance(vis.get("quadrantLabels"), list) else []
        ql = [str(x) for x in ql_raw[:4]]
        while len(ql) < 4:
            ql.append(["策略投資區", "黃金優先象限", "觀察評估區", "快速迭代區"][len(ql)])
        return {
            "type": "quadrant-matrix",
            "heading": str(vis.get("heading") or "象限評估矩陣"),
            "xAxisLeft": str(vis.get("xAxisLeft") or "成本高"),
            "xAxisRight": str(vis.get("xAxisRight") or "速度快"),
            "yAxisBottom": str(vis.get("yAxisBottom") or "效益低"),
            "yAxisTop": str(vis.get("yAxisTop") or "價值高"),
            "quadrantLabels": ql,
            "items": items,
        }

    if vtype == "pros-cons":
        pr = vis.get("pros") if isinstance(vis.get("pros"), list) else []
        cn = vis.get("cons") if isinstance(vis.get("cons"), list) else []
        return {
            "type": "pros-cons",
            "heading": str(vis.get("heading") or "優劣勢權衡評估"),
            "prosTitle": str(vis.get("prosTitle") or "核心優勢 (Pros)"),
            "pros": [str(x) for x in pr[:4] if str(x).strip()] or ["部署快速且高彈性"],
            "consTitle": str(vis.get("consTitle") or "潛在限制 (Cons)"),
            "cons": [str(x) for x in cn[:4] if str(x).strip()] or ["需建立標準作業規範"],
            "verdict": str(vis.get("verdict") or ""),
        }

    if vtype == "three-tier-cards":
        t_raw = vis.get("tiers") if isinstance(vis.get("tiers"), list) else []
        tiers = []
        for i, t in enumerate(t_raw[:3]):
            if isinstance(t, dict):
                pts = [str(x) for x in (t.get("points") if isinstance(t.get("points"), list) else [])[:4] if str(x).strip()] or ["完整核心支援"]
                tiers.append({
                    "tag": str(t.get("tag") or f"TIER {i + 1}"),
                    "title": str(t.get("title") or f"方案 {i + 1}"),
                    "metric": str(t.get("metric") or "標準"),
                    "points": pts,
                    "featured": bool(t.get("featured", i == 1)),
                })
        if not tiers:
            tiers = [
                {"tag": "BASIC", "title": "輕量版", "metric": "單機", "points": ["快速啟用"], "featured": False},
                {"tag": "PRO", "title": "主力版", "metric": "團隊", "points": ["自動化整合", "即時告警"], "featured": True},
                {"tag": "MAX", "title": "旗艦版", "metric": "全廠", "points": ["高可用備援"], "featured": False},
            ]
        return {"type": "three-tier-cards", "heading": str(vis.get("heading") or "三階方案比較"), "tiers": tiers}

    if vtype == "swimlane-board":
        ln_raw = vis.get("lanes") if isinstance(vis.get("lanes"), list) else []
        lanes = []
        for i, ln in enumerate(ln_raw[:4]):
            if isinstance(ln, dict):
                st = [str(x) for x in (ln.get("steps") if isinstance(ln.get("steps"), list) else [])[:4] if str(x).strip()] or ["執行任務交接"]
                lanes.append({"actor": str(ln.get("actor") or f"角色 {i + 1}"), "icon": _fix_icon(ln.get("icon"), "layers"), "steps": st})
        if not lanes:
            lanes = [{"actor": "前端介面", "icon": "laptop", "steps": ["發起請求"]}, {"actor": "後端引擎", "icon": "cpu", "steps": ["驗證並處理結果"]}]
        return {"type": "swimlane-board", "heading": str(vis.get("heading") or "跨角色協作泳道"), "lanes": lanes}

    if vtype == "loop-flywheel":
        nd_raw = vis.get("nodes") if isinstance(vis.get("nodes"), list) else []
        nodes = [
            {"title": str(n.get("title") or f"環節 {i + 1}"), "desc": str(n.get("desc") or ""), "icon": _fix_icon(n.get("icon"), "zap")}
            for i, n in enumerate(nd_raw[:5]) if isinstance(n, dict)
        ]
        while len(nodes) < 3:
            nodes.append({"title": f"循環步驟 {len(nodes) + 1}", "desc": "持續強化回饋", "icon": "star"})
        return {"type": "loop-flywheel", "centerTitle": str(vis.get("centerTitle") or "正向飛輪"), "centerSub": str(vis.get("centerSub") or ""), "nodes": nodes}

    if vtype == "kanban-board":
        col_raw = vis.get("columns") if isinstance(vis.get("columns"), list) else []
        cols = []
        for i, c in enumerate(col_raw[:3]):
            if isinstance(c, dict):
                cd_raw = c.get("cards") if isinstance(c.get("cards"), list) else []
                cards = [
                    {"title": str(cd.get("title") or "任務項目"), "tag": str(cd.get("tag") or "TASK"), "highlight": bool(cd.get("highlight", i == 1))}
                    for cd in cd_raw[:3] if isinstance(cd, dict)
                ] or [{"title": "工作項目", "tag": "ITEM", "highlight": i == 1}]
                cols.append({"title": str(c.get("title") or f"階段 {i + 1}"), "badge": str(c.get("badge") or ""), "cards": cards})
        if not cols:
            cols = [
                {"title": "待處理", "badge": "2", "cards": [{"title": "佇列任務", "tag": "QUEUE", "highlight": False}]},
                {"title": "進行中 WIP", "badge": "ACTIVE", "cards": [{"title": narration[:16], "tag": "WIP", "highlight": True}]},
                {"title": "已完成", "badge": "DONE", "cards": [{"title": "已歸檔項目", "tag": "OK", "highlight": False}]},
            ]
        return {"type": "kanban-board", "heading": str(vis.get("heading") or "任務流量看板"), "columns": cols}

    if vtype == "state-machine":
        st_raw = vis.get("states") if isinstance(vis.get("states"), list) else []
        states = []
        for i, s in enumerate(st_raw[:4]):
            if isinstance(s, dict):
                kd = str(s.get("kind") or "active")
                if kd not in ("initial", "active", "warning", "done"):
                    kd = "active"
                states.append({"name": str(s.get("name") or f"狀態 {i + 1}"), "desc": str(s.get("desc") or ""), "kind": kd})
        if len(states) < 2:
            states = [{"name": "待命", "desc": "等待事件", "kind": "initial"}, {"name": "執行中", "desc": "處理邏輯", "kind": "active"}, {"name": "完成", "desc": "寫入狀態", "kind": "done"}]
        tr_raw = vis.get("transitions") if isinstance(vis.get("transitions"), list) else []
        trs = []
        for t in tr_raw[:4]:
            if isinstance(t, dict):
                trs.append({"fromIndex": int(t.get("fromIndex", 0)), "toIndex": int(t.get("toIndex", 1)), "guard": str(t.get("guard") or "條件滿足")})
        return {"type": "state-machine", "heading": str(vis.get("heading") or "狀態機轉換護欄"), "states": states, "transitions": trs}

    if vtype == "api-endpoint":
        rq = vis.get("requestLines") if isinstance(vis.get("requestLines"), list) else []
        rp = vis.get("responseLines") if isinstance(vis.get("responseLines"), list) else []
        return {
            "type": "api-endpoint",
            "method": str(vis.get("method") or "POST")[:8],
            "endpoint": str(vis.get("endpoint") or "/api/v1/action"),
            "statusText": str(vis.get("statusText") or "200 OK"),
            "latency": str(vis.get("latency") or "15ms"),
            "requestLines": [str(x) for x in rq[:8]] or ["{", '  "query": "status"', "}"],
            "responseLines": [str(x) for x in rp[:8]] or ["{", '  "ok": true', "}"],
        }

    if vtype == "db-schema":
        tb_raw = vis.get("tables") if isinstance(vis.get("tables"), list) else []
        tables = []
        for i, tb in enumerate(tb_raw[:3]):
            if isinstance(tb, dict):
                f_raw = tb.get("fields") if isinstance(tb.get("fields"), list) else []
                fields = []
                for f in f_raw[:5]:
                    if isinstance(f, dict):
                        kk = str(f.get("keyKind") or "NONE").upper()
                        if kk not in ("PK", "FK", "NONE"):
                            kk = "NONE"
                        fields.append({"name": str(f.get("name") or "id"), "dataType": str(f.get("dataType") or "VARCHAR"), "keyKind": kk})
                if not fields:
                    fields = [{"name": "id", "dataType": "UUID", "keyKind": "PK"}]
                tables.append({"tableName": str(tb.get("tableName") or f"table_{i + 1}"), "fields": fields})
        if len(tables) < 2:
            tables = [
                {"tableName": "records", "fields": [{"name": "id", "dataType": "UUID", "keyKind": "PK"}]},
                {"tableName": "events", "fields": [{"name": "record_id", "dataType": "UUID", "keyKind": "FK"}]},
            ]
        return {"type": "db-schema", "heading": str(vis.get("heading") or "資料表關聯結構"), "relationLabel": str(vis.get("relationLabel") or "1 : N 關聯"), "tables": tables}

    if vtype == "architecture-layers":
        ly_raw = vis.get("layers") if isinstance(vis.get("layers"), list) else []
        layers = []
        for i, ly in enumerate(ly_raw[:4]):
            if isinstance(ly, dict):
                mods = [str(x) for x in (ly.get("modules") if isinstance(ly.get("modules"), list) else [])[:4] if str(x).strip()] or ["核心服務模組"]
                layers.append({
                    "layerName": str(ly.get("layerName") or f"架構層 {i + 1}"),
                    "badge": str(ly.get("badge") or f"L{i + 1}"),
                    "modules": mods,
                    "highlight": bool(ly.get("highlight", i == 1)),
                })
        if not layers:
            layers = [
                {"layerName": "展示應用層", "badge": "UI", "modules": ["戰情看板", "通知中心"], "highlight": False},
                {"layerName": "核心引擎層", "badge": "CORE", "modules": ["規則調度", "權限控管"], "highlight": True},
            ]
        return {"type": "architecture-layers", "heading": str(vis.get("heading") or "系統分層架構"), "layers": layers}

    if vtype == "log-stream":
        lg_raw = vis.get("logs") if isinstance(vis.get("logs"), list) else []
        logs = []
        for lg in lg_raw[:5]:
            if isinstance(lg, dict):
                lv = str(lg.get("level") or "INFO").upper()
                if lv not in ("INFO", "WARN", "ERROR", "OK"):
                    lv = "INFO"
                logs.append({"time": str(lg.get("time") or "09:00:00"), "level": lv, "message": str(lg.get("message") or narration[:28])})
        if not logs:
            logs = [{"time": "09:00:01", "level": "INFO", "message": "監控服務已就緒"}, {"time": "09:00:03", "level": "OK", "message": narration[:30]}]
        return {"type": "log-stream", "windowTitle": str(vis.get("windowTitle") or "system-monitor.log"), "summaryBadge": str(vis.get("summaryBadge") or "LIVE"), "logs": logs}

    if vtype == "fishbone-cause":
        cat_raw = vis.get("categories") if isinstance(vis.get("categories"), list) else []
        cats = []
        for i, c in enumerate(cat_raw[:4]):
            if isinstance(c, dict):
                cs = [str(x) for x in (c.get("causes") if isinstance(c.get("causes"), list) else [])[:2] if str(x).strip()] or ["潛在影響因子"]
                cats.append({"name": str(c.get("name") or f"面向 {i + 1}"), "causes": cs, "icon": _fix_icon(c.get("icon"), "alert")})
        if len(cats) < 2:
            cats = [{"name": "架構面", "causes": ["資源競爭鎖定"], "icon": "layers"}, {"name": "流程面", "causes": ["缺乏自動重試"], "icon": "wrench"}]
        return {"type": "fishbone-cause", "effectTitle": str(vis.get("effectTitle") or vis.get("heading") or narration[:18]), "categories": cats}

    if vtype == "venn-diagram":
        lc = vis.get("leftCircle") if isinstance(vis.get("leftCircle"), dict) else {}
        rc = vis.get("rightCircle") if isinstance(vis.get("rightCircle"), dict) else {}
        return {
            "type": "venn-diagram",
            "heading": str(vis.get("heading") or "關鍵能力交集"),
            "leftCircle": {
                "title": str(lc.get("title") or "領域專業"),
                "points": [str(x) for x in (lc.get("points") if isinstance(lc.get("points"), list) else [])[:3] if str(x).strip()] or ["實務規則經驗"],
            },
            "rightCircle": {
                "title": str(rc.get("title") or "自動化技術"),
                "points": [str(x) for x in (rc.get("points") if isinstance(rc.get("points"), list) else [])[:3] if str(x).strip()] or ["高速運算管線"],
            },
            "overlapTitle": str(vis.get("overlapTitle") or "最佳綜效核心"),
            "overlapDesc": str(vis.get("overlapDesc") or ""),
        }

    if vtype == "org-tree":
        kn_raw = vis.get("childrenNodes") if isinstance(vis.get("childrenNodes"), list) else []
        kids = []
        for i, k in enumerate(kn_raw[:4]):
            if isinstance(k, dict):
                its = [str(x) for x in (k.get("items") if isinstance(k.get("items"), list) else [])[:3] if str(x).strip()] or ["核心任務"]
                kids.append({
                    "title": str(k.get("title") or f"子模組 {i + 1}"),
                    "sub": str(k.get("sub") or ""),
                    "items": its,
                    "highlight": bool(k.get("highlight", i == 1)),
                })
        if not kids:
            kids = [{"title": "輸入模組", "sub": "Input", "items": ["資料校驗"], "highlight": False}, {"title": "處理核心", "sub": "Core", "items": ["規則運算"], "highlight": True}]
        return {"type": "org-tree", "rootTitle": str(vis.get("rootTitle") or vis.get("heading") or narration[:16]), "rootSub": str(vis.get("rootSub") or ""), "childrenNodes": kids}

    if vtype == "sankey-flow":
        fl_raw = vis.get("flows") if isinstance(vis.get("flows"), list) else []
        flows = []
        for i, fl in enumerate(fl_raw[:4]):
            if isinstance(fl, dict):
                try:
                    wt = float(fl.get("weight", 50))
                except Exception:
                    wt = 50.0
                flows.append({
                    "targetTitle": str(fl.get("targetTitle") or f"去向 {i + 1}"),
                    "amountLabel": str(fl.get("amountLabel") or f"{int(wt)}%"),
                    "weight": wt,
                    "highlight": bool(fl.get("highlight", i == 0)),
                })
        if len(flows) < 2:
            flows = [{"targetTitle": "自動化處理", "amountLabel": "75%", "weight": 75, "highlight": True}, {"targetTitle": "人工覆核", "amountLabel": "25%", "weight": 25, "highlight": False}]
        return {
            "type": "sankey-flow",
            "heading": str(vis.get("heading") or "資源分流比例"),
            "sourceTitle": str(vis.get("sourceTitle") or "總輸入量"),
            "sourceTotal": str(vis.get("sourceTotal") or "100%"),
            "flows": flows,
        }

    if vtype == "warning-pitfall":
        return {
            "type": "warning-pitfall",
            "heading": str(vis.get("heading") or "常見誤區與最佳實踐"),
            "pitfallTitle": str(vis.get("pitfallTitle") or "常見錯誤做法"),
            "pitfallDesc": str(vis.get("pitfallDesc") or "容易造成系統負載飆高或維護困難"),
            "fixTitle": str(vis.get("fixTitle") or "推薦正確解法"),
            "fixDesc": str(vis.get("fixDesc") or narration[:40]),
            "tipBadge": str(vis.get("tipBadge") or "BEST PRACTICE"),
        }

    if vtype == "key-takeaways":
        tk_raw = vis.get("takeaways") if isinstance(vis.get("takeaways"), list) else []
        tks = [
            {"title": str(t.get("title") or f"關鍵重點 {i + 1}"), "desc": str(t.get("desc") or "")}
            for i, t in enumerate(tk_raw[:4]) if isinstance(t, dict)
        ] or [{"title": "核心重點總結", "desc": narration[:34]}]
        return {"type": "key-takeaways", "heading": str(vis.get("heading") or "核心重點回顧"), "badge": str(vis.get("badge") or "KEY TAKEAWAYS"), "takeaways": tks}

    if vtype == "notification-feed":
        nt_raw = vis.get("notifications") if isinstance(vis.get("notifications"), list) else []
        nts = [
            {
                "time": str(n.get("time") or "剛剛"),
                "title": str(n.get("title") or "系統推播通知"),
                "body": str(n.get("body") or ""),
                "urgent": bool(n.get("urgent", idx == 0)),
                "icon": _fix_icon(n.get("icon"), "alert" if idx == 0 else "check"),
            }
            for idx, n in enumerate(nt_raw[:4]) if isinstance(n, dict)
        ] or [{"time": "剛剛", "title": "即時告警通知", "body": narration[:32], "urgent": True, "icon": "alert"}]
        return {"type": "notification-feed", "heading": str(vis.get("heading") or "即時事件推播中心"), "channelLabel": str(vis.get("channelLabel") or "LIVE FEED"), "notifications": nts}

    extra_sanitized = sanitize_extra_visual(vtype, vis, narration, _fix_icon)
    if extra_sanitized is not None:
        return extra_sanitized

    return {
        "type": "prompt-template",
        "windowTitle": "核心觀點解析",
        "headerBadge": "INSIGHT",
        "rules": [{"tag": "核心重點", "desc": narration[:36], "icon": "star"}],
    }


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
        except Exception:
            pass

        ollama_root = re.sub(r"/v1$", "", base)
        try:
            r2 = await client.get(f"{ollama_root}/api/tags")
            if r2.status_code == 200:
                models = r2.json().get("models") or []
                return [str(m.get("name")) for m in models if m.get("name")]
        except Exception:
            pass

    return []


def _resolve_innolux_platform(model: str) -> str:
    clean = (model or "").strip()
    if clean in INNOLUX_MODEL_PLATFORM:
        return INNOLUX_MODEL_PLATFORM[clean]
    if clean.lower().startswith("gemini"):
        return "google"
    return "azure"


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
    image_blocks: list[dict[str, Any]] = []
    for p in multimodal_paths or []:
        if not os.path.exists(p) or os.path.getsize(p) > 10 * 1024 * 1024:
            continue
        mime, _ = mimetypes.guess_type(p)
        if mime and mime.startswith("image/"):
            with open(p, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            image_blocks.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})

    attempts: list[dict[str, Any]] = []
    if image_blocks:
        attempts.append({
            "model": clean_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": [*image_blocks, {"type": "text", "text": user_prompt}]},
            ],
        })
    attempts.append({
        "model": clean_model,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    })
    attempts.append({
        "model": clean_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    })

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
    raise RuntimeError(f"INNOLUX API (Azure / {clean_model}) 呼叫失敗: {last_err}")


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

    image_blocks: list[dict[str, Any]] = []
    for p in multimodal_paths or []:
        if not os.path.exists(p) or os.path.getsize(p) > 10 * 1024 * 1024:
            continue
        mime, _ = mimetypes.guess_type(p)
        if mime and mime.startswith("image/"):
            with open(p, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            image_blocks.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})

    async with httpx.AsyncClient(timeout=360.0) as client:
        attempts: list[dict[str, Any]] = []
        if image_blocks:
            attempts.append({
                "model": model.strip(),
                "temperature": 0.45,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": [*image_blocks, {"type": "text", "text": user_prompt}]},
                ],
            })
        attempts.append({
            "model": model.strip(),
            "temperature": 0.45,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        })
        attempts.append({
            "model": model.strip(),
            "temperature": 0.45,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        })

        last_err = ""
        for payload in attempts:
            try:
                resp = await client.post(f"{base}/chat/completions", headers=headers, json=payload)
                if resp.status_code >= 400:
                    last_err = f"HTTP {resp.status_code}: {resp.text[:280]}"
                    continue
                msg = ((resp.json().get("choices") or [{}])[0].get("message") or {}).get("content", "")
                if isinstance(msg, str) and msg.strip():
                    return msg
            except Exception as exc:
                last_err = str(exc)
        raise RuntimeError(f"呼叫模型端點失敗 ({base}): {last_err}")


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
7. **單集嚴格不重複**：90 幕以內每一幕必須選擇不同的 `visualType`。`custom-svg` 僅在無合適標準積木或使用者明確要求原創插畫時才選用。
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
    return (
        "你是台灣頂尖的 2D 動態圖解資料結構工程師（兩階段生成 — Pass 2：精準填寫 visual JSON 欄位）。\n"
        "請根據 Pass 1 規劃好的劇本分鏡，為每一幕填入嚴格符合下方指定 `type` 規格的完整 `visual` 物件。\n"
        "請輸出純 JSON 物件（不要加 Markdown 外框），保留 Pass 1 的 `title`、`narration`、`subtitleLines`、`highlights`、`chapter`、`sfx`、`transition`，\n"
        "並將每幕的 `visualType` + `visualBrief` 展開為完整的 `visual` 物件。\n"
        "注意：`icon` 僅能使用 `star`, `wrench`, `shield`, `terminal`, `folder`, `cpu`, `zap`, `globe`, `smartphone`, `laptop`, `alert`, `check`, `x`, `bot`, `layers`, `lock`, `unlock`, `code`, `git`, `thumbs-up`, `help`, `file`, `image`, `wand`, `type`。\n\n"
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
        except Exception:
            # Pass 2 失敗時自動降級：沿用 Pass 1 規劃並透過 extract_and_sanitize_script 無損補齊
            pass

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

    subset_sys = (
        "你是台灣頂尖的 2D 動態圖解科技解說影片導演與編劇。\n"
        "請依據使用者的修改指令調整劇本，輸出純 JSON 物件（全程繁體中文台灣用語，保留未被要求改動的分鏡，同一集內 visual.type 不可重複；每條 subtitleLines 控制在自然單行 18～28 字內，不折行也不切出過碎短句，且 narration／subtitleLines 嚴禁使用分號 ； 或 ;）。"
        f"{media_hint}\n\n"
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
) -> dict[str, Any]:
    """根據使用者輸入的一句話或圖片，結合前後幕脈絡生成單一分鏡草稿（含 narration、subtitleLines、highlights、sfx、visual）"""
    used_set = set(used_types or [])
    candidate_types = [
        t for t in ALLOWED_VISUAL_TYPES
        if t not in used_set and t != "custom-svg"
    ]
    if available_media or multimodal_paths:
        for img_t in (
            "image-split",
            "image-spotlight",
            "image-sequence-steps",
            "image-callout-pins",
            "image-cursor-walkthrough",
        ):
            if img_t not in candidate_types:
                candidate_types.insert(0, img_t)
            else:
                candidate_types.remove(img_t)
                candidate_types.insert(0, img_t)

    # 取精選代表積木給 LLM（避免一次塞入 90+ 個完整 schema）
    focus_types = candidate_types[:20]
    media_block = ""
    if available_media:
        media_block = (
            "\n【可用的影片內嵌圖片路徑（請優先選用 `image-cursor-walkthrough`、`image-callout-pins`、`image-sequence-steps`、`image-spotlight` 或 `image-split` 並將 `imagePath` 設為以下路徑）】：\n"
            + "\n".join(f"- `{m}`" for m in available_media)
        )

    sys_p = (
        "你是台灣頂尖的 2D 動態圖解科技解說影片導演與編劇。\n"
        "請根據使用者想補充的內容（與附加圖片），產出一幕可直接插入影片的單一分鏡 JSON（純 JSON 物件，不要加 Markdown 外框）。\n"
        "規範：\n"
        "1. 全程使用繁體中文（台灣用語），`narration` 長度約 18～45 字，語氣自然銜接前後幕。\n"
        "2. `subtitleLines` 為 `narration` 的逐字切分（每行約 16～26 字），`narration` 與 `subtitleLines` 嚴禁使用分號（`；` 或 `;`）。\n"
        "3. `highlights` 挑選 2～3 個關鍵詞；`sfx` 從 `whoosh`, `pop`, `click`, `chime` 挑一。\n"
        "4. `visual` 必須從下方規格挑一種最適合的 `type` 並填滿所需欄位。\n"
        "輸出格式：\n"
        '{ "narration": "...", "subtitleLines": ["..."], "highlights": ["..."], "sfx": "pop", "visual": { "type": "...", ... } }\n\n'
        f"{build_subset_schema_catalog(focus_types, VISUAL_SPECS_CATALOG)}"
    )

    usr_p = (
        f"影片主題：{episode_title}\n"
        f"上一幕旁白：{prev_narration.strip() or '（此為片頭第一幕）'}\n"
        f"下一幕旁白：{next_narration.strip() or '（此為片尾最後一幕）'}\n"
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
        # Antigravity 模式下以本機 CLI 同步生成
        full_cli_prompt = f"{sys_p}\n\n{usr_p}"
        def _run_fast_cli() -> str:
            for cmd_bin in (
                ["gemini.cmd" if os.name == "nt" else "gemini", "-p", full_cli_prompt],
                ["claude.cmd" if os.name == "nt" else "claude", "-p", full_cli_prompt],
            ):
                try:
                    proc = subprocess.run(
                        cmd_bin,
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        errors="replace",
                        timeout=45,
                    )
                    out = (proc.stdout or "").strip()
                    if proc.returncode == 0 and "{" in out:
                        return out
                except Exception:
                    continue
            return ""
        raw = await asyncio.to_thread(_run_fast_cli)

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
    if available_media and not raw_vis.get("type"):
        raw_vis = {
            "type": "image-spotlight",
            "heading": prompt_text.strip()[:18] or "圖片重點解析",
            "imagePath": available_media[0],
            "focuses": [{"label": "重點區域", "desc": narration[:28], "x": 20, "y": 20, "width": 40, "height": 40}],
        }
    visual = _sanitize_visual(raw_vis, narration)
    if available_media and visual.get("type") in (
        "image-spotlight",
        "image-split",
        "image-cursor-walkthrough",
        "image-callout-pins",
    ):
        if visual.get("imagePath") not in available_media:
            visual["imagePath"] = available_media[0]

    return {
        "narration": narration,
        "subtitleLines": sub_lines,
        "highlights": highlights,
        "sfx": sfx,
        "visual": visual,
    }


async def regenerate_single_beat_visual(
    ai_cfg: dict[str, Any],
    target_type: str,
    narration: str,
    episode_title: str = "",
) -> dict[str, Any]:
    """針對單一分鏡的口播台詞，請 AI 重新量身撰寫指定 target_type 的 visual JSON 物件"""
    if target_type not in ALLOWED_VISUAL_TYPES:
        raise ValueError(f"不支援的視覺積木類型: {target_type}")

    target_schema = build_subset_schema_catalog([target_type], VISUAL_SPECS_CATALOG)
    sys_p = (
        "你是台灣繁體中文 2D 動態圖解設計師。請根據使用者提供的單幕口播台詞，"
        f"產出嚴格符合 `{target_type}` 規格的單一 JSON 物件（直接輸出 `visual` 物件本身，不要包外層 markdown，全程繁體中文台灣用語）。\n\n"
        f"{target_schema}"
    )
    usr_p = (
        f"影片主題：{episode_title}\n"
        f"本幕口播台詞：「{narration}」\n"
        f"指定視覺積木 `type`：`{target_type}`\n"
        f"請直接輸出 `{{\"type\": \"{target_type}\", ...}}` 完整 JSON："
    )

    provider = ai_cfg.get("provider", "antigravity")
    raw = ""

    if provider in ("innolux", "gemini"):
        raw = await _call_innolux_llm(
            api_key=ai_cfg.get("innoluxApiKey", ""),
            model=ai_cfg.get("innoluxModel", "gemini-3-flash-preview"),
            user_prompt=usr_p,
            system_prompt=sys_p,
        )
    elif provider == "openai_compat":
        raw = await _call_openai_compatible(
            base_url=ai_cfg.get("openaiBaseUrl", "https://api.openai.com/v1"),
            api_key=ai_cfg.get("openaiApiKey", ""),
            model=ai_cfg.get("openaiModel", "gpt-4o-mini"),
            user_prompt=usr_p,
            system_prompt=sys_p,
        )
    elif provider == "local":
        raw = await _call_openai_compatible(
            base_url=ai_cfg.get("localBaseUrl", "http://127.0.0.1:11434/v1"),
            api_key=ai_cfg.get("localApiKey", "ollama"),
            model=ai_cfg.get("localModel", "qwen2.5:14b"),
            user_prompt=usr_p,
            system_prompt=sys_p,
        )
    else:
        # Antigravity 模式下，單幕快速重寫優先呼叫本機免 Key 的 gemini CLI / claude CLI 同步秒回
        full_cli_prompt = f"{sys_p}\n\n{usr_p}"

        def _run_fast_cli() -> str:
            for cmd_bin in (
                ["gemini.cmd" if os.name == "nt" else "gemini", "-p", full_cli_prompt],
                ["claude.cmd" if os.name == "nt" else "claude", "-p", full_cli_prompt],
            ):
                try:
                    proc = subprocess.run(
                        cmd_bin,
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        errors="replace",
                        timeout=45,
                    )
                    out = (proc.stdout or "").strip()
                    if proc.returncode == 0 and "{" in out:
                        return out
                except Exception:
                    continue
            return ""

        raw = await asyncio.to_thread(_run_fast_cli)
        if not raw:
            return convert_visual_dict({}, target_type, narration)

    parsed = _parse_json_object_loose(raw)
    if "visual" in parsed and isinstance(parsed["visual"], dict):
        parsed = parsed["visual"]
    parsed["type"] = target_type
    return _sanitize_visual(parsed, narration)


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
