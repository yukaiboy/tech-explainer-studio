# Tech Explainer Studio — 視覺多樣性與 80 積木極限擴充規格書

> **撰寫目的**：解決影片產出時「同一個房間換簡報投影片」的視覺重複感，將積木庫從 **52 個擴充至實戰極限邊界值 80 個（+28 個）**，並同步升級轉場運鏡與 LLM 分層索引規範。
> **使用方式**：將本文件帶至公司最新專案後，可直接交給開發者或 AI Agent 依分類分批實作。

---

## 一、問題診斷摘要

目前專案已具備 **52 種** 視覺積木，重複感並非源自積木數量不足，而是來自以下三個底層原因：
1. **全域固定舞台（`StageCanvas.tsx`）**：光暈座標（`68% 36%`、`24% 72%`）、`64px` 方形網格與 24 顆粒子從頭到尾不隨章節變化。
2. **單一轉場與進場後定格（`EpisodePlayer.tsx`）**：所有分鏡統一只在最後 7 格做 `opacity: 1 -> 0` 淡出，且多數積木在進場 `spring` 結束後即完全靜止，缺乏持續性微動態。
3. **LLM 選角與節奏慣性**：LLM 偏好安全文字卡片（`feature-grid`、`step-pipeline`、`comparison-split` 等），且每個 Beat 台詞長度過度平均（6～10 秒），開場也高度集中於 `hero-orbit`。

---

## 二、需求項目 1：底層舞台與轉場運鏡升級

### 1.1 `StageCanvas.tsx`：章節呼吸感與背景變化
- **檔案**：`src/components/StageCanvas.tsx`
- **需求**：
  - 根據 `chapter?.badgeText` 或當前章節索引（`chapterIndex`），平滑過渡背景光暈的位置與大小（例如偶數章光暈偏移至左上／右下，奇數章位於右上／左下）。
  - 提供至少 3 種背景紋理變體（`grid` 64px 方格、`dots` 44px 微點陣、`diagonal` 極細斜線），隨章節自動輪替或由劇本指定。

### 1.2 `EpisodePlayer.tsx`：多樣化轉場與持續微動態（Ken Burns）
- **檔案**：`src/components/EpisodePlayer.tsx`、`src/types/episode.ts`
- **需求**：
  - 在 `ScriptBeatInput` 新增可選欄位 `transition?: 'fade' | 'zoom-in' | 'slide-left' | 'slide-up' | 'blur-dissolve'`（若未指定，則依 `beatIndex` 自動輪替，避免連續兩幕相同）。
  - 在 `BeatVisualRenderer` 實作對應進退場運鏡，並為整個 Beat 容器加入極輕微的持續微動態（例如 100% ➔ 102.5% 緩慢推進或極微幅視差浮動），避免進場動畫結束後畫面完全定格。

---

## 三、需求項目 2：擴充 5 種「開場與破題」新積木

> **實作鐵律**：所有動畫必須使用 `useCurrentFrame()` 與 `spring()` / `interpolate()`，禁止 `Math.random()` 或 CSS `transition`。
> 需同步更新 `src/types/episode.ts`（`VisualBlockSpec`）、`src/components/EpisodePlayer.tsx`（`VisualBlockDispatcher`）與對應元件檔。

### 2.1 `command-palette-hook`（指令面板喚醒開場）
- **適用場景**：CLI 工具、快捷鍵、AI 技能、開發者工作流教學。
- **視覺設計**：中央高質感擬真輸入框，游標閃爍打字觸發詞（如 `/` 或指令），瞬間上方彈出 Command Palette 選單，並依序流光高亮 3～4 個核心指令項目。
- **建議 TypeScript 型別**：
```ts
| {
    type: 'command-palette-hook';
    headline: string;
    triggerKey: string; // 例如 "/" 或 "⌘K"
    commands: Array<{
      cmd: string;
      desc: string;
      tag?: string;
    }>;
  }
```

### 2.2 `terminal-error-hook`（終端機報錯痛點開場）
- **適用場景**：除錯排查、資安防呆、重構避坑、系統穩定性主題。
- **視覺設計**：macOS 深色終端機視窗，逐行印出指令與紅色 `ERR!`／堆疊警報框，最後閃現解決方案膠囊徽章（`solutionBadge`）破題。
- **建議 TypeScript 型別**：
```ts
| {
    type: 'terminal-error-hook';
    windowTitle: string;
    commandLine: string;
    errorLines: string[];
    headline: string;
    solutionBadge: string;
  }
```

