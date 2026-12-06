# Tech Explainer Studio — 視覺積木完整圖鑑（101 + 1 種）

> 本文檔依據程式碼權威定義自動彙整，涵蓋目前專案內建之 **101 個標準視覺積木** ＋ **1 個 `custom-svg` 自由繪圖積木**（共 **102 個**），提供分類總覽、適用場景、核心欄位與對應 React/Remotion 元件檔案。

- **型別權威來源**：[`src/types/episode.ts`](../src/types/episode.ts)
- **播放器派發引擎**：[`src/components/EpisodePlayer.tsx`](../src/components/EpisodePlayer.tsx)
- **工作台目錄與範例**：[`workbench/ui/visualCatalog.ts`](../workbench/ui/visualCatalog.ts)

---

## 一、分類總覽與數量統計

| 分類代碼 | 分類名稱 | 積木數量 | 核心用途定位 |
| :--- | :--- | :---: | :--- |
| `intro` | 🌟 開場破題 | **10** | 用於影片開場前 5 秒搶抓注意力（Hook）、大章節過場聚光燈，或全片綱要定調。 |
| `compare` | ⚖️ 對比決策 | **12** | 用於呈現「舊做法 vs 新方案」、「優缺點權衡」、「多維度矩陣評比」與「技術選型取捨」。 |
| `flow` | 🔄 流程看板 | **12** | 用於拆解「執行步驟」、「演進時間軸」、「資料流拓撲」、「狀態轉換」與「DevOps / 事件管線」。 |
| `data` | 📊 數據趨勢 | **15** | 用於視覺化「效能實測數據」、「趨勢走勢」、「佔比結構」、「長尾延遲」與「熱力分布」。 |
| `tech` | 💻 系統技術 | **13** | 專為工程師與技術架構設計，涵蓋程式碼 Diff、API、DB Schema、時序圖、網路握手與容器拓撲。 |
| `callout` | 💡 重點踩坑 | **9** | 用於「重點條列總結」、「常見迷思糾偏」、「踩坑警告與正解」、「FAQ 問答」與「術語詞典」。 |
| `structure` | 🏛️ 結構根因 | **9** | 用於拆解「模組相依性」、「系統分層」、「根因魚骨圖」、「組織／樹狀架構」與「流量桑基圖」。 |
| `mockup` | 📱 互動推播 | **6** | 模擬真實操作介面（對話、瀏覽器、手機、IDE、通知推播）。 |
| `image` | 🖼️ 圖影解說 | **7** | 將實際截圖、錄影短片或情境底圖放上舞台，搭配聚光燈放大、游標點擊、圖文並列或節目名牌解析。 |
| `typography` | ✍️ 文字動態 | **8** | 專注於「純文字動態排印（Kinetic Typography）」，不依賴複雜圖表，以字體節奏、打字機、故障風、跑馬燈、翻牌與關鍵字氣泡製造強烈焦點。 |
| `custom` | 🎨 自由繪圖 | **1** | 自由創作逃生門：當 101 個標準積木仍無法表達特殊構圖時，可直接撰寫分層 SVG 與動態參數。 |
| **合計** | **全專案視覺積木** | **102** | **101 個標準積木 ＋ 1 個 `custom-svg` 自由繪圖積木** |

---

## 二、各分類積木完整清單

### 1. 🌟 開場破題（`intro`，共 10 個）

> 用於影片開場前 5 秒搶抓注意力（Hook）、大章節過場聚光燈，或全片綱要定調。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `hero-orbit` | **星軌開場破題** | 旋轉星軌四芒星＋漂浮膠囊徽章，適合開場與章節大破題 | `headline`: `string`<br>`subheadline`: `string`<br>`badges`: `FloatingBadge[]` | [`HeroOrbitScene`](../src/components/blocks/HeroCallout.tsx) (`HeroCallout.tsx`) |
| 2 | `quote-callout` | **巨型引號金句卡** | 震撼大字金句＋出處標註，適合核心觀點定調與結尾昇華 | `quote`: `string`<br>`author?`: `string`<br>`roleOrSource?`: `string`<br>`badge?`: `string` | [`QuoteCalloutScene`](../src/components/blocks/CalloutGridBlocks.tsx) (`CalloutGridBlocks.tsx`) |
| 3 | `chapter-spotlight` | **巨型章節聚光燈** | 巨型縷空編號＋聚光燈大標題與關鍵字標籤，適合章節轉場 | `chapterNum`: `string`<br>`kicker?`: `string`<br>`title`: `string`<br>`subtitle?`: `string`<br>`tags?`: `string[]` | [`ChapterSpotlightScene`](../src/components/blocks/EditorialFeedBlocks.tsx) (`EditorialFeedBlocks.tsx`) |
| 4 | `split-headline` | **雙欄破題搶先看** | 左側震撼大標題＋右側三大重點預告卡，適合全片綱要導覽 | `kicker?`: `string`<br>`headline`: `string`<br>`subheadline?`: `string`<br>`previews`: `SplitPreviewPoint[]` | [`SplitHeadlineScene`](../src/components/blocks/EditorialFeedBlocks.tsx) (`EditorialFeedBlocks.tsx`) |
| 5 | `command-palette-hook` | **指令面板喚醒開場** | 擬真輸入框打字喚出 Command Palette 選單，最適合 CLI／快捷鍵／AI 技能教學開場 | `headline`: `string`<br>`triggerKey`: `string`<br>`commands`: `CommandPaletteItem[]` | [`CommandPaletteHookScene`](../src/components/blocks/IntroHookBlocks.tsx) (`IntroHookBlocks.tsx`) |
| 6 | `terminal-error-hook` | **終端機報錯痛點開場** | 深色終端機印出紅色 ERR! 警報，最後彈出解決方案膠囊破題，適合除錯與避坑主題 | `windowTitle`: `string`<br>`commandLine`: `string`<br>`errorLines`: `string[]`<br>`headline`: `string`<br>`solutionBadge`: `string` | [`TerminalErrorHookScene`](../src/components/blocks/IntroHookBlocks.tsx) (`IntroHookBlocks.tsx`) |
| 7 | `kinetic-metric-hook` | **巨型數據衝擊開場** | 佔滿焦點的跳動大數字＋動態發光環，最適合效能優化、成本下降開場 | `metricValue`: `string`<br>`metricLabel`: `string`<br>`headline`: `string`<br>`subheadline?`: `string`<br>`accentBadge?`: `string` | [`KineticMetricHookScene`](../src/components/blocks/IntroHookBlocks.tsx) (`IntroHookBlocks.tsx`) |
| 8 | `kinetic-word-stack` | **動態關鍵字快閃堆疊** | 痛點短詞依序堆疊退灰，最後以主題亮色放大定格核心主張，節奏明快 | `words`: `string[]`<br>`punchline`: `string`<br>`subheadline?`: `string` | [`KineticWordStackScene`](../src/components/blocks/IntroHookBlocks.tsx) (`IntroHookBlocks.tsx`) |
| 9 | `bento-teaser-hook` | **多格縮圖預告開場** | 不對稱 Bento 預覽格依序點亮，適合大型功能總覽與多章節完整教學 | `headline`: `string`<br>`badge?`: `string`<br>`teasers`: `BentoTeaserItem[]` | [`BentoTeaserHookScene`](../src/components/blocks/IntroHookBlocks.tsx) (`IntroHookBlocks.tsx`) |

