"""
80+1 視覺積木擴充註冊表、分層索引表（供 Two-Pass Pass 1 使用）、
新增 29 種積木之校驗／轉換器與 custom-svg 安全淨化器。
"""

from __future__ import annotations

import re
from typing import Any

EXTRA_STANDARD_TYPES: list[str] = [
    # 1. 開場與破題 (+5)
    "command-palette-hook", "terminal-error-hook", "kinetic-metric-hook",
    "kinetic-word-stack", "bento-teaser-hook",
    # 2. 對比與決策 (+4)
    "slider-spectrum", "tradeoff-triangle", "matrix-feature-map", "versus-scoreboard",
    # 3. 流程、看板與狀態 (+4)
    "cicd-pipeline", "branch-merge-flow", "retry-backoff-loop", "event-bus-stream",
    # 4. 數據與趨勢看板 (+4)
    "flamegraph-profile", "cohort-retention", "sparkline-kpi-strip", "latency-percentile",
    # 5. 系統、API 與日誌 (+4)
    "json-payload-inspector", "dns-tls-handshake", "memory-heap-layout", "docker-compose-stack",
    # 6. 重點、踩坑與問答 (+3)
    "myth-vs-reality", "tldr-banner", "glossary-cards",
    # 7. 結構與根因拆解 (+2)
    "dependency-chord", "layer-onion-rings",
    # 8. 互動裝置與推播 (+2)
    "ide-inline-diff", "toast-alert-stack",
    # 9. 圖片動畫與錄影解說 (+6)
    "image-spotlight", "image-split", "image-cursor-walkthrough", "image-callout-pins", "image-sequence-steps", "video-clip",
    # 10. 文字動態與字體排印 (+5)
    "kinetic-text", "big-word-impact", "typewriter-highlight", "glitch-alert-text", "floating-word-cloud",
]

CUSTOM_ESCAPE_TYPES: set[str] = {"custom-svg"}

EXTRA_SEMANTIC_SIBLINGS: dict[str, list[str]] = {
    "command-palette-hook": ["terminal-error-hook", "bento-teaser-hook", "hero-orbit", "split-headline"],
    "terminal-error-hook": ["command-palette-hook", "warning-pitfall", "log-stream", "kinetic-word-stack"],
    "kinetic-metric-hook": ["stat-counter", "gauge-meter", "kinetic-word-stack", "hero-orbit"],
    "kinetic-word-stack": ["kinetic-metric-hook", "tldr-banner", "quote-callout", "chapter-spotlight"],
    "bento-teaser-hook": ["split-headline", "hero-orbit", "feature-grid", "chapter-spotlight"],
    "slider-spectrum": ["quadrant-matrix", "comparison-split", "tradeoff-triangle", "before-after"],
    "tradeoff-triangle": ["quadrant-matrix", "venn-diagram", "pros-cons", "slider-spectrum"],
    "matrix-feature-map": ["checklist-table", "versus-scoreboard", "heatmap-grid", "three-tier-cards"],
    "versus-scoreboard": ["comparison-split", "matrix-feature-map", "bar-chart", "pros-cons"],
    "cicd-pipeline": ["step-pipeline", "state-machine", "swimlane-board", "branch-merge-flow"],
    "branch-merge-flow": ["cicd-pipeline", "milestone-timeline", "sequence-diagram", "step-pipeline"],
    "retry-backoff-loop": ["loop-flywheel", "state-machine", "step-pipeline", "latency-percentile"],
    "event-bus-stream": ["topology-flow", "sankey-flow", "swimlane-board", "sequence-diagram"],
    "flamegraph-profile": ["waterfall-chart", "latency-percentile", "bar-chart", "log-stream"],
    "cohort-retention": ["heatmap-grid", "line-trend", "bar-chart", "sparkline-kpi-strip"],
    "sparkline-kpi-strip": ["stat-counter", "line-trend", "gauge-meter", "bar-chart"],
    "latency-percentile": ["bar-chart", "flamegraph-profile", "gauge-meter", "line-trend"],
    "json-payload-inspector": ["api-endpoint", "code-diff", "db-schema", "log-stream"],
    "dns-tls-handshake": ["sequence-diagram", "topology-flow", "latency-percentile", "step-pipeline"],
    "memory-heap-layout": ["architecture-layers", "pyramid-layers", "bar-chart", "layer-onion-rings"],
    "docker-compose-stack": ["architecture-layers", "topology-flow", "org-tree", "sandbox-diagram"],
    "myth-vs-reality": ["warning-pitfall", "before-after", "comparison-split", "faq-cards"],
    "tldr-banner": ["quote-callout", "chapter-spotlight", "key-takeaways", "kinetic-word-stack"],
    "glossary-cards": ["faq-cards", "feature-grid", "key-takeaways", "prompt-template"],
    "dependency-chord": ["topology-flow", "org-tree", "mind-map", "layer-onion-rings"],
    "layer-onion-rings": ["architecture-layers", "pyramid-layers", "memory-heap-layout", "venn-diagram"],
    "ide-inline-diff": ["code-diff", "browser-mockup", "system-prompt", "chat-bubbles"],
    "toast-alert-stack": ["notification-feed", "log-stream", "phone-mockup", "warning-pitfall"],
    "image-spotlight": ["image-cursor-walkthrough", "image-callout-pins", "image-split", "browser-mockup"],
    "image-split": ["image-callout-pins", "image-spotlight", "feature-grid", "split-headline"],
    "image-cursor-walkthrough": ["image-spotlight", "image-sequence-steps", "image-callout-pins", "browser-mockup"],
    "image-callout-pins": ["image-split", "image-spotlight", "image-cursor-walkthrough", "feature-grid"],
    "image-sequence-steps": ["image-cursor-walkthrough", "step-pipeline", "image-spotlight", "milestone-timeline"],
    "video-clip": ["image-cursor-walkthrough", "image-sequence-steps", "image-spotlight", "browser-mockup"],
    "kinetic-text": ["big-word-impact", "typewriter-highlight", "tldr-banner", "kinetic-word-stack"],
    "big-word-impact": ["kinetic-text", "kinetic-metric-hook", "tldr-banner", "chapter-spotlight"],
    "typewriter-highlight": ["quote-callout", "kinetic-text", "tldr-banner", "key-takeaways"],
    "glitch-alert-text": ["warning-pitfall", "terminal-error-hook", "kinetic-text", "myth-vs-reality"],
    "floating-word-cloud": ["kinetic-word-stack", "feature-grid", "mind-map", "bento-teaser-hook"],
}