### 2.3 `kinetic-metric-hook`（巨型數據衝擊開場）
- **適用場景**：效能優化、成本下降、架構升級前後對比。
- **視覺設計**：佔滿視覺焦點的超大號跳動數字／倍率（如 `10x`、`94%`、`0.3s`），搭配動態發光環與簡短震撼副標。
- **建議 TypeScript 型別**：
```ts
| {
    type: 'kinetic-metric-hook';
    metricValue: string; // 例如 "10x" 或 "94%"
    metricLabel: string;
    headline: string;
    subheadline?: string;
    accentBadge?: string;
  }
```

### 2.4 `kinetic-word-stack`（動態關鍵字快閃堆疊開場）
- **適用場景**：痛點破冰、觀念翻轉、節奏明快的短影片開場。
- **視覺設計**：3～4 個大號痛點詞彙依時間節奏垂直堆疊或覆蓋快閃（舊詞退為半透明灰階），最後一句核心主張以主題亮色放大定格。
- **建議 TypeScript 型別**：
```ts
| {
    type: 'kinetic-word-stack';
    words: string[]; // 3~4 個短詞，例如 ["檔案散落", "版本衝突", "設定被洗掉"]
    punchline: string; // 最終亮色核心句
    subheadline?: string;
  }
```

### 2.5 `bento-teaser-hook`（多格縮圖預告開場）
- **適用場景**：大型功能總覽、多章節完整教學。
- **視覺設計**：不對稱 4～5 格 Bento 預覽卡片，隨旁白依序點亮並帶出本集核心關鍵詞與章節預告。
- **建議 TypeScript 型別**：
```ts
| {
    type: 'bento-teaser-hook';
    headline: string;
    badge?: string;
    teasers: Array<{
      title: string;
      tag: string;
      icon: IconName;
    }>;
  }
```

---

## 三之二、全類別積木極限擴充藍圖（52 ➔ 80 個，共 +28 個）

為達到實戰最佳極限邊界值（**80 個高辨識度積木**），各分類擴充配額與建議清單如下（含前述 5 個開場積木，合計 +28 個）：

| 分類 | 原有數量 | 新增數量 | 目標總數 | 新增積木 `type` 與視覺定位 |
| :--- | :---: | :---: | :---: | :--- |
| **1. 開場與破題** | 4 | **+5** | **9** | `command-palette-hook`、`terminal-error-hook`、`kinetic-metric-hook`、`kinetic-word-stack`、`bento-teaser-hook` |
| **2. 對比與決策** | 7 | **+4** | **11** | `slider-spectrum`（連續光譜定位軸）、`tradeoff-triangle`（不可能三角取捨圖）、`matrix-feature-map`（多維功能打勾矩陣）、`versus-scoreboard`（多回合 PK 計分板） |
| **3. 流程、看板與狀態** | 8 | **+4** | **12** | `cicd-pipeline`（自動化管線＋品質門檻）、`branch-merge-flow`（Git 分支與合併動線）、`retry-backoff-loop`（指數退避重試迴圈）、`event-bus-stream`（發布／訂閱事件匯流排） |
| **4. 數據與趨勢看板** | 8 | **+4** | **12** | `flamegraph-profile`（效能火焰圖耗時分析）、`cohort-retention`（留存率階梯熱表）、`sparkline-kpi-strip`（迷你趨勢線 KPI 橫條）、`latency-percentile`（P50/P95/P99 延遲分布） |
| **5. 系統、API 與日誌** | 9 | **+4** | **13** | `json-payload-inspector`（巢狀 JSON 欄位高亮剖析器）、`dns-tls-handshake`（網路請求握手多跳圖）、`memory-heap-layout`（記憶體堆疊／快取分層）、`docker-compose-stack`（容器微服務拓撲卡） |
| **6. 重點、踩坑與問答** | 5 | **+3** | **8** | `myth-vs-reality`（常見迷思 vs. 現實真相對照卡）、`tldr-banner`（一句話超濃縮橫幅）、`glossary-cards`（核心術語快查詞典卡） |
| **7. 結構與根因拆解** | 7 | **+2** | **9** | `dependency-chord`（模組依賴弧線圖）、`layer-onion-rings`（同心圓核心到外圍洋蔥架構） |
| **8. 互動裝置與推播** | 4 | **+2** | **6** | `ide-inline-diff`（編輯器行內 AI 建議與接受氣泡）、`toast-alert-stack`（多層系統狀態 Toast 堆疊） |
| **合計** | **52** | **+28** | **80** | **達 80 個極限邊界值；後續若需更多變化，優先以 `variant` / `layout` 參數擴充** |

---

## 三之三、自由繪圖逃生門：`custom-svg` 萬能動態圖卡積木