### 2. ⚖️ 對比決策（`compare`，共 12 個）

> 用於呈現「舊做法 vs 新方案」、「優缺點權衡」、「多維度矩陣評比」與「技術選型取捨」。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `comparison-split` | **左右雙卡 PK 對比** | 左紅痛點 vs 右亮優勢雙卡對決，定位差異一目了然 | `heading?`: `string`<br>`left`: `SplitCardData`<br>`right`: `SplitCardData` | [`ComparisonSplit`](../src/components/blocks/ComparisonSplit.tsx) (`ComparisonSplit.tsx`) |
| 2 | `before-after` | **前後演進對照卡** | 改造前多項痛點 ➔ 發光箭頭與效益徽章 ➔ 改造後升級清單 | `heading?`: `string`<br>`beforeTitle`: `string`<br>`beforePoints`: `string[]`<br>`afterTitle`: `string`<br>`afterPoints`: `string[]`<br>`impactBadge?`: `string` | [`BeforeAfterScene`](../src/components/blocks/TimelineEvolutionBlocks.tsx) (`TimelineEvolutionBlocks.tsx`) |
| 3 | `mode-toggle` | **視窗滑動開關切換** | macOS 視窗內膠囊開關動態滑動並觸發點擊音效 | `windowTitle`: `string`<br>`leftLabel`: `string`<br>`rightLabel`: `string`<br>`leftDesc`: `string`<br>`rightDesc`: `string`<br>`switchRatio?`: `number` | [`ModeToggleScene`](../src/components/blocks/MacWindow.tsx) (`MacWindow.tsx`) |
| 4 | `checklist-table` | **多維度總結對照表** | 多列維度雙欄紅叉 vs 綠勾總結比較表 | `leftHeader`: `string`<br>`rightHeader`: `string`<br>`rows`: `ChecklistRow[]` | [`ChecklistTable`](../src/components/blocks/ChecklistTable.tsx) (`ChecklistTable.tsx`) |
| 5 | `quadrant-matrix` | **2×2 象限散點矩陣** | 雙軸四象限散點定位＋右上黃金象限高亮，適合優先順序與技術選型 | `heading`: `string`<br>`xAxisLeft`: `string`<br>`xAxisRight`: `string`<br>`yAxisBottom`: `string`<br>`yAxisTop`: `string`<br>`quadrantLabels?`: `string[]`<br>`items`: `QuadrantPlotItem[]` | [`QuadrantMatrixScene`](../src/components/blocks/DecisionCompareBlocks.tsx) (`DecisionCompareBlocks.tsx`) |
| 6 | `pros-cons` | **優缺點雙欄權衡卡** | 左綠勾優勢 vs 右紅警限制＋底部決策結論膠囊，適合客觀評估 | `heading`: `string`<br>`prosTitle?`: `string`<br>`pros`: `string[]`<br>`consTitle?`: `string`<br>`cons`: `string[]`<br>`verdict?`: `string` | [`ProsConsScene`](../src/components/blocks/DecisionCompareBlocks.tsx) (`DecisionCompareBlocks.tsx`) |
| 7 | `three-tier-cards` | **三欄方案並列卡** | 輕量／標準／旗艦三欄並列且主推款浮起發光，適合版本與架構分級 | `heading`: `string`<br>`tiers`: `TierCardItem[]` | [`ThreeTierCardsScene`](../src/components/blocks/DecisionCompareBlocks.tsx) (`DecisionCompareBlocks.tsx`) |
| 8 | `slider-spectrum` | **連續光譜定位軸** | 左右極端光譜漸層軌道＋上下交錯標記點，適合展示技術選型的連續光譜 | `heading`: `string`<br>`leftPole`: `string`<br>`rightPole`: `string`<br>`markers`: `SpectrumMarkerItem[]` | [`SliderSpectrumScene`](../src/components/blocks/CompareDecisionExtraBlocks.tsx) (`CompareDecisionExtraBlocks.tsx`) |
| 9 | `tradeoff-triangle` | **不可能三角取捨圖** | 三頂點架構張力圖＋高亮取捨邊線與決策卡，適合 CAP 定理與工程權衡 | `heading`: `string`<br>`vertices`: `TradeoffVertexItem[]`<br>`focusEdge?`: `'top-left' \| 'top-right' \| 'bottom' \| 'center'`<br>`focusNote`: `string` | [`TradeoffTriangleScene`](../src/components/blocks/CompareDecisionExtraBlocks.tsx) (`CompareDecisionExtraBlocks.tsx`) |
| 10 | `matrix-feature-map` | **多維功能打勾矩陣** | 多方案 × 多能力維度支援矩陣（打勾／部分／無），適合方案選型評比 | `heading`: `string`<br>`columns`: `string[]`<br>`highlightColIndex?`: `number`<br>`rows`: `MatrixFeatureRow[]` | [`MatrixFeatureMapScene`](../src/components/blocks/CompareDecisionExtraBlocks.tsx) (`CompareDecisionExtraBlocks.tsx`) |
| 11 | `versus-scoreboard` | **多回合 PK 計分板** | 雙方總分計分板＋多回合雙向分數條對決，適合框架／方案實測評比 | `heading`: `string`<br>`leftName`: `string`<br>`rightName`: `string`<br>`rounds`: `VersusRoundItem[]`<br>`verdictBadge?`: `string` | [`VersusScoreboardScene`](../src/components/blocks/CompareDecisionExtraBlocks.tsx) (`CompareDecisionExtraBlocks.tsx`) |