# Pass 1 專用：精簡 8 大分類索引表（僅列 type + 一句話用途，避免 81 個完整 schema 稀釋注意力）
VISUAL_INDEX_TABLE = """【80+1 視覺積木 8 大分類索引表（Pass 1 選角用）】
1. 開場與破題 (9):
   - `command-palette-hook`: 指令面板喚醒開場（CLI/快捷鍵/AI 技能首選）
   - `terminal-error-hook`: 終端機紅色報錯＋解法膠囊開場（除錯/踩坑/資安首選）
   - `kinetic-metric-hook`: 巨型跳動數據＋發光環開場（效能/成本優化首選）
   - `kinetic-word-stack`: 痛點詞彙快閃堆疊＋亮色主張定格（快節奏痛點破冰首選）
   - `bento-teaser-hook`: 不對稱多格縮圖預告開場（大型功能總覽/多章節首選）
   - `hero-orbit`: 星軌四芒星開場（完整架構總覽）
   - `chapter-spotlight`: 巨型章節編號聚光燈（大字留白轉場）
   - `split-headline`: 雙欄大字破題＋右側搶先看（大字留白）
   - `quote-callout`: 巨型引號金句卡（大字留白/結尾昇華）
2. 對比與決策 (11):
   - `slider-spectrum`: 連續光譜定位軸
   - `tradeoff-triangle`: 不可能三角取捨圖（CAP/工程權衡）
   - `matrix-feature-map`: 多維功能打勾矩陣
   - `versus-scoreboard`: 多回合 PK 計分板
   - `comparison-split`: 左右雙卡 PK 對比
   - `before-after`: 改造前後對照卡
   - `mode-toggle`: 滑動開關模式切換
   - `checklist-table`: 多維度左右對照表
   - `quadrant-matrix`: 2x2 象限矩陣
   - `pros-cons`: 優缺點雙欄權衡卡
   - `three-tier-cards`: 三欄分級方案卡片
3. 流程、看板與狀態 (12):
   - `cicd-pipeline`: 自動化 CI/CD 管線＋品質門檻
   - `branch-merge-flow`: Git 分支與合併動線
   - `retry-backoff-loop`: 指數退避重試迴圈
   - `event-bus-stream`: 發布／訂閱事件匯流排
   - `step-pipeline`: 橫向步驟流水線
   - `milestone-timeline`: 演進時間軸里程碑
   - `topology-flow`: 左中右資料流拓撲
   - `funnel-flow`: 漏斗收斂圖
   - `swimlane-board`: 跨角色泳道交接
   - `loop-flywheel`: 閉環飛輪循環
   - `kanban-board`: 三欄 WIP 任務看板
   - `state-machine`: 狀態機與護欄轉換
4. 數據與趨勢看板 (12):
   - `flamegraph-profile`: 效能火焰圖耗時分析
   - `cohort-retention`: 留存率階梯熱表
   - `sparkline-kpi-strip`: 迷你趨勢線 KPI 橫條
   - `latency-percentile`: P50/P95/P99 長尾延遲分布
   - `bar-chart`: 動態水平長條圖
   - `stat-counter`: 大數字 KPI 指標卡
   - `donut-chart`: 圓環佔比圖
   - `line-trend`: 折線趨勢面積圖
   - `radar-chart`: 多維能力雷達圖
   - `gauge-meter`: 半圓稼動率儀表板
   - `waterfall-chart`: 瀑布增減橋接圖
   - `heatmap-grid`: 矩陣熱力圖
5. 系統、API 與日誌 (13):
   - `json-payload-inspector`: 巢狀 JSON 欄位高亮剖析器
   - `dns-tls-handshake`: 網路請求握手多跳圖
   - `memory-heap-layout`: 記憶體／快取分層容量與速度圖
   - `docker-compose-stack`: 容器微服務拓撲卡
   - `code-diff`: 程式碼紅綠 Diff
   - `sequence-diagram`: API 互動時序圖
   - `file-tree`: 專案目錄樹＋右側解說
   - `system-prompt`: 終端機與權限護欄膠囊
   - `sandbox-diagram`: 沙盒安全隔離邊界
   - `api-endpoint`: API Request/Response 雙窗
   - `db-schema`: 資料表 PK/FK 關聯
   - `architecture-layers`: 橫向系統分層架構
   - `log-stream`: 即時監控日誌滾動流
6. 重點、踩坑與問答 (8):
   - `myth-vs-reality`: 常見迷思 vs. 現實真相對照卡
   - `tldr-banner`: 一句話超濃縮橫幅（大字留白呼吸點）
   - `glossary-cards`: 核心術語快查詞典卡
   - `feature-grid`: 多格特色網格
   - `prompt-template`: 黃金規則視窗
   - `faq-cards`: Q&A 問答解惑卡
   - `warning-pitfall`: 踩坑紅框＋正解綠框
   - `key-takeaways`: 片尾編號精華總結
7. 結構與根因拆解 (9):
   - `dependency-chord`: 模組依賴弧線圖（循環依賴告警）
   - `layer-onion-rings`: 同心圓洋蔥架構圖
   - `hex-swarm`: 六邊形蜂巢協作
   - `mind-map`: 放射心智圖
   - `pyramid-layers`: 金字塔分層
   - `fishbone-cause`: 魚骨圖根因分析
   - `venn-diagram`: 雙圓交集文氏圖
   - `org-tree`: 樹狀層級拆解圖
   - `sankey-flow`: 桑基分流比例圖
8. 互動裝置與推播 (6):
   - `ide-inline-diff`: 編輯器行內 AI 建議與接受氣泡
   - `toast-alert-stack`: 多層系統狀態 Toast 堆疊
   - `chat-bubbles`: 雙向對話泡泡
   - `browser-mockup`: 瀏覽器看板示意
   - `phone-mockup`: 行動 App 畫面示意
   - `notification-feed`: 即時推播通知堆疊
9. 圖片動畫與錄影解說 (6):
   - `image-spotlight`: 原圖聚光燈縮放標註（有 `media/...` 圖片時首選！對原圖指定百分比區域做平滑縮放與框選解說）
   - `image-split`: 原圖＋重點圖文並列（左/右展示原圖，另一側搭配條列重點卡）
   - `image-cursor-walkthrough`: 滑鼠游標點擊演出（擬真游標移動至按鈕觸發點擊波紋與微縮放跟隨，軟體教學首選）
   - `image-callout-pins`: 截圖 ①②③ 編號標註（保留截圖全景，依序彈出編號圓點與右側說明清單）
   - `image-sequence-steps`: 多張截圖步驟輪播（單一幕內放入 2～5 張連續操作截圖依步驟條切換）
   - `video-clip`: 操作錄影短片嵌入（把錄製的 MP4/WebM 嵌進 macOS 外框靜音循環播放）
10. 文字動態與字體排印 (5):
   - `kinetic-text`: 萬用動態文字（支援 bounce/reveal/glitch/typewriter/pulse/wave，純文字節奏呼吸點）
   - `big-word-impact`: 巨型單字衝擊（1～6 字核心名詞＋巨型浮水印＋發光底線）
   - `typewriter-highlight`: 打字機與螢光筆重點句（逐字敲出＋關鍵字發光底線）
   - `glitch-alert-text`: 故障風警示標語（RGB 色差分離＋掃描線，痛點警告／觀念翻轉）
   - `floating-word-cloud`: 漂浮關鍵字氣泡群（多詞膠囊彈出＋正弦波漂浮）
11. 自由繪圖逃生門 (1，保守啟用):
   - `custom-svg`: 僅在「87 個標準積木皆無法表達」或「使用者明確要求原創插畫」時才使用，否則一律優先使用上述 87 個標準積木。"""