為了解決「特定場景不想受限於標準積木，需要像手繪簡報般的原創不對稱構圖或客製化插畫」的需求，額外新增 **1 個自由創作逃生門積木（`custom-svg`）**。讓 LLM 直接在劇本 JSON 輸出分層 SVG，由 Remotion 自動賦予錯峰進場與微動態，免修改 `.tsx` 即可無限創作。

### 3.3.1 TypeScript 型別定義（`src/types/episode.ts`）
```ts
| {
    type: 'custom-svg';
    title?: string;          // 可選：上方大標題
    subtitle?: string;       // 可選：副標題
    viewBox?: string;        // 固定安全視窗比例，預設 "0 0 1600 760"
    svgLayers: string[];     // 將原創 SVG 拆成 2~5 個圖層（如底板、主卡片、浮動徽章），逐層動畫進場
    motion?: 'stagger-up' | 'zoom-in' | 'float'; // 預設 'stagger-up'
  }
```

### 3.3.2 元件渲染與安全規範（`src/components/blocks/CustomSvgScene.tsx`）
1. **分層驅動動畫**：外層以 `<svg viewBox={viewBox}>` 包裹，對 `svgLayers` 中的每個 `<g>` 圖層依序套用 `spring()` 錯峰彈出（每層間隔約 6～8 frames）與持續性的極微幅浮動（`Math.sin(frame * 0.04)`），讓 LLM 畫出的靜態 SVG 自動活起來。
2. **禁止 `<iframe>` 與外部腳本**：不可使用 `<iframe>` 載入外部 HTML（否則會脫離 `useCurrentFrame()` 導致掉幀）。SVG 字串渲染前必須經過安全過濾（移除 `<script>`、`on*` 事件屬性與外部 `javascript:` 連結）。
3. **主題融合與防破版**：SVG 容器需繼承 `theme.fontSans` 與 `theme.textPrimary`，預設鎖定 `viewBox="0 0 1600 760"` 並保留安全邊距，確保不與頂部 HUD 或底部字幕重疊。

---

## 四、需求項目 3：LLM 劇本生成與 80 積木索引規範升級（`SKILL.md`）

在 `tech-explainer-video/SKILL.md` 新增以下強制規則，確保 AI 在 80 個積木規模下依然精準選角、不迷失：

1. **二段式按需載入（Progressive Disclosure）**：
   - `SKILL.md` 主檔僅保留「8 大分類索引表（`type` ＋ 一句話用途）」，避免 80 個積木的完整欄位一次塞爆 Prompt 導致 LLM 注意力稀釋。
   - 只有當 LLM 選定該分鏡要用的 `type` 後，才依需要讀取 `src/types/episode.ts` 對應的欄位定義（或分拆至 `references/blocks-*.md`）。
2. **開場依主題強制分流**：
   - 工具 / CLI / 斜線指令教學 ➔ 優先選 `command-palette-hook`
   - 除錯 / 踩坑 / 資安防護 ➔ 優先選 `terminal-error-hook`
   - 效能優化 / 數據對比 ➔ 優先選 `kinetic-metric-hook`
   - 痛點破冰 / 快節奏開場 ➔ 優先選 `kinetic-word-stack`
   - 完整架構總覽 ➔ `hero-orbit` 或 `bento-teaser-hook`
3. **禁止連續同質排版**：不得連續兩幕使用同類型的「對稱多格卡片」（如 `feature-grid` 接 `three-tier-cards`）；兩段高資訊密度圖表之間，建議穿插一幕大字留白型積木（`quote-callout`、`chapter-spotlight`、`split-headline`、`tldr-banner`）。
4. **刻意製造快慢節奏落差**：允許 3～4 秒的短衝擊分鏡（10～18 字台詞）搭配 10～12 秒的深度圖解分鏡（40～50 字台詞），打破均勻節拍器感。
5. **80 個之後的擴充鐵律**：達到 80 個邊界值後，停止新增純堆疊類積木，改為現有積木加入 `layout` 或 `variant` 參數（例如左圖右字、全螢幕大字、無框極簡模式）。

---

## 五、驗收標準

1. 執行 `npm run typecheck` 零錯誤通過（含 `sync_registry.mjs` 自動同步）。
2. 執行 `npm run studio`，確認所有新增積木在 `SingleBlockPreview` / 積木挑選器皆能正常預覽且無跑版。
3. 以同一份腳本測試切換不同 `transition` 與章節背景紋理，確認進退場與持續微動態流暢無閃爍。
4. 實測渲染一支含新開場積木的 MP4 成品，確認視覺節奏與重複感明顯改善。