### 3. 🔄 流程看板（`flow`，共 12 個）

> 用於拆解「執行步驟」、「演進時間軸」、「資料流拓撲」、「狀態轉換」與「DevOps / 事件管線」。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `step-pipeline` | **橫向步驟流水線** | STEP 01 → 02 → 03 橫向卡片依序推進 | `heading`: `string`<br>`steps`: `PipelineStepItem[]` | [`StepPipelineScene`](../src/components/blocks/StepPipelineScene.tsx) (`StepPipelineScene.tsx`) |
| 2 | `milestone-timeline` | **演進時間軸里程碑** | 發光橫軸進度軌＋上下交錯里程碑節點卡 | `heading`: `string`<br>`milestones`: `MilestoneNodeItem[]` | [`MilestoneTimelineScene`](../src/components/blocks/TimelineEvolutionBlocks.tsx) (`TimelineEvolutionBlocks.tsx`) |
| 3 | `topology-flow` | **資料流拓撲連線圖** | 左多源輸入 → 中央核心引擎 → 右多目標輸出動態虛線流向 | `sources`: `TopologyNode[]`<br>`hub`: `TopologyNode`<br>`targets`: `TopologyNode[]` | [`TopologyScene`](../src/components/blocks/TopologyScene.tsx) (`TopologyScene.tsx`) |
| 4 | `funnel-flow` | **轉換與篩選漏斗圖** | 由寬至窄逐層過濾收斂，標註各階段比例指標 | `heading`: `string`<br>`stages`: `FunnelStageItem[]` | [`FunnelFlowScene`](../src/components/blocks/StructureRelationBlocks.tsx) (`StructureRelationBlocks.tsx`) |
| 5 | `swimlane-board` | **跨角色泳道交接圖** | 橫向分層角色泳道與步驟串聯，適合呈現跨系統或跨部門協作交接 | `heading`: `string`<br>`lanes`: `SwimlaneRowItem[]` | [`SwimlaneBoardScene`](../src/components/blocks/ProcessStateBlocks.tsx) (`ProcessStateBlocks.tsx`) |
| 6 | `loop-flywheel` | **閉環飛輪強化循環** | 旋轉虛線光環＋中心核心與環繞節點，適合呈現正向循環與持續演進 | `centerTitle`: `string`<br>`centerSub?`: `string`<br>`nodes`: `FlywheelNodeItem[]` | [`LoopFlywheelScene`](../src/components/blocks/ProcessStateBlocks.tsx) (`ProcessStateBlocks.tsx`) |
| 7 | `kanban-board` | **三欄 WIP 看板系統** | 待處理／進行中 WIP／已完成三欄任務看板，適合敏捷開發與產線排程 | `heading`: `string`<br>`columns`: `KanbanColumnItem[]` | [`KanbanBoardScene`](../src/components/blocks/ProcessStateBlocks.tsx) (`ProcessStateBlocks.tsx`) |
| 8 | `state-machine` | **狀態機轉換護欄圖** | 狀態節點＋條件中括號護欄箭頭，適合工作流狀態、重試機制與生命週期 | `heading`: `string`<br>`states`: `StateNodeItem[]`<br>`transitions`: `StateTransitionItem[]` | [`StateMachineScene`](../src/components/blocks/ProcessStateBlocks.tsx) (`ProcessStateBlocks.tsx`) |
| 9 | `cicd-pipeline` | **CI/CD 自動化品質管線** | 橫向交付階段＋每個關卡的品質門檻與狀態燈，適合 DevOps 與發版流程 | `heading`: `string`<br>`triggerLabel?`: `string`<br>`stages`: `CicdStageItem[]` | [`CicdPipelineScene`](../src/components/blocks/FlowStateExtraBlocks.tsx) (`FlowStateExtraBlocks.tsx`) |
| 10 | `branch-merge-flow` | **Git 分支與合併動線** | 多泳道 Git 分支樹與合併曲線，適合版控協作策略與熱修復流程 | `heading`: `string`<br>`mainBranchLabel?`: `string`<br>`nodes`: `BranchNodeItem[]` | [`BranchMergeFlowScene`](../src/components/blocks/FlowStateExtraBlocks.tsx) (`FlowStateExtraBlocks.tsx`) |
| 11 | `retry-backoff-loop` | **指數退避重試迴圈** | 等待時間呈指數階梯拉長的重試柱狀圖，適合講解網路韌性與雪崩防護 | `heading`: `string`<br>`policyBadge?`: `string`<br>`attempts`: `RetryAttemptItem[]` | [`RetryBackoffLoopScene`](../src/components/blocks/FlowStateExtraBlocks.tsx) (`FlowStateExtraBlocks.tsx`) |
| 12 | `event-bus-stream` | **發布／訂閱事件匯流排** | 左側發布者 ➔ 中央動態流動封包匯流排 ➔ 右側多訂閱者解耦架構 | `heading`: `string`<br>`publishers`: `string[]`<br>`busTopic`: `string`<br>`subscribers`: `string[]`<br>`eventPayload?`: `string` | [`EventBusStreamScene`](../src/components/blocks/FlowStateExtraBlocks.tsx) (`FlowStateExtraBlocks.tsx`) |

### 4. 📊 數據趨勢（`data`，共 15 個）