EXTRA_VISUAL_SCHEMAS: dict[str, str] = {
    "command-palette-hook": '`command-palette-hook`（指令面板喚醒開場）: { "type": "command-palette-hook", "headline": "主標", "triggerKey": "/", "commands": [{ "cmd": "/deploy", "desc": "說明", "tag": "FAST" }, { "cmd": "/review", "desc": "說明", "tag": "AI" }] }',
    "terminal-error-hook": '`terminal-error-hook`（終端機報錯痛點開場）: { "type": "terminal-error-hook", "windowTitle": "zsh — prod", "commandLine": "npm run deploy", "errorLines": ["ERR! 錯誤訊息1", "at stack:42"], "headline": "痛點主標", "solutionBadge": "破題解法膠囊" }',
    "kinetic-metric-hook": '`kinetic-metric-hook`（巨型數據衝擊開場）: { "type": "kinetic-metric-hook", "metricValue": "10x", "metricLabel": "吞吐量提升", "headline": "震撼主標", "subheadline": "副標說明", "accentBadge": "BENCHMARK" }',
    "kinetic-word-stack": '`kinetic-word-stack`（動態關鍵字快閃堆疊）: { "type": "kinetic-word-stack", "words": ["痛點詞1", "痛點詞2", "痛點詞3"], "punchline": "最終核心主張", "subheadline": "補充副標" }',
    "bento-teaser-hook": '`bento-teaser-hook`（多格縮圖預告開場）: { "type": "bento-teaser-hook", "headline": "總覽主標", "badge": "ROADMAP", "teasers": [{ "title": "預告1", "tag": "CH01", "icon": "cpu" }, { "title": "預告2", "tag": "CH02", "icon": "zap" }, { "title": "預告3", "tag": "CH03", "icon": "shield" }, { "title": "預告4", "tag": "CH04", "icon": "check" }] }',
    "slider-spectrum": '`slider-spectrum`（連續光譜定位軸）: { "type": "slider-spectrum", "heading": "標題", "leftPole": "左極端", "rightPole": "右極端", "markers": [{ "label": "點1", "position": 20, "desc": "說明" }, { "label": "點2", "position": 75, "desc": "說明", "highlight": true }] }',
    "tradeoff-triangle": '`tradeoff-triangle`（不可能三角取捨圖）: { "type": "tradeoff-triangle", "heading": "標題", "vertices": [{ "label": "頂點1", "desc": "說明" }, { "label": "頂點2", "desc": "說明" }, { "label": "頂點3", "desc": "說明" }], "focusEdge": "top-right", "focusNote": "取捨決策說明" }',
    "matrix-feature-map": '`matrix-feature-map`（多維功能打勾矩陣）: { "type": "matrix-feature-map", "heading": "標題", "columns": ["方案A", "方案B", "方案C"], "highlightColIndex": 2, "rows": [{ "feature": "能力1", "values": ["no", "partial", "yes"] }, { "feature": "能力2", "values": ["yes", "yes", "yes"] }] }',
    "versus-scoreboard": '`versus-scoreboard`（多回合PK計分板）: { "type": "versus-scoreboard", "heading": "標題", "leftName": "方案A", "rightName": "方案B", "rounds": [{ "criterion": "維度1", "leftScore": 6, "rightScore": 9, "note": "短評" }], "verdictBadge": "總結勝出" }',
    "cicd-pipeline": '`cicd-pipeline`（CI/CD品質管線）: { "type": "cicd-pipeline", "heading": "標題", "triggerLabel": "git push main", "stages": [{ "name": "Lint", "gateLabel": "0 錯誤", "status": "pass", "duration": "15s" }, { "name": "Test", "gateLabel": "覆蓋≥85%", "status": "running", "duration": "40s" }] }',
    "branch-merge-flow": '`branch-merge-flow`（Git分支合併動線）: { "type": "branch-merge-flow", "heading": "標題", "mainBranchLabel": "main", "nodes": [{ "branchName": "v1.0", "commitLabel": "基準", "lane": "main" }, { "branchName": "feat/x", "commitLabel": "新功能", "lane": "feature", "merged": true }] }',
    "retry-backoff-loop": '`retry-backoff-loop`（指數退避重試迴圈）: { "type": "retry-backoff-loop", "heading": "標題", "policyBadge": "EXPONENTIAL BACKOFF", "attempts": [{ "attempt": "第1次", "delayLabel": "0.2s", "result": "fail", "detail": "503" }, { "attempt": "第2次", "delayLabel": "0.8s", "result": "success", "detail": "200" }] }',
    "event-bus-stream": '`event-bus-stream`（事件匯流排）: { "type": "event-bus-stream", "heading": "標題", "publishers": ["發布者A", "發布者B"], "busTopic": "topic://events", "subscribers": ["訂閱者1", "訂閱者2"], "eventPayload": "order.created" }',
    "flamegraph-profile": '`flamegraph-profile`（效能火焰圖）: { "type": "flamegraph-profile", "heading": "標題", "totalDurationLabel": "Total: 400ms", "spans": [{ "label": "root()", "depth": 0, "startPct": 0, "widthPct": 100, "durationMs": "400ms" }, { "label": "slowQuery()", "depth": 1, "startPct": 20, "widthPct": 65, "durationMs": "260ms", "isBottleneck": true }] }',
    "cohort-retention": '`cohort-retention`（留存率階梯熱表）: { "type": "cohort-retention", "heading": "標題", "periods": ["W0", "W1", "W2", "W3"], "rows": [{ "cohortLabel": "1月批次", "values": [100, 52, 38, 29] }, { "cohortLabel": "2月批次", "values": [100, 74, 62] }] }',
    "sparkline-kpi-strip": '`sparkline-kpi-strip`（迷你趨勢線KPI橫條）: { "type": "sparkline-kpi-strip", "heading": "標題", "items": [{ "label": "QPS", "value": "18K", "delta": "+120%", "positive": true, "series": [6, 9, 13, 18] }] }',
    "latency-percentile": '`latency-percentile`（延遲百分位分布）: { "type": "latency-percentile", "heading": "標題", "slaTargetMs": 200, "buckets": [{ "percentile": "P50", "valueMs": 38, "status": "good", "note": "快速" }, { "percentile": "P99", "valueMs": 620, "status": "critical", "note": "長尾超標" }] }',
    "json-payload-inspector": '`json-payload-inspector`（JSON欄位剖析器）: { "type": "json-payload-inspector", "heading": "標題", "endpointBadge": "POST /webhook", "fields": [{ "keyPath": "event_id", "valuePreview": "\\"evt_01\\"", "annotation": "冪等主鍵", "highlight": true, "depth": 0 }] }',
    "dns-tls-handshake": '`dns-tls-handshake`（網路握手多跳圖）: { "type": "dns-tls-handshake", "heading": "標題", "totalLatencyBadge": "Total: 96ms", "hops": [{ "stepName": "DNS Lookup", "fromNode": "瀏覽器", "toNode": "DNS", "latencyLabel": "18ms" }, { "stepName": "TLS 1.3", "fromNode": "瀏覽器", "toNode": "邊緣節點", "latencyLabel": "30ms", "highlight": true }] }',
    "memory-heap-layout": '`memory-heap-layout`（記憶體/快取分層）: { "type": "memory-heap-layout", "heading": "標題", "tiers": [{ "tierName": "L1 快取", "capacityLabel": "256MB", "speedLabel": "0.1ms", "usagePct": 85, "highlight": true }, { "tierName": "Redis", "capacityLabel": "64GB", "speedLabel": "1.2ms", "usagePct": 70 }] }',
    "docker-compose-stack": '`docker-compose-stack`（容器微服務拓撲）: { "type": "docker-compose-stack", "heading": "標題", "networkLabel": "bridge: app-net", "services": [{ "name": "api", "image": "node:22", "port": "3000", "icon": "cpu", "dependsOn": "postgres" }, { "name": "postgres", "image": "postgres:16", "port": "5432", "icon": "layers" }] }',
    "myth-vs-reality": '`myth-vs-reality`（迷思vs真相對照）: { "type": "myth-vs-reality", "heading": "標題", "pairs": [{ "myth": "常見迷思", "reality": "現實真相" }] }',
    "tldr-banner": '`tldr-banner`（一句話超濃縮橫幅）: { "type": "tldr-banner", "badge": "TL;DR", "statement": "一句話核心結論", "supportingLine": "簡短輔助句", "icon": "zap" }',
    "glossary-cards": '`glossary-cards`（術語快查詞典卡）: { "type": "glossary-cards", "heading": "標題", "terms": [{ "term": "Idempotency", "tag": "冪等性", "definition": "定義說明", "analogy": "白話比喻" }] }',
    "dependency-chord": '`dependency-chord`（模組依賴弧線圖）: { "type": "dependency-chord", "heading": "標題", "modules": ["Auth", "Orders", "Billing"], "links": [{ "fromIndex": 1, "toIndex": 0, "label": "驗證" }, { "fromIndex": 2, "toIndex": 1, "label": "循環依賴", "critical": true }] }',
    "layer-onion-rings": '`layer-onion-rings`（同心圓洋蔥架構）: { "type": "layer-onion-rings", "heading": "標題", "rings": [{ "name": "Domain 核心", "desc": "純商業邏輯" }, { "name": "Adapters", "desc": "介面轉接" }] }',
    "ide-inline-diff": '`ide-inline-diff`（編輯器行內AI建議）: { "type": "ide-inline-diff", "fileName": "src/api.ts", "contextBefore": "async function run() {", "removedLine": "fetch(url)", "suggestedLine": "fetchWithTimeout(url, 3000)", "aiPromptNote": "補上逾時保護", "acceptLabel": "Tab 接受" }',
    "toast-alert-stack": '`toast-alert-stack`（系統狀態Toast堆疊）: { "type": "toast-alert-stack", "heading": "標題", "toasts": [{ "level": "warn", "title": "負載過高", "message": "CPU 突破 85%", "timestamp": "14:02" }, { "level": "success", "title": "擴容完成", "message": "延遲恢復正常", "timestamp": "14:03" }] }',
    "image-spotlight": '`image-spotlight`（原圖聚光燈縮放標註，x/y/width/height 為 0~100 百分比座標）: { "type": "image-spotlight", "heading": "圖片重點放大解說", "imagePath": "media/<episodeId>/img.png", "caption": "整體說明", "zoomScale": 1.5, "focuses": [{ "label": "焦點1", "desc": "該區域功能說明", "x": 15, "y": 20, "width": 30, "height": 35 }, { "label": "焦點2", "desc": "第二個區域說明", "x": 55, "y": 40, "width": 32, "height": 38 }] }',
    "image-split": '`image-split`（原圖＋重點圖文並列）: { "type": "image-split", "heading": "畫面與重點解析", "imagePath": "media/<episodeId>/img.png", "imageCaption": "圖片說明", "badge": "IMAGE", "layout": "left", "points": [{ "title": "重點一", "desc": "說明", "icon": "image", "highlight": true }, { "title": "重點二", "desc": "說明", "icon": "check" }] }',
    "image-cursor-walkthrough": '`image-cursor-walkthrough`（滑鼠游標點擊演出，x/y 為 0~100 百分比座標）: { "type": "image-cursor-walkthrough", "heading": "操作示範", "imagePath": "media/<episodeId>/img.png", "caption": "步驟說明", "zoomOnAction": true, "frameStyle": "macos", "steps": [{ "label": "點擊按鈕", "desc": "說明", "x": 30, "y": 45, "action": "click" }] }',
    "image-callout-pins": '`image-callout-pins`（截圖 ①②③ 編號標註，x/y 為 0~100 百分比座標）: { "type": "image-callout-pins", "heading": "介面區域解析", "imagePath": "media/<episodeId>/img.png", "caption": "重點總覽", "frameStyle": "macos", "pins": [{ "label": "區域一", "desc": "說明", "x": 25, "y": 40 }, { "label": "區域二", "desc": "說明", "x": 65, "y": 55 }] }',
    "image-sequence-steps": '`image-sequence-steps`（多張截圖步驟輪播）: { "type": "image-sequence-steps", "heading": "操作演進流程", "frameStyle": "macos", "steps": [{ "imagePath": "media/<episodeId>/1.png", "stepTitle": "步驟一", "caption": "說明" }, { "imagePath": "media/<episodeId>/2.png", "stepTitle": "步驟二", "caption": "說明" }] }',
    "video-clip": '`video-clip`（操作錄影短片嵌入）: { "type": "video-clip", "heading": "實機操作錄影示範", "videoPath": "media/<episodeId>/demo.mp4", "caption": "說明", "frameStyle": "macos", "muted": true, "loop": true, "startFromSec": 0, "playbackRate": 1 }',
    "kinetic-text": '`kinetic-text`（萬用動態文字）: { "type": "kinetic-text", "kicker": "CORE CONCEPT", "text": "主文字標語", "effect": "bounce", "highlightWords": ["關鍵詞"], "subline": "補充副標", "align": "center" }',
    "big-word-impact": '`big-word-impact`（巨型單字衝擊）: { "type": "big-word-impact", "kicker": "PRINCIPLE", "word": "核心單字", "watermark": "WATERMARK", "subline": "一句話解釋說明", "badge": "重點標註" }',
    "typewriter-highlight": '`typewriter-highlight`（打字機與螢光筆重點句）: { "type": "typewriter-highlight", "kicker": "KEY INSIGHT", "text": "完整重點句子，其中包含關鍵字詞。", "highlights": ["關鍵字詞"], "authorOrSource": "出處說明", "showCursor": true }',
    "glitch-alert-text": '`glitch-alert-text`（故障風警示標語）: { "type": "glitch-alert-text", "tag": "WARNING", "headline": "警示主標語", "subline": "風險或轉折說明", "severity": "danger" }',
    "floating-word-cloud": '`floating-word-cloud`（漂浮關鍵字氣泡群）: { "type": "floating-word-cloud", "heading": "標題", "centerWord": "核心主題", "chips": [{ "text": "關鍵字1", "icon": "zap", "highlight": true }, { "text": "關鍵字2", "icon": "check" }] }',
    "custom-svg": '`custom-svg`（自由繪圖分層SVG，僅於無合適標準積木時使用）: { "type": "custom-svg", "title": "主標", "subtitle": "副標", "viewBox": "0 0 1600 760", "motion": "stagger-up", "svgLayers": ["<rect .../>", "<text ...>內容</text>"] }',
}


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