> 用於視覺化「效能實測數據」、「趨勢走勢」、「佔比結構」、「長尾延遲」與「熱力分布」。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `bar-chart` | **動態長條圖對比** | 橫向動態生長數值條＋單位與高亮勝出標記 | `heading`: `string`<br>`unit?`: `string`<br>`bars`: `BarChartItem[]` | [`BarChartScene`](../src/components/blocks/DataChartBlocks.tsx) (`DataChartBlocks.tsx`) |
| 2 | `stat-counter` | **大數字 KPI 看板** | 巨型跳動數字＋成長趨勢膠囊，視覺衝擊力最強 | `heading?`: `string`<br>`stats`: `StatMetricItem[]` | [`StatCounterScene`](../src/components/blocks/DataChartBlocks.tsx) (`DataChartBlocks.tsx`) |
| 3 | `donut-chart` | **動態圓環佔比圖** | SVG 多色圓環掃描動畫＋中心主數據與右側圖例卡 | `heading`: `string`<br>`centerValue`: `string`<br>`centerLabel`: `string`<br>`segments`: `DonutSegmentItem[]` | [`DonutChartScene`](../src/components/blocks/DataChartBlocks.tsx) (`DataChartBlocks.tsx`) |
| 4 | `line-trend` | **折線趨勢面積圖** | 漸層面積＋動態描繪折線與峰值高亮，適合呈現成長或良率走勢 | `heading`: `string`<br>`unit?`: `string`<br>`points`: `LineTrendPoint[]` | [`LineTrendScene`](../src/components/blocks/AdvancedChartBlocks.tsx) (`AdvancedChartBlocks.tsx`) |
| 5 | `radar-chart` | **多維蜘蛛網雷達圖** | 五維／六維能力多邊形展開＋基準虛線對照，適合綜合戰力評估 | `heading`: `string`<br>`seriesName?`: `string`<br>`baselineName?`: `string`<br>`axes`: `RadarAxisItem[]` | [`RadarChartScene`](../src/components/blocks/AdvancedChartBlocks.tsx) (`AdvancedChartBlocks.tsx`) |
| 6 | `gauge-meter` | **半圓稼動率儀表板** | 動態指針弧線掃描＋右側子指標卡，適合 OEE 稼動率、良率與健康度 | `heading`: `string`<br>`value`: `number`<br>`maxValue?`: `number`<br>`unit?`: `string`<br>`statusLabel`: `string`<br>`subMetrics`: `GaugeSubMetric[]` | [`GaugeMeterScene`](../src/components/blocks/AdvancedChartBlocks.tsx) (`AdvancedChartBlocks.tsx`) |
| 7 | `waterfall-chart` | **瀑布增減橋接圖** | 基準值經各項正負貢獻橋接至最終結果，適合耗時拆解與成本分析 | `heading`: `string`<br>`unit?`: `string`<br>`steps`: `WaterfallStepItem[]` | [`WaterfallChartScene`](../src/components/blocks/AdvancedChartBlocks.tsx) (`AdvancedChartBlocks.tsx`) |
| 8 | `heatmap-grid` | **矩陣熱力分布圖** | 依數值深淺著色的二維矩陣格，適合時段負載、風險與機台狀態分布 | `heading`: `string`<br>`colHeaders`: `string[]`<br>`rows`: `HeatmapRowItem[]` | [`HeatmapGridScene`](../src/components/blocks/AdvancedChartBlocks.tsx) (`AdvancedChartBlocks.tsx`) |
| 9 | `flamegraph-profile` | **效能火焰圖耗時分析** | 多層呼叫堆疊橫條＋紅色瓶頸區段高亮，適合剖析 CPU 與請求延遲熱點 | `heading`: `string`<br>`totalDurationLabel?`: `string`<br>`spans`: `FlameSpanItem[]` | [`FlamegraphProfileScene`](../src/components/blocks/DataTrendExtraBlocks.tsx) (`DataTrendExtraBlocks.tsx`) |
| 10 | `cohort-retention` | **留存率階梯熱表** | 同期群（Cohort）逐週留存階梯熱力表，適合產品成長與版本成效追蹤 | `heading`: `string`<br>`periods`: `string[]`<br>`rows`: `CohortRowItem[]` | [`CohortRetentionScene`](../src/components/blocks/DataTrendExtraBlocks.tsx) (`DataTrendExtraBlocks.tsx`) |
| 11 | `sparkline-kpi-strip` | **迷你趨勢線 KPI 橫條** | 多張關鍵 KPI 指標卡各附一條動態折線，一眼看穿數字與近期走勢 | `heading`: `string`<br>`items`: `SparklineKpiItem[]` | [`SparklineKpiStripScene`](../src/components/blocks/DataTrendExtraBlocks.tsx) (`DataTrendExtraBlocks.tsx`) |
| 12 | `latency-percentile` | **P50/P95/P99 延遲分布** | 含 SLA 警戒虛線的長尾延遲橫條圖，適合講解為什麼不能只看平均值 | `heading`: `string`<br>`slaTargetMs?`: `number`<br>`buckets`: `LatencyBucketItem[]` | [`LatencyPercentileScene`](../src/components/blocks/DataTrendExtraBlocks.tsx) (`DataTrendExtraBlocks.tsx`) |

### 5. 💻 系統技術（`tech`，共 13 個）

> 專為工程師與技術架構設計，涵蓋程式碼 Diff、API、DB Schema、時序圖、網路握手與容器拓撲。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `code-diff` | **程式碼紅綠 Diff 視窗** | macOS 視窗展示修改前後程式碼或設定檔紅刪綠增對比 | `windowTitle`: `string`<br>`language?`: `string`<br>`lines`: `CodeDiffLine[]` | [`CodeDiffScene`](../src/components/blocks/TechCodeBlocks.tsx) (`TechCodeBlocks.tsx`) |
| 2 | `sequence-diagram` | **API 互動時序圖** | 多系統角色垂直生命線＋橫向動態請求／回應飛梭箭頭 | `heading?`: `string`<br>`actors`: `string[]`<br>`messages`: `SequenceMessageItem[]` | [`SequenceDiagramScene`](../src/components/blocks/TechCodeBlocks.tsx) (`TechCodeBlocks.tsx`) |
| 3 | `file-tree` | **專案目錄架構樹** | 左側縮排檔案樹高亮重點模組＋右側架構設計解說卡 | `windowTitle`: `string`<br>`entries`: `FileTreeEntry[]`<br>`calloutTitle?`: `string`<br>`calloutDesc?`: `string` | [`FileTreeScene`](../src/components/blocks/TechCodeBlocks.tsx) (`TechCodeBlocks.tsx`) |
| 4 | `system-prompt` | **終端機視窗＋權限膠囊** | 左側終端機指令輸出或系統護欄卡＋右側打勾／打叉權限清單 | `windowTitle`: `string`<br>`roleTitle`: `string`<br>`guardLabel`: `string`<br>`guardIcon?`: `IconName`<br>`terminalLines?`: `string[]`<br>`pills`: `PermissionPill[]` | [`SystemPromptScene`](../src/components/blocks/SystemPromptScene.tsx) (`SystemPromptScene.tsx`) |
| 5 | `sandbox-diagram` | **沙盒安全隔離邊界圖** | 外部探針＋粉紅動態虛線隔離牆＋內部受保護視窗 | `externalLabel`: `string`<br>`sandboxLabel`: `string`<br>`windowTitle`: `string`<br>`blockedText?`: `string` | [`SandboxDiagram`](../src/components/blocks/SandboxDiagram.tsx) (`SandboxDiagram.tsx`) |
| 6 | `api-endpoint` | **API 請求與回應雙窗** | 頂部路由狀態列＋左右 Request / Response JSON 對照，適合後端串接解說 | `method`: `string`<br>`endpoint`: `string`<br>`statusText?`: `string`<br>`latency?`: `string`<br>`requestLines`: `string[]`<br>`responseLines`: `string[]` | [`ApiEndpointScene`](../src/components/blocks/DevInfraBlocks.tsx) (`DevInfraBlocks.tsx`) |
| 7 | `db-schema` | **資料表 PK/FK 關聯卡** | 多張資料庫表格結構＋主鍵 PK／外鍵 FK 標章與關聯箭頭，適合資料建模 | `heading`: `string`<br>`relationLabel?`: `string`<br>`tables`: `DbSchemaTableItem[]` | [`DbSchemaScene`](../src/components/blocks/DevInfraBlocks.tsx) (`DevInfraBlocks.tsx`) |
| 8 | `architecture-layers` | **橫向系統分層架構** | 由上而下展示層／核心層／資料層水平模組堆疊，適合平台全景架構圖 | `heading`: `string`<br>`layers`: `ArchLayerItem[]` | [`ArchitectureLayersScene`](../src/components/blocks/DevInfraBlocks.tsx) (`DevInfraBlocks.tsx`) |
| 9 | `log-stream` | **即時監控日誌滾動流** | 深色終端機時間戳＋INFO/WARN/ERROR/OK 色標日誌流，適合除錯與監控實況 | `windowTitle`: `string`<br>`summaryBadge?`: `string`<br>`logs`: `LogStreamEntry[]` | [`LogStreamScene`](../src/components/blocks/DevInfraBlocks.tsx) (`DevInfraBlocks.tsx`) |
| 10 | `json-payload-inspector` | **JSON 欄位高亮剖析器** | 深色程式風巢狀 JSON 結構＋關鍵欄位高亮與右側白話註解 | `heading`: `string`<br>`endpointBadge?`: `string`<br>`fields`: `JsonFieldItem[]` | [`JsonPayloadInspectorScene`](../src/components/blocks/TechInfraExtraBlocks.tsx) (`TechInfraExtraBlocks.tsx`) |
| 11 | `dns-tls-handshake` | **網路請求握手多跳圖** | 逐跳展示 DNS、TCP、TLS 與 HTTP 往返耗時，適合網路底層原理解說 | `heading`: `string`<br>`hops`: `HandshakeHopItem[]`<br>`totalLatencyBadge?`: `string` | [`DnsTlsHandshakeScene`](../src/components/blocks/TechInfraExtraBlocks.tsx) (`TechInfraExtraBlocks.tsx`) |
| 12 | `memory-heap-layout` | **記憶體／快取分層圖** | 由快到慢展示 L1/L2、RAM、Redis、SSD 等容量與速度分層對比 | `heading`: `string`<br>`tiers`: `MemoryTierItem[]` | [`MemoryHeapLayoutScene`](../src/components/blocks/TechInfraExtraBlocks.tsx) (`TechInfraExtraBlocks.tsx`) |
| 13 | `docker-compose-stack` | **容器微服務拓撲卡** | 虛線容器網路框內並列展示各微服務映像、連接埠與依賴關係 | `heading`: `string`<br>`networkLabel?`: `string`<br>`services`: `DockerServiceItem[]` | [`DockerComposeStackScene`](../src/components/blocks/TechInfraExtraBlocks.tsx) (`TechInfraExtraBlocks.tsx`) |

### 6. 💡 重點踩坑（`callout`，共 9 個）

> 用於「重點條列總結」、「常見迷思糾偏」、「踩坑警告與正解」、「FAQ 問答」與「術語詞典」。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `feature-grid` | **多格特色 Bento 網格** | 3～6 格玻璃擬態圖示卡片網格，適合盤點多功能亮點 | `heading`: `string`<br>`items`: `FeatureGridCardItem[]` | [`FeatureGridScene`](../src/components/blocks/CalloutGridBlocks.tsx) (`CalloutGridBlocks.tsx`) |
| 2 | `prompt-template` | **黃金規則清單視窗** | macOS 視窗內逐條彈出標籤與重點說明清單 | `windowTitle`: `string`<br>`headerBadge`: `string`<br>`rules`: `PromptRuleItem[]` | [`PromptTemplateScene`](../src/components/blocks/PromptTemplateScene.tsx) (`PromptTemplateScene.tsx`) |
| 3 | `faq-cards` | **Q&A 問答解惑卡組** | 醒目 Q 提問＋A 解答雙層卡片，適合破除迷思與常見問題 | `heading?`: `string`<br>`items`: `FaqPairItem[]` | [`FaqCardsScene`](../src/components/blocks/CalloutGridBlocks.tsx) (`CalloutGridBlocks.tsx`) |
| 4 | `warning-pitfall` | **踩坑警報與正解卡** | 上方紅框常見地雷＋下方綠框最佳實踐解法，適合技術避坑指南 | `heading?`: `string`<br>`pitfallTitle`: `string`<br>`pitfallDesc`: `string`<br>`fixTitle`: `string`<br>`fixDesc`: `string`<br>`tipBadge?`: `string` | [`WarningPitfallScene`](../src/components/blocks/EditorialFeedBlocks.tsx) (`EditorialFeedBlocks.tsx`) |
| 5 | `key-takeaways` | **編號精華總結清單** | 醒目 01/02/03 編號橫幅重點條列，極適合章節小結與片尾收斂回顧 | `heading`: `string`<br>`badge?`: `string`<br>`takeaways`: `TakeawayRowItem[]` | [`KeyTakeawaysScene`](../src/components/blocks/EditorialFeedBlocks.tsx) (`EditorialFeedBlocks.tsx`) |
| 6 | `myth-vs-reality` | **常見迷思 vs 現實真相** | 左紅迷思 ➔ 右綠真相成對破除，適合觀念翻轉與技術糾偏 | `heading`: `string`<br>`pairs`: `MythRealityPairItem[]` | [`MythVsRealityScene`](../src/components/blocks/CalloutExtraBlocks.tsx) (`CalloutExtraBlocks.tsx`) |
| 7 | `tldr-banner` | **一句話超濃縮橫幅** | 大字留白衝擊型橫幅，最適合穿插在兩張高密度圖表之間當視覺呼吸點 | `badge?`: `string`<br>`statement`: `string`<br>`supportingLine?`: `string`<br>`icon?`: `IconName` | [`TldrBannerScene`](../src/components/blocks/CalloutExtraBlocks.tsx) (`CalloutExtraBlocks.tsx`) |
| 8 | `glossary-cards` | **核心術語快查詞典卡** | 雙欄術語定義＋白話比喻卡，適合快速建立觀眾共同詞彙背景 | `heading`: `string`<br>`terms`: `GlossaryTermItem[]` | [`GlossaryCardsScene`](../src/components/blocks/CalloutExtraBlocks.tsx) (`CalloutExtraBlocks.tsx`) |