def build_subset_schema_catalog(
    selected_types: list[str],
    base_catalog_text: str,
) -> str:
    """從 52 舊規格＋29 新規格中，只抽取本次所需的精準 schema 子集（Progressive Disclosure）"""
    base_map: dict[str, str] = {}
    for line in base_catalog_text.splitlines():
        m = re.match(r"^\s*\d+\.\s*`([a-z0-9-]+)`", line)
        if m:
            base_map[m.group(1)] = line.strip()

    lines: list[str] = ["【本次選用積木的精準 JSON 欄位規格】"]
    seen: set[str] = set()
    idx = 1
    for t in selected_types:
        if t in seen:
            continue
        seen.add(t)
        if t in EXTRA_VISUAL_SCHEMAS:
            lines.append(f"{idx}. {EXTRA_VISUAL_SCHEMAS[t]}")
            idx += 1
        elif t in base_map:
            cleaned = re.sub(r"^\d+\.\s*", "", base_map[t])
            lines.append(f"{idx}. {cleaned}")
            idx += 1
    return "\n".join(lines)


def _str_or_default(vis: dict[str, Any], key: str, default: str) -> str:
    """區分欄位缺漏（None/未提供 → 套預設）與使用者主動清空為空字串 ''（保留空白不回填）"""
    if key in vis and vis[key] is not None:
        return str(vis[key])
    return default