### 7. 🏛️ 結構根因（`structure`，共 9 個）

> 用於拆解「模組相依性」、「系統分層」、「根因魚骨圖」、「組織／樹狀架構」與「流量桑基圖」。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `hex-swarm` | **六邊形蜂巢協作矩陣** | 中心主控六邊形＋外圍 6 顆子節點發光連線矩陣 | `centerLabel`: `string`<br>`workerLabels`: `string[]`<br>`title`: `string`<br>`subtitle?`: `string` | [`HexSwarmScene`](../src/components/blocks/HexSwarmScene.tsx) (`HexSwarmScene.tsx`) |
| 2 | `mind-map` | **放射狀心智架構圖** | 中央主題圓盤＋貝茲曲線放射連接四周子節點卡片 | `centerTitle`: `string`<br>`centerSub?`: `string`<br>`branches`: `MindMapBranchItem[]` | [`MindMapScene`](../src/components/blocks/StructureRelationBlocks.tsx) (`StructureRelationBlocks.tsx`) |
| 3 | `pyramid-layers` | **金字塔分層架構圖** | 由底層地基至頂層應用逐層堆疊亮起的分層架構 | `heading?`: `string`<br>`layers`: `PyramidLayerItem[]` | [`PyramidLayersScene`](../src/components/blocks/StructureRelationBlocks.tsx) (`StructureRelationBlocks.tsx`) |
| 4 | `fishbone-cause` | **魚骨圖根因分析** | 上下四大成因骨幹匯聚至右側問題魚頭，極適合故障復盤與異常根因拆解 | `effectTitle`: `string`<br>`categories`: `FishboneCategoryItem[]` | [`FishboneCauseScene`](../src/components/blocks/RootCauseTreeBlocks.tsx) (`RootCauseTreeBlocks.tsx`) |
| 5 | `venn-diagram` | **雙圓交集文氏圖** | 左右雙圓動態靠攏聚焦中央黃金交集核心，適合跨領域定位與共通點分析 | `heading`: `string`<br>`leftCircle`: `VennSideData`<br>`rightCircle`: `VennSideData`<br>`overlapTitle`: `string`<br>`overlapDesc?`: `string` | [`VennDiagramScene`](../src/components/blocks/RootCauseTreeBlocks.tsx) (`RootCauseTreeBlocks.tsx`) |
| 6 | `org-tree` | **樹狀層級拆解圖** | 頂層根節點正交分叉展開多個子系統卡片，適合組織分工與模組拆解 | `rootTitle`: `string`<br>`rootSub?`: `string`<br>`childrenNodes`: `OrgTreeChildNode[]` | [`OrgTreeScene`](../src/components/blocks/RootCauseTreeBlocks.tsx) (`RootCauseTreeBlocks.tsx`) |
| 7 | `sankey-flow` | **桑基分流比例圖** | 依權重粗細繪製平滑分流寬帶，適合流量去向、能源分配與預算拆解 | `heading`: `string`<br>`sourceTitle`: `string`<br>`sourceTotal`: `string`<br>`flows`: `SankeyBranchFlow[]` | [`SankeyFlowScene`](../src/components/blocks/RootCauseTreeBlocks.tsx) (`RootCauseTreeBlocks.tsx`) |
| 8 | `dependency-chord` | **模組依賴弧線圖** | 圓環模組節點＋中心貝茲依賴弧線與紅色循環依賴告警，適合架構解耦剖析 | `heading`: `string`<br>`modules`: `string[]`<br>`links`: `DependencyLinkItem[]` | [`DependencyChordScene`](../src/components/blocks/StructureExtraBlocks.tsx) (`StructureExtraBlocks.tsx`) |
| 9 | `layer-onion-rings` | **同心圓洋蔥架構圖** | 由核心領域層逐層向外包覆的同心圓架構圖，適合 Clean / Hexagonal 架構解說 | `heading`: `string`<br>`rings`: `OnionRingItem[]` | [`LayerOnionRingsScene`](../src/components/blocks/StructureExtraBlocks.tsx) (`StructureExtraBlocks.tsx`) |

### 8. 📱 互動推播（`mockup`，共 6 個）

> 模擬真實操作介面（對話、瀏覽器、手機、IDE、通知推播）。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `chat-bubbles` | **AI 雙向對話泡泡視窗** | 模擬使用者提問與 AI／系統助理一來一往對話情境 | `windowTitle`: `string`<br>`messages`: `ChatBubbleMessage[]` | [`ChatBubblesScene`](../src/components/blocks/MockupContextBlocks.tsx) (`MockupContextBlocks.tsx`) |
| 2 | `browser-mockup` | **瀏覽器網頁看板示意** | 擬真瀏覽器網址列＋狀態綠燈＋三欄即時指標卡片畫面 | `url`: `string`<br>`pageTitle`: `string`<br>`statusBadge?`: `string`<br>`cards`: `BrowserCardItem[]` | [`BrowserMockupScene`](../src/components/blocks/MockupContextBlocks.tsx) (`MockupContextBlocks.tsx`) |
| 3 | `phone-mockup` | **行動 App 外框示意** | 左側直式手機動態島畫面＋右側重點操作亮點解說 | `appTitle`: `string`<br>`screenSubtitle?`: `string`<br>`screenItems`: `PhoneScreenItem[]`<br>`sidePoints`: `PhoneSidePoint[]` | [`PhoneMockupScene`](../src/components/blocks/MockupContextBlocks.tsx) (`MockupContextBlocks.tsx`) |
| 4 | `notification-feed` | **即時推播通知堆疊** | 時間軸推播卡片逐一彈出＋緊急紅框告警高亮，適合呈現事件通知情境 | `heading`: `string`<br>`channelLabel?`: `string`<br>`notifications`: `NotificationToastItem[]` | [`NotificationFeedScene`](../src/components/blocks/EditorialFeedBlocks.tsx) (`EditorialFeedBlocks.tsx`) |
| 5 | `ide-inline-diff` | **編輯器行內 AI 建議氣泡** | 模擬 IDE 行內 diff 紅刪綠增＋浮動 AI 建議氣泡與 Tab 自動套用動畫 | `fileName`: `string`<br>`contextBefore`: `string`<br>`removedLine`: `string`<br>`suggestedLine`: `string`<br>`aiPromptNote`: `string`<br>`acceptLabel?`: `string` | [`IdeInlineDiffScene`](../src/components/blocks/MockupExtraBlocks.tsx) (`MockupExtraBlocks.tsx`) |
| 6 | `toast-alert-stack` | **多層系統狀態 Toast 堆疊** | 由上而下錯峰滑入的 Info／Success／Warn／Error 狀態通知卡堆疊 | `heading`: `string`<br>`toasts`: `ToastAlertItem[]` | [`ToastAlertStackScene`](../src/components/blocks/MockupExtraBlocks.tsx) (`MockupExtraBlocks.tsx`) |

### 9. 🖼️ 圖影解說（`image`，共 7 個）

> 將實際截圖、錄影短片或情境底圖放上舞台，搭配聚光燈放大平移、圖文並列或節目名牌解析。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `image-spotlight` | **原圖聚光燈縮放標註** | 將原圖放進舞台，依序對焦指定區域進行平滑放大平移、聚光燈高亮與標籤解說 | `heading?`: `string`<br>`imagePath`: `string`<br>`caption?`: `string`<br>`zoomScale?`: `number`<br>`frameStyle?`: `ImageFrameStyle`<br>`focuses`: `ImageSpotlightFocus[]` | [`ImageSpotlightScene`](../src/components/blocks/ImageExplainBlocks.tsx) (`ImageExplainBlocks.tsx`) |
| 2 | `image-split` | **原圖＋重點圖文並列** | 左側（或右側）展示原圖或文件截圖，另一側搭配條列重點卡逐條登場 | `heading`: `string`<br>`imagePath`: `string`<br>`imageCaption?`: `string`<br>`badge?`: `string`<br>`layout?`: `'left' \| 'right'`<br>`frameStyle?`: `ImageFrameStyle`<br>`points`: `Array<object>` | [`ImageSplitScene`](../src/components/blocks/ImageExplainBlocks.tsx) (`ImageExplainBlocks.tsx`) |
| 3 | `image-cursor-walkthrough` | **滑鼠游標點擊演出** | 擬真滑鼠游標依序移動至截圖按鈕或區域，觸發點擊波紋、微縮放跟隨與操作說明 | `heading?`: `string`<br>`imagePath`: `string`<br>`caption?`: `string`<br>`zoomOnAction?`: `boolean`<br>`frameStyle?`: `ImageFrameStyle`<br>`steps`: `ImageCursorStep[]` | [`ImageCursorWalkthroughScene`](../src/components/blocks/ImageExplainBlocks.tsx) (`ImageExplainBlocks.tsx`) |
| 4 | `image-callout-pins` | **截圖 ①②③ 編號標註** | 截圖全景完整保留，依旁白節奏逐一彈出 ①②③ 發光編號圓點與右側解說清單 | `heading?`: `string`<br>`imagePath`: `string`<br>`caption?`: `string`<br>`frameStyle?`: `ImageFrameStyle`<br>`pins`: `ImageCalloutPin[]` | [`ImageCalloutPinsScene`](../src/components/blocks/ImageExplainBlocks.tsx) (`ImageExplainBlocks.tsx`) |
| 5 | `image-sequence-steps` | **多張截圖步驟輪播** | 單一幕內放入 2～5 張連續操作截圖，搭配頂部步驟進度條自動平滑切換 | `heading?`: `string`<br>`frameStyle?`: `ImageFrameStyle`<br>`steps`: `ImageSequenceStep[]` | [`ImageSequenceStepsScene`](../src/components/blocks/ImageExplainBlocks.tsx) (`ImageExplainBlocks.tsx`) |
| 6 | `video-clip` | **操作錄影短片嵌入** | 將實機錄製的 MP4 / WebM 操作短片嵌進 macOS 或 3D 視窗播放，支援倍速與靜音 | `heading?`: `string`<br>`videoPath`: `string`<br>`caption?`: `string`<br>`frameStyle?`: `ImageFrameStyle`<br>`muted?`: `boolean`<br>`loop?`: `boolean`<br>`startFromSec?`: `number`<br>`playbackRate?`: `number` | [`VideoClipScene`](../src/components/blocks/ImageExplainBlocks.tsx) (`ImageExplainBlocks.tsx`) |
| 7 | `lower-third-card` | **圖影底圖名牌卡** | 滿版背景圖（Ken Burns 微幅推鏡＋暗角漸層）搭配左下角節目級名牌與來源標籤 | `kicker?`: `string`<br>`title`: `string`<br>`subtitle?`: `string`<br>`badge?`: `string`<br>`icon?`: `IconName`<br>`imagePath?`: `string` | [`LowerThirdCardScene`](../src/components/blocks/MotionPackBlocks.tsx) (`MotionPackBlocks.tsx`) |

### 10. ✍️ 文字動態（`typography`，共 8 個）