def sanitize_extra_visual(
    vtype: str,
    vis: dict[str, Any],
    narration: str,
    fix_icon: Any,
) -> dict[str, Any] | None:
    """校驗並自動容錯補齊新增的 29 種積木（28 標準 + custom-svg）"""
    if vtype == "command-palette-hook":
        cmds_raw = vis.get("commands") if isinstance(vis.get("commands"), list) else []
        cmds = [
            {
                "cmd": str(c.get("cmd") or f"/cmd-{i + 1}"),
                "desc": str(c.get("desc") or "執行自動化指令"),
                **({"tag": str(c.get("tag"))} if c.get("tag") else {}),
            }
            for i, c in enumerate(cmds_raw[:4])
            if isinstance(c, dict)
        ] or [{"cmd": "/run", "desc": narration[:24] or "一鍵啟動工作流", "tag": "CORE"}]
        return {
            "type": "command-palette-hook",
            "headline": str(vis.get("headline") or narration[:24] or "指令面板快速喚醒"),
            "triggerKey": str(vis.get("triggerKey") or "/"),
            "commands": cmds,
        }

    if vtype == "terminal-error-hook":
        err_raw = vis.get("errorLines") if isinstance(vis.get("errorLines"), list) else []
        errs = [str(x).strip() for x in err_raw[:5] if str(x).strip()] or [
            "ERR! Unexpected failure in production pipeline"
        ]
        return {
            "type": "terminal-error-hook",
            "windowTitle": str(vis.get("windowTitle") or "zsh — production"),
            "commandLine": str(vis.get("commandLine") or "npm run deploy"),
            "errorLines": errs,
            "headline": str(vis.get("headline") or narration[:24] or "線上報錯痛點直擊"),
            "solutionBadge": str(vis.get("solutionBadge") or "三步驟徹底根治"),
        }

    if vtype == "kinetic-metric-hook":
        # 區分「欄位未提供（AI 遺漏）」與「使用者主動清空成空字串 ""」，避免重算語音時把空白又補回去
        metric_val = (
            str(vis["metricValue"])
            if "metricValue" in vis and vis["metricValue"] is not None
            else "10x"
        )
        metric_label = (
            str(vis["metricLabel"])
            if "metricLabel" in vis and vis["metricLabel"] is not None
            else "關鍵指標突破"
        )
        headline = (
            str(vis["headline"])
            if "headline" in vis and vis["headline"] is not None
            else (narration[:26] or "效能全面躍升")
        )
        res: dict[str, Any] = {
            "type": "kinetic-metric-hook",
            "metricValue": metric_val,
            "metricLabel": metric_label,
            "headline": headline,
        }
        if vis.get("subheadline"):
            res["subheadline"] = str(vis.get("subheadline"))
        if vis.get("accentBadge"):
            res["accentBadge"] = str(vis.get("accentBadge"))
        return res

    if vtype == "kinetic-word-stack":
        w_raw = vis.get("words") if isinstance(vis.get("words"), list) else []
        words = [str(x).strip() for x in w_raw[:4] if str(x).strip()] or [
            "流程繁瑣",
            "版本衝突",
            "難以維護",
        ]
        res = {
            "type": "kinetic-word-stack",
            "words": words,
            "punchline": str(vis.get("punchline") or narration[:22] or "一次建立標準解法"),
        }
        if vis.get("subheadline"):
            res["subheadline"] = str(vis.get("subheadline"))
        return res

    if vtype == "bento-teaser-hook":
        t_raw = vis.get("teasers") if isinstance(vis.get("teasers"), list) else []
        teasers = [
            {
                "title": str(t.get("title") or f"章節重點 {i + 1}"),
                "tag": str(t.get("tag") or f"CH 0{i + 1}"),
                "icon": fix_icon(t.get("icon"), "zap"),
            }
            for i, t in enumerate(t_raw[:5])
            if isinstance(t, dict)
        ] or [
            {"title": "核心概念破題", "tag": "CH 01", "icon": "star"},
            {"title": "架構實戰拆解", "tag": "CH 02", "icon": "cpu"},
            {"title": "避坑與最佳實踐", "tag": "CH 03", "icon": "shield"},
        ]
        res = {
            "type": "bento-teaser-hook",
            "headline": str(vis.get("headline") or narration[:24] or "本集核心內容預告"),
            "teasers": teasers,
        }
        if vis.get("badge"):
            res["badge"] = str(vis.get("badge"))
        return res

    if vtype == "slider-spectrum":
        m_raw = vis.get("markers") if isinstance(vis.get("markers"), list) else []
        markers = []
        for i, m in enumerate(m_raw[:5]):
            if isinstance(m, dict):
                try:
                    pos = float(m.get("position", 20 + i * 22))
                except Exception:
                    pos = 50.0
                markers.append({
                    "label": str(m.get("label") or f"方案 {i + 1}"),
                    "position": max(4.0, min(96.0, pos)),
                    "desc": str(m.get("desc") or ""),
                    "highlight": bool(m.get("highlight", i == len(m_raw) - 1)),
                })
        if not markers:
            markers = [
                {"label": "傳統方案", "position": 20, "desc": "低彈性", "highlight": False},
                {"label": "推薦平衡點", "position": 75, "desc": "最佳取捨", "highlight": True},
            ]
        return {
            "type": "slider-spectrum",
            "heading": str(vis.get("heading") or "架構定位光譜"),
            "leftPole": str(vis.get("leftPole") or "極致簡單"),
            "rightPole": str(vis.get("rightPole") or "極致彈性"),
            "markers": markers,
        }

    if vtype == "tradeoff-triangle":
        v_raw = vis.get("vertices") if isinstance(vis.get("vertices"), list) else []
        verts = [
            {"label": str(v.get("label") or f"維度 {i + 1}"), "desc": str(v.get("desc") or "")}
            for i, v in enumerate(v_raw[:3])
            if isinstance(v, dict)
        ]
        while len(verts) < 3:
            verts.append({"label": ["一致性", "可用性", "擴展性"][len(verts)], "desc": "核心權衡"})
        fe = str(vis.get("focusEdge") or "top-right")
        if fe not in ("top-left", "top-right", "bottom", "center"):
            fe = "top-right"
        return {
            "type": "tradeoff-triangle",
            "heading": str(vis.get("heading") or "不可能三角取捨分析"),
            "vertices": verts,
            "focusEdge": fe,
            "focusNote": str(vis.get("focusNote") or narration[:46] or "依業務情境取捨最關鍵的兩項指標"),
        }

    if vtype == "matrix-feature-map":
        c_raw = vis.get("columns") if isinstance(vis.get("columns"), list) else []
        cols = [str(c).strip() for c in c_raw[:4] if str(c).strip()] or ["方案 A", "方案 B", "推薦方案"]
        r_raw = vis.get("rows") if isinstance(vis.get("rows"), list) else []
        rows = []
        for i, r in enumerate(r_raw[:6]):
            if isinstance(r, dict):
                vals = []
                for v in (r.get("values") if isinstance(r.get("values"), list) else [])[: len(cols)]:
                    sv = str(v).lower().strip()
                    vals.append(sv if sv in ("yes", "partial", "no") else "partial")
                while len(vals) < len(cols):
                    vals.append("yes")
                rows.append({"feature": str(r.get("feature") or f"能力維度 {i + 1}"), "values": vals})
        if not rows:
            rows = [{"feature": "核心自動化能力", "values": ["no", "partial", "yes"][: len(cols)]}]
        try:
            hl_idx = int(vis.get("highlightColIndex", len(cols) - 1))
        except Exception:
            hl_idx = len(cols) - 1
        return {
            "type": "matrix-feature-map",
            "heading": str(vis.get("heading") or "多維功能比較矩陣"),
            "columns": cols,
            "highlightColIndex": hl_idx,
            "rows": rows,
        }

    if vtype == "versus-scoreboard":
        r_raw = vis.get("rounds") if isinstance(vis.get("rounds"), list) else []
        rounds = []
        for i, r in enumerate(r_raw[:5]):
            if isinstance(r, dict):
                try:
                    ls = max(0, min(10, int(r.get("leftScore", 6))))
                    rs = max(0, min(10, int(r.get("rightScore", 9))))
                except Exception:
                    ls, rs = 6, 9
                rounds.append({
                    "criterion": str(r.get("criterion") or f"回合 {i + 1}"),
                    "leftScore": ls,
                    "rightScore": rs,
                    "note": str(r.get("note") or ""),
                })
        if not rounds:
            rounds = [{"criterion": "整體效能", "leftScore": 6, "rightScore": 9, "note": "實測勝出"}]
        return {
            "type": "versus-scoreboard",
            "heading": str(vis.get("heading") or "多回合實測 PK 計分板"),
            "leftName": str(vis.get("leftName") or "舊方案"),
            "rightName": str(vis.get("rightName") or "新方案"),
            "rounds": rounds,
            "verdictBadge": str(vis.get("verdictBadge") or ""),
        }

    if vtype == "cicd-pipeline":
        st_raw = vis.get("stages") if isinstance(vis.get("stages"), list) else []
        stages = []
        for i, s in enumerate(st_raw[:5]):
            if isinstance(s, dict):
                st = str(s.get("status") or "pass").lower()
                if st not in ("pass", "running", "blocked"):
                    st = "pass"
                stages.append({
                    "name": str(s.get("name") or f"階段 {i + 1}"),
                    "gateLabel": str(s.get("gateLabel") or "校驗通過"),
                    "status": st,
                    "duration": str(s.get("duration") or f"{15 + i * 10}s"),
                })
        if not stages:
            stages = [
                {"name": "Build", "gateLabel": "編譯零錯", "status": "pass", "duration": "20s"},
                {"name": "Test", "gateLabel": "覆蓋 ≥ 85%", "status": "running", "duration": "38s"},
            ]
        return {
            "type": "cicd-pipeline",
            "heading": _str_or_default(vis, "heading", "自動化品質交付管線"),
            "triggerLabel": _str_or_default(vis, "triggerLabel", ""),
            "stages": stages,
        }

    if vtype == "branch-merge-flow":
        n_raw = vis.get("nodes") if isinstance(vis.get("nodes"), list) else []
        nodes = []
        for i, n in enumerate(n_raw[:6]):
            if isinstance(n, dict):
                lane = str(n.get("lane") or "main").lower()
                if lane not in ("main", "feature", "hotfix"):
                    lane = "main"
                nodes.append({
                    "branchName": str(n.get("branchName") or f"v1.{i}"),
                    "commitLabel": str(n.get("commitLabel") or f"提交 {i + 1}"),
                    "lane": lane,
                    "merged": bool(n.get("merged", lane != "main")),
                })
        if not nodes:
            nodes = [
                {"branchName": "main", "commitLabel": "基準版本", "lane": "main", "merged": False},
                {"branchName": "feat/core", "commitLabel": "功能開發", "lane": "feature", "merged": True},
            ]
        return {
            "type": "branch-merge-flow",
            "heading": str(vis.get("heading") or "Git 分支與合併動線"),
            "mainBranchLabel": str(vis.get("mainBranchLabel") or "main"),
            "nodes": nodes,
        }

    if vtype == "retry-backoff-loop":
        a_raw = vis.get("attempts") if isinstance(vis.get("attempts"), list) else []
        attempts = []
        for i, a in enumerate(a_raw[:5]):
            if isinstance(a, dict):
                res_s = str(a.get("result") or ("success" if i == len(a_raw) - 1 else "fail")).lower()
                if res_s not in ("fail", "success"):
                    res_s = "fail"
                attempts.append({
                    "attempt": str(a.get("attempt") or f"第 {i + 1} 次"),
                    "delayLabel": str(a.get("delayLabel") or f"{0.2 * (2 ** i):.1f}s"),
                    "result": res_s,
                    "detail": str(a.get("detail") or ""),
                })
        if not attempts:
            attempts = [
                {"attempt": "第 1 次", "delayLabel": "0.2s", "result": "fail", "detail": "503"},
                {"attempt": "第 2 次", "delayLabel": "0.8s", "result": "success", "detail": "200 OK"},
            ]
        return {
            "type": "retry-backoff-loop",
            "heading": str(vis.get("heading") or "指數退避重試機制"),
            "policyBadge": str(vis.get("policyBadge") or "EXPONENTIAL BACKOFF + JITTER"),
            "attempts": attempts,
        }

    if vtype == "event-bus-stream":
        pubs = [str(x) for x in (vis.get("publishers") or [])[:4] if str(x).strip()] or ["上游服務 A", "上游服務 B"]
        subs = [str(x) for x in (vis.get("subscribers") or [])[:4] if str(x).strip()] or ["下游通知", "數據分析"]
        return {
            "type": "event-bus-stream",
            "heading": str(vis.get("heading") or "發布／訂閱事件匯流排"),
            "publishers": pubs,
            "busTopic": str(vis.get("busTopic") or "topic://core.events"),
            "subscribers": subs,
            "eventPayload": str(vis.get("eventPayload") or "event.created"),
        }

    if vtype == "flamegraph-profile":
        sp_raw = vis.get("spans") if isinstance(vis.get("spans"), list) else []
        spans = []
        for i, s in enumerate(sp_raw[:8]):
            if isinstance(s, dict):
                try:
                    depth = max(0, min(3, int(s.get("depth", 0 if i == 0 else 1))))
                    start_p = max(0.0, min(92.0, float(s.get("startPct", 0))))
                    width_p = max(8.0, min(100.0, float(s.get("widthPct", 40))))
                except Exception:
                    depth, start_p, width_p = 1, 10.0, 45.0
                spans.append({
                    "label": str(s.get("label") or f"fn_{i + 1}()"),
                    "depth": depth,
                    "startPct": start_p,
                    "widthPct": width_p,
                    "durationMs": str(s.get("durationMs") or "120ms"),
                    "isBottleneck": bool(s.get("isBottleneck", False)),
                })
        if not spans:
            spans = [
                {"label": "handleRequest()", "depth": 0, "startPct": 0, "widthPct": 100, "durationMs": "360ms", "isBottleneck": False},
                {"label": "dbQuery()", "depth": 1, "startPct": 20, "widthPct": 65, "durationMs": "235ms", "isBottleneck": True},
            ]
        return {
            "type": "flamegraph-profile",
            "heading": str(vis.get("heading") or "效能火焰圖熱點分析"),
            "totalDurationLabel": str(vis.get("totalDurationLabel") or "Total: 100%"),
            "spans": spans,
        }

    if vtype == "cohort-retention":
        p_raw = vis.get("periods") if isinstance(vis.get("periods"), list) else []
        periods = [str(x) for x in p_raw[:6] if str(x).strip()] or ["W0", "W1", "W2", "W3"]
        r_raw = vis.get("rows") if isinstance(vis.get("rows"), list) else []
        rows = []
        for i, r in enumerate(r_raw[:5]):
            if isinstance(r, dict):
                vals = []
                for v in (r.get("values") if isinstance(r.get("values"), list) else [])[: len(periods)]:
                    try:
                        vals.append(max(0, min(100, int(float(v)))))
                    except Exception:
                        vals.append(50)
                if not vals:
                    vals = [100, 60, 45][: len(periods)]
                rows.append({"cohortLabel": str(r.get("cohortLabel") or f"批次 {i + 1}"), "values": vals})
        if not rows:
            rows = [{"cohortLabel": "新版批次", "values": [100, 72, 60, 54][: len(periods)]}]
        return {
            "type": "cohort-retention",
            "heading": str(vis.get("heading") or "留存率階梯熱表"),
            "periods": periods,
            "rows": rows,
        }

    if vtype == "sparkline-kpi-strip":
        it_raw = vis.get("items") if isinstance(vis.get("items"), list) else []
        items = []
        for i, it in enumerate(it_raw[:4]):
            if isinstance(it, dict):
                ser_raw = it.get("series") if isinstance(it.get("series"), list) else []
                ser = []
                for v in ser_raw[:8]:
                    try:
                        ser.append(float(v))
                    except Exception:
                        pass
                if len(ser) < 2:
                    ser = [30.0, 48.0, 62.0, 85.0]
                items.append({
                    "label": str(it.get("label") or f"指標 {i + 1}"),
                    "value": str(it.get("value") or "95%"),
                    "delta": str(it.get("delta") or "+24%"),
                    "positive": bool(it.get("positive", True)),
                    "series": ser,
                })
        if not items:
            items = [{"label": "核心效率", "value": "98%", "delta": "+35%", "positive": True, "series": [40, 60, 80, 98]}]
        return {
            "type": "sparkline-kpi-strip",
            "heading": str(vis.get("heading") or "核心指標趨勢橫條"),
            "items": items,
        }

    if vtype == "latency-percentile":
        b_raw = vis.get("buckets") if isinstance(vis.get("buckets"), list) else []
        buckets = []
        for i, b in enumerate(b_raw[:5]):
            if isinstance(b, dict):
                st = str(b.get("status") or "good").lower()
                if st not in ("good", "warn", "critical"):
                    st = "good"
                try:
                    vms = max(1, int(float(b.get("valueMs", 50 + i * 100))))
                except Exception:
                    vms = 80
                buckets.append({
                    "percentile": str(b.get("percentile") or ["P50", "P90", "P95", "P99"][min(i, 3)]),
                    "valueMs": vms,
                    "status": st,
                    "note": str(b.get("note") or ""),
                })
        if not buckets:
            buckets = [
                {"percentile": "P50", "valueMs": 42, "status": "good", "note": "常態快速"},
                {"percentile": "P99", "valueMs": 540, "status": "critical", "note": "長尾瓶頸"},
            ]
        try:
            sla = int(float(vis.get("slaTargetMs", 200)))
        except Exception:
            sla = 200
        return {
            "type": "latency-percentile",
            "heading": str(vis.get("heading") or "P50 / P95 / P99 延遲分布"),
            "slaTargetMs": sla,
            "buckets": buckets,
        }

    if vtype == "json-payload-inspector":
        f_raw = vis.get("fields") if isinstance(vis.get("fields"), list) else []
        fields = [
            {
                "keyPath": str(f.get("keyPath") or f"field_{i + 1}"),
                "valuePreview": str(f.get("valuePreview") or '"ok"'),
                "annotation": str(f.get("annotation") or ""),
                "highlight": bool(f.get("highlight", i == 0)),
                "depth": max(0, min(3, int(f.get("depth", 0)))) if str(f.get("depth", 0)).isdigit() else 0,
            }
            for i, f in enumerate(f_raw[:7])
            if isinstance(f, dict)
        ] or [{"keyPath": "status", "valuePreview": '"ok"', "annotation": "回應狀態", "highlight": True, "depth": 0}]
        return {
            "type": "json-payload-inspector",
            "heading": str(vis.get("heading") or "JSON 封包關鍵欄位剖析"),
            "endpointBadge": str(vis.get("endpointBadge") or "application/json"),
            "fields": fields,
        }

    if vtype == "dns-tls-handshake":
        h_raw = vis.get("hops") if isinstance(vis.get("hops"), list) else []
        hops = [
            {
                "stepName": str(h.get("stepName") or f"Step {i + 1}"),
                "fromNode": str(h.get("fromNode") or "Client"),
                "toNode": str(h.get("toNode") or "Server"),
                "latencyLabel": str(h.get("latencyLabel") or f"{18 + i * 12}ms"),
                "highlight": bool(h.get("highlight", i == 2)),
            }
            for i, h in enumerate(h_raw[:5])
            if isinstance(h, dict)
        ] or [{"stepName": "TLS Handshake", "fromNode": "瀏覽器", "toNode": "邊緣節點", "latencyLabel": "28ms", "highlight": True}]
        res = {
            "type": "dns-tls-handshake",
            "heading": str(vis.get("heading") or "網路請求握手多跳流程"),
            "hops": hops,
        }
        if vis.get("totalLatencyBadge"):
            res["totalLatencyBadge"] = str(vis.get("totalLatencyBadge"))
        return res

    if vtype == "memory-heap-layout":
        t_raw = vis.get("tiers") if isinstance(vis.get("tiers"), list) else []
        tiers = []
        for i, t in enumerate(t_raw[:5]):
            if isinstance(t, dict):
                try:
                    up = max(12, min(100, int(float(t.get("usagePct", 80 - i * 14)))))
                except Exception:
                    up = 65
                tiers.append({
                    "tierName": str(t.get("tierName") or f"分層 {i + 1}"),
                    "capacityLabel": str(t.get("capacityLabel") or "16 GB"),
                    "speedLabel": str(t.get("speedLabel") or "1.0 ms"),
                    "usagePct": up,
                    "highlight": bool(t.get("highlight", i == 0)),
                })
        if not tiers:
            tiers = [{"tierName": "L1 快取", "capacityLabel": "256 MB", "speedLabel": "0.1 ms", "usagePct": 84, "highlight": True}]
        return {
            "type": "memory-heap-layout",
            "heading": str(vis.get("heading") or "記憶體與快取分層架構"),
            "tiers": tiers,
        }

    if vtype == "docker-compose-stack":
        s_raw = vis.get("services") if isinstance(vis.get("services"), list) else []
        svcs = [
            {
                "name": str(s.get("name") or f"svc-{i + 1}"),
                "image": str(s.get("image") or "node:22-alpine"),
                "port": str(s.get("port") or str(3000 + i * 100)),
                "icon": fix_icon(s.get("icon"), "cpu"),
                **({"dependsOn": str(s.get("dependsOn"))} if s.get("dependsOn") else {}),
            }
            for i, s in enumerate(s_raw[:6])
            if isinstance(s, dict)
        ] or [{"name": "api-core", "image": "node:22-alpine", "port": "3000", "icon": "cpu"}]
        return {
            "type": "docker-compose-stack",
            "heading": str(vis.get("heading") or "容器微服務拓撲堆疊"),
            "networkLabel": str(vis.get("networkLabel") or "bridge: app-network"),
            "services": svcs,
        }

    if vtype == "myth-vs-reality":
        p_raw = vis.get("pairs") if isinstance(vis.get("pairs"), list) else []
        pairs = [
            {
                "myth": str(p.get("myth") or "常見誤解"),
                "reality": str(p.get("reality") or "實際運作真相"),
            }
            for p in p_raw[:4]
            if isinstance(p, dict)
        ] or [{"myth": "加硬體就能解決所有瓶頸", "reality": "先消除架構阻塞才有效"}]
        return {
            "type": "myth-vs-reality",
            "heading": str(vis.get("heading") or "常見迷思 vs. 現實真相"),
            "pairs": pairs,
        }

    if vtype == "tldr-banner":
        res = {
            "type": "tldr-banner",
            "badge": str(vis.get("badge") or "TL;DR · 核心結論"),
            "statement": str(vis.get("statement") or narration[:28] or "一句話掌握核心關鍵"),
            "icon": fix_icon(vis.get("icon"), "zap"),
        }
        if vis.get("supportingLine"):
            res["supportingLine"] = str(vis.get("supportingLine"))
        return res

    if vtype == "glossary-cards":
        t_raw = vis.get("terms") if isinstance(vis.get("terms"), list) else []
        terms = [
            {
                "term": str(t.get("term") or f"Term {i + 1}"),
                "definition": str(t.get("definition") or "核心術語定義"),
                **({"tag": str(t.get("tag"))} if t.get("tag") else {}),
                **({"analogy": str(t.get("analogy"))} if t.get("analogy") else {}),
            }
            for i, t in enumerate(t_raw[:4])
            if isinstance(t, dict)
        ] or [{"term": "Core Term", "tag": "重點", "definition": narration[:32] or "關鍵術語說明"}]
        return {
            "type": "glossary-cards",
            "heading": str(vis.get("heading") or "核心術語快查詞典"),
            "terms": terms,
        }

    if vtype == "dependency-chord":
        m_raw = vis.get("modules") if isinstance(vis.get("modules"), list) else []
        mods = [str(m).strip() for m in m_raw[:6] if str(m).strip()] or ["Auth", "Orders", "Billing", "Notify"]
        l_raw = vis.get("links") if isinstance(vis.get("links"), list) else []
        links = []
        for lk in l_raw[:8]:
            if isinstance(lk, dict):
                try:
                    fi = int(lk.get("fromIndex", 0)) % len(mods)
                    ti = int(lk.get("toIndex", 1)) % len(mods)
                except Exception:
                    fi, ti = 0, 1
                links.append({
                    "fromIndex": fi,
                    "toIndex": ti,
                    "label": str(lk.get("label") or ""),
                    "critical": bool(lk.get("critical", False)),
                })
        if not links:
            links = [{"fromIndex": 0, "toIndex": 1, "label": "核心依賴", "critical": False}]
        return {
            "type": "dependency-chord",
            "heading": str(vis.get("heading") or "模組依賴關係弧線圖"),
            "modules": mods,
            "links": links,
        }

    if vtype == "layer-onion-rings":
        r_raw = vis.get("rings") if isinstance(vis.get("rings"), list) else []
        rings = [
            {"name": str(r.get("name") or f"第 {i + 1} 層"), "desc": str(r.get("desc") or "分層職責")}
            for i, r in enumerate(r_raw[:4])
            if isinstance(r, dict)
        ] or [
            {"name": "核心領域層", "desc": "純商業規則"},
            {"name": "介面轉接層", "desc": "外部整合與儲存"},
        ]
        return {
            "type": "layer-onion-rings",
            "heading": str(vis.get("heading") or "同心圓洋蔥分層架構"),
            "rings": rings,
        }

    if vtype == "ide-inline-diff":
        return {
            "type": "ide-inline-diff",
            "fileName": str(vis.get("fileName") or "src/service.ts"),
            "contextBefore": str(vis.get("contextBefore") or "export async function execute() {"),
            "removedLine": str(vis.get("removedLine") or "return fetch(url);"),
            "suggestedLine": str(vis.get("suggestedLine") or "return fetchWithTimeout(url, { timeoutMs: 3000 });"),
            "aiPromptNote": str(vis.get("aiPromptNote") or narration[:36] or "已補上逾時與錯誤防護"),
            "acceptLabel": str(vis.get("acceptLabel") or "Tab 接受建議"),
        }

    if vtype == "toast-alert-stack":
        t_raw = vis.get("toasts") if isinstance(vis.get("toasts"), list) else []
        toasts = []
        for i, t in enumerate(t_raw[:5]):
            if isinstance(t, dict):
                lv = str(t.get("level") or "info").lower()
                if lv not in ("info", "success", "warn", "error"):
                    lv = "info"
                toasts.append({
                    "level": lv,
                    "title": str(t.get("title") or f"系統事件 {i + 1}"),
                    "message": str(t.get("message") or ""),
                    "timestamp": str(t.get("timestamp") or f"00:0{i + 1}"),
                })
        if not toasts:
            toasts = [{"level": "info", "title": "狀態更新", "message": narration[:30] or "系統運行正常", "timestamp": "剛剛"}]
        return {
            "type": "toast-alert-stack",
            "heading": str(vis.get("heading") or "系統狀態即時堆疊"),
            "toasts": toasts,
        }

    if vtype == "image-spotlight":
        f_raw = vis.get("focuses") if isinstance(vis.get("focuses"), list) else []
        focuses = []
        for i, f in enumerate(f_raw[:5]):
            if not isinstance(f, dict):
                continue
            try:
                fx = max(0.0, min(92.0, float(f.get("x", 20))))
            except (TypeError, ValueError):
                fx = 20.0
            try:
                fy = max(0.0, min(92.0, float(f.get("y", 20))))
            except (TypeError, ValueError):
                fy = 20.0
            try:
                fw = max(6.0, min(100.0 - fx, float(f.get("width", 30))))
            except (TypeError, ValueError):
                fw = 30.0
            try:
                fh = max(6.0, min(100.0 - fy, float(f.get("height", 30))))
            except (TypeError, ValueError):
                fh = 30.0
            focuses.append({
                "label": str(f.get("label") or f"重點區域 {i + 1}"),
                "desc": str(f.get("desc") or ""),
                "x": round(fx, 1),
                "y": round(fy, 1),
                "width": round(fw, 1),
                "height": round(fh, 1),
            })
        try:
            zs = max(1.0, min(2.4, float(vis.get("zoomScale", 1.45))))
        except (TypeError, ValueError):
            zs = 1.45
        return {
            "type": "image-spotlight",
            "heading": str(vis.get("heading") or "圖片重點放大解說"),
            "imagePath": str(vis.get("imagePath") or "__demo__").strip() or "__demo__",
            "caption": str(vis.get("caption") or ""),
            "zoomScale": round(zs, 2),
            "focuses": focuses,
        }

    if vtype == "image-split":
        p_raw = vis.get("points") if isinstance(vis.get("points"), list) else []
        points = []
        for i, p in enumerate(p_raw[:4]):
            if isinstance(p, dict):
                points.append({
                    "title": str(p.get("title") or f"重點 {i + 1}"),
                    "desc": str(p.get("desc") or ""),
                    "icon": fix_icon(p.get("icon"), "image" if i == 0 else "check"),
                    "highlight": bool(p.get("highlight", i == 0)),
                })
        if not points:
            points = [{
                "title": "核心重點解析",
                "desc": narration[:36] or "圖片關鍵資訊說明",
                "icon": "image",
                "highlight": True,
            }]
        layout = str(vis.get("layout") or "left").lower()
        if layout not in ("left", "right"):
            layout = "left"
        return {
            "type": "image-split",
            "heading": str(vis.get("heading") or "畫面與重點解析"),
            "imagePath": str(vis.get("imagePath") or "__demo__").strip() or "__demo__",
            "imageCaption": str(vis.get("imageCaption") or ""),
            "badge": str(vis.get("badge") or "IMAGE"),
            "layout": layout,
            "points": points,
        }

    if vtype == "image-cursor-walkthrough":
        img_path = str(vis.get("imagePath") or "__demo__").strip() or "__demo__"
        frame_style = str(vis.get("frameStyle") or "macos").strip()
        if frame_style not in ("plain", "macos", "tilt-3d"):
            frame_style = "macos"
        s_raw = vis.get("steps") if isinstance(vis.get("steps"), list) else []
        steps = []
        for idx, s in enumerate(s_raw[:6]):
            if isinstance(s, dict):
                act = "hover" if str(s.get("action") or "click").strip() == "hover" else "click"
                step_item: dict[str, Any] = {
                    "label": str(s.get("label") or f"操作 {idx + 1}"),
                    "desc": str(s.get("desc") or ""),
                    "x": max(2, min(98, float(s.get("x") or (25 + idx * 25)))),
                    "y": max(2, min(98, float(s.get("y") or 48))),
                    "action": act,
                }
                if s.get("shortcutKey"):
                    step_item["shortcutKey"] = str(s.get("shortcutKey")).strip()
                steps.append(step_item)
        if not steps:
            steps = [{"label": "點選功能", "desc": narration[:28] or "觸發操作", "x": 48, "y": 48, "action": "click"}]
        return {
            "type": "image-cursor-walkthrough",
            "heading": _str_or_default(vis, "heading", "操作步驟動態示範"),
            "imagePath": img_path,
            "caption": str(vis.get("caption") or ""),
            "zoomOnAction": bool(vis.get("zoomOnAction", True)),
            "frameStyle": frame_style,
            "steps": steps,
        }

    if vtype == "image-callout-pins":
        img_path = str(vis.get("imagePath") or "__demo__").strip() or "__demo__"
        frame_style = str(vis.get("frameStyle") or "macos").strip()
        if frame_style not in ("plain", "macos", "tilt-3d"):
            frame_style = "macos"
        p_raw = vis.get("pins") if isinstance(vis.get("pins"), list) else []
        pins = []
        for idx, p in enumerate(p_raw[:6]):
            if isinstance(p, dict):
                pins.append({
                    "label": str(p.get("label") or f"區域 {idx + 1}"),
                    "desc": str(p.get("desc") or ""),
                    "x": max(4, min(96, float(p.get("x") or (22 + idx * 22)))),
                    "y": max(4, min(96, float(p.get("y") or 48))),
                })
        if not pins:
            pins = [{"label": "重點區域", "desc": narration[:28] or "核心功能位置", "x": 50, "y": 48}]
        return {
            "type": "image-callout-pins",
            "heading": _str_or_default(vis, "heading", "介面重點圖解標註"),
            "imagePath": img_path,
            "caption": str(vis.get("caption") or ""),
            "frameStyle": frame_style,
            "pins": pins,
        }

    if vtype == "image-sequence-steps":
        frame_style = str(vis.get("frameStyle") or "macos").strip()
        if frame_style not in ("plain", "macos", "tilt-3d"):
            frame_style = "macos"
        s_raw = vis.get("steps") if isinstance(vis.get("steps"), list) else []
        steps = []
        for idx, s in enumerate(s_raw[:5]):
            if isinstance(s, dict):
                steps.append({
                    "imagePath": str(s.get("imagePath") or "__demo__").strip() or "__demo__",
                    "stepTitle": str(s.get("stepTitle") or f"步驟 {idx + 1}"),
                    "caption": str(s.get("caption") or ""),
                })
        if not steps:
            steps = [{"imagePath": "__demo__", "stepTitle": "步驟一", "caption": narration[:28] or "操作畫面"}]
        return {
            "type": "image-sequence-steps",
            "heading": _str_or_default(vis, "heading", "多步驟操作流程演進"),
            "frameStyle": frame_style,
            "steps": steps,
        }

    if vtype == "video-clip":
        frame_style = str(vis.get("frameStyle") or "macos").strip()
        if frame_style not in ("plain", "macos", "tilt-3d"):
            frame_style = "macos"
        try:
            rate = max(0.5, min(2.5, float(vis.get("playbackRate") or 1)))
        except (TypeError, ValueError):
            rate = 1.0
        try:
            start_sec = max(0.0, float(vis.get("startFromSec") or 0))
        except (TypeError, ValueError):
            start_sec = 0.0
        return {
            "type": "video-clip",
            "heading": _str_or_default(vis, "heading", "實機操作錄影示範"),
            "videoPath": str(vis.get("videoPath") or "__demo__").strip() or "__demo__",
            "caption": str(vis.get("caption") or ""),
            "frameStyle": frame_style,
            "muted": bool(vis.get("muted", True)),
            "loop": bool(vis.get("loop", True)),
            "startFromSec": start_sec,
            "playbackRate": rate,
        }

    if vtype == "kinetic-text":
        effect = str(vis.get("effect") or "bounce").strip()
        if effect not in ("bounce", "reveal", "glitch", "typewriter", "pulse", "wave"):
            effect = "bounce"
        align = "left" if str(vis.get("align") or "center").strip() == "left" else "center"
        hl_raw = vis.get("highlightWords") if isinstance(vis.get("highlightWords"), list) else []
        res: dict[str, Any] = {
            "type": "kinetic-text",
            "text": _str_or_default(vis, "text", narration[:32] or "核心關鍵訊息"),
            "effect": effect,
            "align": align,
        }
        if vis.get("kicker"):
            res["kicker"] = str(vis.get("kicker"))
        if vis.get("subline"):
            res["subline"] = str(vis.get("subline"))
        if hl_raw:
            res["highlightWords"] = [str(x) for x in hl_raw[:6] if str(x).strip()]
        return res

    if vtype == "big-word-impact":
        word = _str_or_default(vis, "word", narration[:6] or "核心概念")
        res = {
            "type": "big-word-impact",
            "word": word,
        }
        if vis.get("kicker"):
            res["kicker"] = str(vis.get("kicker"))
        if vis.get("subline"):
            res["subline"] = str(vis.get("subline"))
        if vis.get("watermark"):
            res["watermark"] = str(vis.get("watermark"))
        if vis.get("badge"):
            res["badge"] = str(vis.get("badge"))
        return res

    if vtype == "typewriter-highlight":
        hl_raw = vis.get("highlights") if isinstance(vis.get("highlights"), list) else []
        res = {
            "type": "typewriter-highlight",
            "text": _str_or_default(vis, "text", narration[:64] or "系統設計核心原則"),
            "showCursor": bool(vis.get("showCursor", True)),
        }
        if hl_raw:
            res["highlights"] = [str(x) for x in hl_raw[:6] if str(x).strip()]
        if vis.get("kicker"):
            res["kicker"] = str(vis.get("kicker"))
        if vis.get("authorOrSource"):
            res["authorOrSource"] = str(vis.get("authorOrSource"))
        return res

    if vtype == "glitch-alert-text":
        severity = "accent" if str(vis.get("severity") or "danger").strip() == "accent" else "danger"
        res = {
            "type": "glitch-alert-text",
            "headline": _str_or_default(vis, "headline", narration[:28] or "注意潛在風險"),
            "tag": _str_or_default(vis, "tag", "WARNING"),
            "severity": severity,
        }
        if vis.get("subline"):
            res["subline"] = str(vis.get("subline"))
        return res

    if vtype == "floating-word-cloud":
        c_raw = vis.get("chips") if isinstance(vis.get("chips"), list) else []
        chips = []
        for idx, c in enumerate(c_raw[:10]):
            if isinstance(c, dict):
                chip_obj: dict[str, Any] = {
                    "text": str(c.get("text") or f"關鍵詞 {idx + 1}"),
                    "highlight": bool(c.get("highlight", False)),
                }
                if c.get("icon"):
                    chip_obj["icon"] = fix_icon(c.get("icon"), "zap")
                chips.append(chip_obj)
            elif isinstance(c, str) and c.strip():
                chips.append({"text": c.strip(), "highlight": idx == 0})
        if not chips:
            chips = [
                {"text": "核心重點", "icon": "zap", "highlight": True},
                {"text": "關鍵架構", "icon": "layers", "highlight": False},
                {"text": "高效落地", "icon": "check", "highlight": False},
            ]
        res = {
            "type": "floating-word-cloud",
            "chips": chips,
        }
        if vis.get("heading"):
            res["heading"] = str(vis.get("heading"))
        if vis.get("centerWord"):
            res["centerWord"] = str(vis.get("centerWord"))
        return res

    if vtype == "custom-svg":
        l_raw = vis.get("svgLayers") if isinstance(vis.get("svgLayers"), list) else []
        layers = [sanitize_svg_layer_py(x) for x in l_raw[:6]]
        layers = [x for x in layers if x]
        if not layers:
            layers = [
                '<rect x="180" y="140" width="1240" height="480" rx="28" fill="rgba(25,101,162,0.18)" stroke="#47A8F5" stroke-width="3" />',
                f'<text x="800" y="390" text-anchor="middle" fill="#FFFFFF" font-size="40" font-weight="900">{str(vis.get("title") or narration[:20] or "原創向量圖解").replace("<", "").replace(">", "")}</text>',
            ]
        motion = str(vis.get("motion") or "stagger-up")
        if motion not in ("stagger-up", "zoom-in", "float"):
            motion = "stagger-up"
        vb = str(vis.get("viewBox") or "0 0 1600 760").strip()
        if not re.match(r"^-?\d+(?:\.\d+)?(?:\s+-?\d+(?:\.\d+)?){3}$", vb):
            vb = "0 0 1600 760"
        res = {
            "type": "custom-svg",
            "viewBox": vb,
            "svgLayers": layers,
            "motion": motion,
        }
        if vis.get("title"):
            res["title"] = str(vis.get("title"))
        if vis.get("subtitle"):
            res["subtitle"] = str(vis.get("subtitle"))
        return res

    return None


def convert_extra_visual_dict(
    target_type: str,
    title: str,
    sub: str,
    items: list[tuple[str, str, str]],
    narration: str,
    fix_icon: Any,
) -> dict[str, Any] | None:
    """當去重器或降級流程需要把舊 visual 轉換為 29 種新積木時使用"""
    if target_type not in EXTRA_VISUAL_SCHEMAS:
        return None
    while len(items) < 4:
        items.append((f"關鍵重點 {len(items) + 1}", narration[:26] or "核心解析", "zap"))

    if target_type == "command-palette-hook":
        return sanitize_extra_visual(target_type, {
            "headline": title,
            "triggerKey": "/run",
            "commands": [{"cmd": f"/step-{i + 1}", "desc": t, "tag": "AUTO"} for i, (t, _, _) in enumerate(items[:3])],
        }, narration, fix_icon)
    if target_type == "terminal-error-hook":
        return sanitize_extra_visual(target_type, {
            "windowTitle": "zsh — prod",
            "commandLine": "run verify --strict",
            "errorLines": [f"ERR! {t}" for t, _, _ in items[:3]],
            "headline": title,
            "solutionBadge": sub or "標準化防呆解法",
        }, narration, fix_icon)
    if target_type == "kinetic-metric-hook":
        return sanitize_extra_visual(target_type, {
            "metricValue": "10x",
            "metricLabel": items[0][0],
            "headline": title,
            "subheadline": sub or narration[:32],
            "accentBadge": "KEY IMPACT",
        }, narration, fix_icon)
    if target_type == "kinetic-word-stack":
        return sanitize_extra_visual(target_type, {
            "words": [t[:12] for t, _, _ in items[:3]],
            "punchline": title,
            "subheadline": sub or narration[:32],
        }, narration, fix_icon)
    if target_type == "bento-teaser-hook":
        return sanitize_extra_visual(target_type, {
            "headline": title,
            "badge": "OVERVIEW",
            "teasers": [{"title": t, "tag": f"0{i + 1}", "icon": ic} for i, (t, _, ic) in enumerate(items[:4])],
        }, narration, fix_icon)
    if target_type == "tldr-banner":
        return sanitize_extra_visual(target_type, {
            "badge": "TL;DR · 核心結論",
            "statement": title,
            "supportingLine": sub or narration[:40],
            "icon": "zap",
        }, narration, fix_icon)
    if target_type == "myth-vs-reality":
        return sanitize_extra_visual(target_type, {
            "heading": title,
            "pairs": [
                {"myth": items[0][0], "reality": items[1][0]},
                {"myth": items[2][0], "reality": items[3][0]},
            ],
        }, narration, fix_icon)
    if target_type == "glossary-cards":
        return sanitize_extra_visual(target_type, {
            "heading": title,
            "terms": [{"term": t, "tag": "CORE", "definition": d or narration[:26]} for t, d, _ in items[:4]],
        }, narration, fix_icon)
    if target_type == "kinetic-text":
        return sanitize_extra_visual(target_type, {
            "kicker": "KEY STATEMENT",
            "text": title,
            "effect": "bounce",
            "highlightWords": [items[0][0][:10]] if items else [],
            "subline": sub or narration[:36],
        }, narration, fix_icon)
    if target_type == "big-word-impact":
        return sanitize_extra_visual(target_type, {
            "kicker": "CORE CONCEPT",
            "word": title[:8],
            "subline": sub or narration[:38],
        }, narration, fix_icon)
    if target_type == "typewriter-highlight":
        return sanitize_extra_visual(target_type, {
            "kicker": "KEY INSIGHT",
            "text": narration[:64] or title,
            "highlights": [title[:12]] if title else [],
        }, narration, fix_icon)
    if target_type == "glitch-alert-text":
        return sanitize_extra_visual(target_type, {
            "tag": "WARNING",
            "headline": title,
            "subline": sub or narration[:36],
        }, narration, fix_icon)
    if target_type == "floating-word-cloud":
        return sanitize_extra_visual(target_type, {
            "heading": title,
            "chips": [{"text": t[:14], "icon": ic, "highlight": i == 0} for i, (t, _, ic) in enumerate(items[:4])],
        }, narration, fix_icon)

    # 其餘新積木直接交由 sanitize_extra_visual 以 title/narration 生成結構化預設值
    return sanitize_extra_visual(target_type, {"heading": title, "title": title, "subtitle": sub}, narration, fix_icon)