> 專注於「純文字動態排印（Kinetic Typography）」，不依賴複雜圖表，以字體節奏、打字機、故障風、跑馬燈、翻牌與關鍵字氣泡製造強烈焦點。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `kinetic-text` | **萬用動態文字** | 純文字動態排印萬用積木，支援 bounce / reveal / glitch / typewriter / pulse / wave 六種特效 | `text`: `string`<br>`effect?`: `'bounce' \| 'reveal' \| 'glitch' \| 'typewriter' \| 'pulse' \| 'wave'`<br>`kicker?`: `string`<br>`subline?`: `string`<br>`highlightWords?`: `string[]`<br>`align?`: `'center' \| 'left'` | [`KineticTextScene`](../src/components/blocks/TypographyBlocks.tsx) (`TypographyBlocks.tsx`) |
| 2 | `big-word-impact` | **巨型單字衝擊** | 專為 1～6 字核心名詞或概念設計，超大字級＋背景巨型浮水印＋發光底線與副標 | `word`: `string`<br>`kicker?`: `string`<br>`subline?`: `string`<br>`watermark?`: `string`<br>`badge?`: `string` | [`BigWordImpactScene`](../src/components/blocks/TypographyBlocks.tsx) (`TypographyBlocks.tsx`) |
| 3 | `typewriter-highlight` | **打字機與螢光筆重點句** | 逐字敲出長句，並對指定關鍵字詞自動劃上發光螢光筆底線 | `text`: `string`<br>`highlights?`: `string[]`<br>`kicker?`: `string`<br>`authorOrSource?`: `string`<br>`showCursor?`: `boolean` | [`TypewriterHighlightScene`](../src/components/blocks/TypographyBlocks.tsx) (`TypographyBlocks.tsx`) |
| 4 | `glitch-alert-text` | **故障風警示標語** | RGB 色差分離＋掃描線震盪進場，適合痛點警告、破除迷思或關鍵轉折 | `headline`: `string`<br>`tag?`: `string`<br>`subline?`: `string`<br>`severity?`: `'danger' \| 'accent'` | [`GlitchAlertTextScene`](../src/components/blocks/TypographyBlocks.tsx) (`TypographyBlocks.tsx`) |
| 5 | `floating-word-cloud` | **漂浮關鍵字氣泡群** | 多個短詞膠囊依序彈出並微幅正弦波漂浮，適合技術關鍵字與痛點標籤盤點 | `heading?`: `string`<br>`centerWord?`: `string`<br>`chips`: `Array<object>` | [`FloatingWordCloudScene`](../src/components/blocks/TypographyBlocks.tsx) (`TypographyBlocks.tsx`) |
| 6 | `marquee-ribbon` | **雙向跑馬燈生態緞帶** | 上下雙向滾動關鍵字緞帶搭配中央主標膠囊，適合大量工具清單 | `heading?`: `string`<br>`centerHighlight?`: `string`<br>`topItems`: `string[]`<br>`bottomItems?`: `string[]` | [`MarqueeRibbonScene`](../src/components/blocks/MotionPackBlocks.tsx) (`MotionPackBlocks.tsx`) |
| 7 | `bubble-pop-callout` | **氣泡彈跳關鍵詞提示** | 核心大字搭配周圍彈跳彩色膠囊氣泡，輕快活潑總結多項特點 | `kicker?`: `string`<br>`mainWord`: `string`<br>`bubbles`: `Array<object>`<br>`subline?`: `string` | [`BubblePopCalloutScene`](../src/components/blocks/MotionPackBlocks.tsx) (`MotionPackBlocks.tsx`) |
| 8 | `split-flap-board` | **機械翻牌切換看板** | 機場時刻表風格機械翻牌切換前後狀態／版本 | `heading?`: `string`<br>`fromText`: `string`<br>`toText`: `string`<br>`tag?`: `string`<br>`subline?`: `string` | [`SplitFlapBoardScene`](../src/components/blocks/MotionPackBlocks.tsx) (`MotionPackBlocks.tsx`) |

> 註：其餘 5 個新增積木分別歸類於 `intro`（`countdown-timer-hook`）、`compare`（`flip-card-reveal`）、`data`（`circular-progress-rings`、`progress-bar-race`、`area-stack-chart`）與 `callout`（`animated-checklist`），皆實作於 [`MotionPackBlocks.tsx`](../src/components/blocks/MotionPackBlocks.tsx)。

### 11. 🎨 自由繪圖（`custom`，共 1 個）

> 自由創作逃生門：當 101 個標準積木仍無法表達特殊構圖時，可直接撰寫分層 SVG 與動態參數。

| # | `visual.type` | 中文名稱 | 視覺效果與適用場景 | 核心欄位（`?` 為選填） | 實作元件 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `custom-svg` | **自由繪圖分層 SVG 圖卡** | 自由創作逃生門：直接用分層 SVG 繪製原創不對稱構圖，自動賦予錯峰動畫與微浮動 | `title?`: `string`<br>`subtitle?`: `string`<br>`viewBox?`: `string`<br>`svgLayers`: `string[]`<br>`motion?`: `CustomSvgMotion` | [`CustomSvgScene`](../src/components/blocks/CustomSvgScene.tsx) (`CustomSvgScene.tsx`) |

---

## 三、共通規範與舞台搭配參數

### 1. 可用圖示（`IconName`）
定義於 [`src/components/IconResolver.tsx`](../src/components/IconResolver.tsx)，所有支援 `icon?: IconName` 的積木皆可使用以下 25 種圖示：

`star` · `zap` · `wand` · `check` · `alert` · `x` · `shield` · `lock` · `unlock` · `cpu` · `layers` · `terminal` · `code` · `git` · `folder` · `file` · `image` · `type` · `globe` · `laptop` · `smartphone` · `bot` · `wrench` · `thumbs-up` · `help`

### 2. 場景轉場（`SceneTransition`）
可在每幕 `transition` 欄位指定，若省略則由 [`EpisodePlayer.tsx`](../src/components/EpisodePlayer.tsx) 自動輪替不重複：
- `fade`：經典交叉淡入淡出
- `zoom-in`：強推進縮放進入（`0.76 → 1.0`）
- `slide-left`：大幅度橫向側滑切入（`380px → 0`）
- `slide-up`：由下往上大幅浮現（`220px → 0`）
- `blur-dissolve`：深景深模糊溶鏡（`24px → 0`）
- `wipe-right`：水平擦除展開（`clipPath` 由左向右拉開）
- `iris-reveal`：圓形光圈由中心向外擴散揭示
- `clock-wipe`：時鐘扇形旋轉掃描揭示
- `flip-3d`：3D 空間透視翻牌切入
- `none`：關閉轉場與微動態（適合需極度靜止對齊之簡報畫面）

### 3. 舞台背景紋理（`BgPattern`）
可在劇本頂層或章節層透過 `bgPattern` 指定（預設隨章節自動輪替）：
- `grid`：科技感細線網格
- `dots`：矩陣點陣
- `diagonal`：斜紋掃描線
- `none`：純淨底色（不疊加紋理）

### 4. `custom-svg` 安全淨化機制
`custom-svg` 積木內建前後端雙重安全淨化（[`CustomSvgScene.tsx`](../src/components/blocks/CustomSvgScene.tsx) 與 [`workbench/server/`](../workbench/server/)），會自動阻擋 `<script>`、`<iframe>`、`<foreignObject>`、所有 `on*` 事件屬性與外部圖片連結，確保 SVG 圖層安全且具備 `spring()` 錯峰彈出與微浮動效果。
