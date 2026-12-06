# Tech Explainer Studio — 專案技術與功能總覽

> **一句話定位**：一套以 **「聲音先行（Audio-First）」** 為核心、結合 **Remotion 程式化 2D 向量動畫**、**多引擎 AI 兩階段編導** 與 **多模態素材解析** 的科技解說影片製片工作室。

---

## 一、專案解決什麼問題？

傳統製作技術解說影片通常需要手動寫稿、錄音、切字幕、再進剪輯軟體逐頁拉動畫，耗時且難以維護。**Tech Explainer Studio** 將整條製片管線程式化與自動化：

1. **聲音先行（Audio-First）**：先由 TTS 或真人錄音產出每幕精確毫秒長度的語音，再反向推算 Remotion 精準影格（Frames）與逐字同步動態字幕，徹底杜絕「音畫不同步」。
2. **101+1 動態向量積木庫**：將常見的架構圖、流程圖、數據看板、程式碼 Diff、文字動態、軟體截圖與操作錄影全部元件化，單集內自動去重，打破「同一個房間換簡報投影片」的視覺重複感。
3. **一站式本機製片工作台**：提供可視化 Web 介面（內建即時播放器、積木縮圖挑選器、轉場控制、真人錄音覆蓋、AI 單幕重寫與 1080p MP4 背景渲染），並支援內網／離線環境與可攜版打包。

---

## 二、系統架構與目錄總覽

```text
多來源素材（URL / YouTube / PDF / DOCX / PPTX / HTML / 圖片 / 純文字）
        │
        ▼
[ FastAPI 製片後端 workbench/server/ ]
  ├── ingest.py            五大來源解析與智慧降級
  ├── llm_runner.py        Two-Pass 兩階段 AI 劇本生成 / 校驗 / 去重
  └── app.py               工作台 API、錄音上傳、Remotion 背景渲染佇列
        │
        ▼ 產出 src/episodes/<id>-script.json
[ 聲音先行建置管線 scripts/build_audio.py ]
  ├── Edge TTS / OpenAI-Compat TTS / Windows 離線語音 / 真人自錄音檔
  ├── mutagen 讀取毫秒長度 → 計算精準影格 + 逐字字幕時間軸
  └── 輸出 <id>-timeline.json + out/<id>.srt + 同步 src/episodes/registry.ts
        │
        ▼
[ Remotion 向量動畫引擎 src/ ] + [ React / Vite 製片工作台 workbench/ui/ ]
  ├── StageCanvas.tsx      章節光暈呼吸、3 種背景紋理輪替、群創企業識別底圖
  ├── EpisodePlayer.tsx    9 種轉場運鏡 + 保守 Ken Burns 微動態 + 101+1 積木派發
  └── 輸出 1080p 30fps MP4（完整版 / 無字幕純淨版）與標準 .srt 字幕檔
```

| 目錄／檔案 | 職責說明 |
| :--- | :--- |
| `src/components/` | Remotion 舞台（`StageCanvas.tsx`）、播放器（`EpisodePlayer.tsx`）、動態字幕（`KineticSubtitle.tsx`）、進度條與圖示解析 |
| `src/components/blocks/` | **101 個標準視覺積木** ＋ **1 個 `custom-svg` 自由繪圖積木** 之 React / SVG 元件（詳見 [`BLOCKS_CATALOG.md`](./BLOCKS_CATALOG.md)） |
| `src/theme/tokens.ts` | 8 套完整視覺主題（含群創光電深／淺企業識別簡報版） |
| `src/types/episode.ts` | 劇本、時間軸、轉場、背景紋理與 102 種積木的 TypeScript 權威型別定義 |
| `scripts/` | `build_audio.py`（配音與時間軸建置）、`generate_sfx.py` / `generate_bgm.py`（程式化音效與循環 BGM）、`sync_registry.mjs`（單集註冊同步）、`build_portable.ps1`（免安裝可攜版打包） |
| `workbench/ui/` | Vite + React 製片工作台前端（素材匯入、即時預覽、102 積木懶載入挑選器、批次多圖排鏡、教學骨架、點擊／拖曳標註、`Ctrl+V` 貼圖、BGM 混音） |
| `workbench/server/` | FastAPI 後端、多來源素材擷取、Two-Pass LLM 引擎與 102 積木擴充註冊表（`visual_registry_ext.py`） |

---

## 三、使用的核心技術棧

### 1. 影片渲染與前端互動
- **Remotion 4 (`remotion` / `@remotion/cli` / `@remotion/player`)**：以 React + TypeScript 驅動 1920×1080 @ 30fps 決定論式 2D 向量動畫與無頭 Chromium MP4 渲染。
- **React 18 + TypeScript 5.7 + Vite 5**：建構零延遲製片工作台 UI，搭配 `IntersectionObserver` 實現 81 種 Remotion `<Thumbnail />` 積木縮圖懶載入秒開。
- **Zod + Lucide React**：劇本與播放器屬性 Schema 驗證，以及一致化的向量圖示系統。

### 2. 後端服務與 AI 編導引擎
- **Python 3 + FastAPI + Uvicorn + Pydantic**：提供工作台 REST API、非同步素材擷取、任務狀態追蹤與背景渲染排程。
- **HTTPX**：非同步對接多套 LLM 與 TTS 端點，支援：
  - **本機模型**：Ollama / LM Studio（OpenAI 相容介面）
  - **雲端 API**：Google Gemini REST API、OpenAI 相容端點
  - **CLI 代理橋接**：Antigravity / Gemini CLI / Claude CLI

### 3. 多來源素材解析
- **網頁文章**：`trafilatura` + `BeautifulSoup4` 擷取乾淨 Markdown，動態網頁字數不足時自動標記降級補讀。
- **YouTube 影片**：oEmbed 標題查詢 + `youtube-transcript-api` 擷取 CC 字幕；無字幕時自動以 Gemini CLI 萃取影片重點。
- **本地文件**：
  - `.pdf`：`pypdf` 逐頁抽字（掃描／圖像型 PDF 自動保留原檔供多模態直讀）
  - `.docx`：`python-docx` 萃取段落與表格
  - `.pptx`：Python 內建 `zipfile` + `xml.etree.ElementTree` 逐頁萃取投影片文字、表格與講者備忘稿（Notes）
  - `.html` / `.htm`：`BeautifulSoup4` 過濾 `<script>` / `<style>` 雜訊並保留標題與表格
  - `.md` / `.txt` / `.json` / `.csv` / `.srt` 與各式圖片（`.png` / `.jpg` / `.webp` / `.gif` 等）

### 4. 語音合成與音訊處理
- **`edge-tts`**：免費免金鑰的 Microsoft Edge 台灣繁中自然神經網路語音（預設 `zh-TW-HsiaoChenNeural`），含逐字時間戳對齊。
- **多語音備援**：支援 OpenAI 相容 TTS（如本機 Kokoro）、Windows 內建離線語音備援，以及工作台瀏覽器直接錄音／上傳 `.mp3` / `.wav` 覆蓋單幕配音。
- **`mutagen`**：精確讀取每段音檔毫秒長度，換算成影格數與 `.srt` 標準字幕檔。

---

## 四、可以達成的核心功能

### 1. 多來源一鍵匯入與智慧降級
- 支援同時貼入多個網址、YouTube 連結、長文逐字稿，並上傳簡報（`.pptx`）、設計文件（`.html` / `.pdf` / `.docx` / `.md`）與架構截圖，自動預估口播時長並整理成結構化製片需求書。

### 2. Two-Pass 兩階段 AI 編導與嚴格防重複機制
- **Pass 1（分鏡與選角規劃）**：僅載入精簡「10 大分類索引表」，套用**開場依主題強制分流**、**禁止連續同質排版**、**快慢節奏落差**等導演鐵律，規劃旁白與每幕 `visualType`。
- **Pass 2（精準欄位填寫）**：僅動態注入 Pass 1 選中的積木完整 Schema 填寫 `visual` JSON，避免 102 個規格一次塞爆上下文；若 Pass 2 異常則自動無縫降級補齊。
- **單集不重複去重器**：100 幕以內自動偵測重複 `visual.type`，依語意鄰居表無損轉換成同家族未登場的積木。

### 3. 101+1 動態視覺積木與自由繪圖逃生門
涵蓋 10 大專業分類（共 **101 個標準積木**）＋ **1 個 `custom-svg` 自由繪圖積木**（完整明細見 [BLOCKS_CATALOG.md](./BLOCKS_CATALOG.md)）：
- **開場與破題 (10)**：指令面板喚醒（`command-palette-hook`）、終端機報錯破題（`terminal-error-hook`）、巨型數據衝擊（`kinetic-metric-hook`）、動態關鍵字堆疊（`kinetic-word-stack`）、多格縮圖預告（`bento-teaser-hook`）、倒數計時破題（`countdown-timer-hook`）、星軌開場、章節聚光燈、雙欄破題、金句卡。
- **對比與決策 (12)**：連續光譜定位軸、不可能三角取捨圖、多維功能打勾矩陣、多回合 PK 計分板、翻牌反轉揭曉（`flip-card-reveal`）、左右雙卡 PK、前後演進、滑動開關、對照表、2×2 象限、優缺點、三欄方案。
- **流程、看板與狀態 (12)**：CI/CD 品質管線、Git 分支合併動線、指數退避重試迴圈、發布／訂閱事件匯流排、步驟流水線、里程碑時間軸、拓撲流、漏斗、泳道、飛輪、WIP 看板、狀態機。
- **數據與趨勢看板 (15)**：效能火焰圖、留存率階梯熱表、迷你趨勢線 KPI 橫條、P50/P95/P99 長尾延遲分布、同心圓環進度（`circular-progress-rings`）、動態競賽條（`progress-bar-race`）、堆疊面積圖（`area-stack-chart`）、長條圖、KPI 計數器、圓環圖、折線趨勢、雷達圖、稼動率儀表、瀑布圖、熱力圖。
- **系統、API 與日誌 (13)**：巢狀 JSON 剖析器、DNS/TLS 握手多跳圖、記憶體／快取分層、Docker Compose 微服務拓撲、程式碼 Diff、時序圖、目錄樹、系統提示詞護欄、沙盒邊界、API 雙窗、DB Schema、分層架構、日誌流。
- **重點、踩坑與問答 (9)**：迷思 vs 真相、一句話超濃縮橫幅（`tldr-banner`）、術語快查詞典、動態打勾清單（`animated-checklist`）、特色網格、黃金規則、FAQ、踩坑指南、片尾精華總結。
- **結構與根因拆解 (9)**：模組依賴弧線圖、同心圓洋蔥架構、蜂巢協作、心智圖、金字塔、魚骨圖、文氏圖、組織樹、桑基分流圖。
- **互動裝置與推播 (6)**：IDE 行內 AI 建議氣泡、系統狀態 Toast 堆疊、對話泡泡、瀏覽器看板、手機 App、通知推播流。
- **圖片動畫與錄影解說 (7)**：節目名牌條（`lower-third-card`）、滑鼠游標點擊演出（`image-cursor-walkthrough`）、截圖 `①②③` 編號標註（`image-callout-pins`）、多張截圖步驟輪播（`image-sequence-steps`）、原圖聚光燈縮放（`image-spotlight`）、原圖＋重點並列（`image-split`）、操作錄影短片嵌入（`video-clip`）。
- **文字動態與字體排印 (8)**：萬用動態文字（`kinetic-text`，含 6 種特效）、巨型單字衝擊（`big-word-impact`）、打字機與螢光筆重點句（`typewriter-highlight`）、故障風警示標語（`glitch-alert-text`）、漂浮關鍵字氣泡群（`floating-word-cloud`）、霓虹跑馬燈（`marquee-ribbon`）、彈出重點氣泡（`bubble-pop-callout`）、翻頁機場時刻表（`split-flap-board`）。
- **自由繪圖逃生門 (+1)**：`custom-svg` 支援直接在劇本 JSON 輸出分層 SVG，自動賦予錯峰 `spring()` 彈出與微浮動，並內建前後端雙重安全淨化（阻擋 `<script>`、`<iframe>`、`<foreignObject>`、`on*` 事件與外部圖片）。

### 4. 動態舞台呼吸、多樣化轉場與 8 套品牌主題
- **章節背景變化**：預設科技主題隨章節平滑移動光暈並輪替 `grid` / `dots` / `diagonal` 紋理；亦可在章節或劇本層明確指定 `bgPattern`。
- **9 種轉場＋微動態**：支援 `fade`、`zoom-in`、`slide-left`、`slide-up`、`blur-dissolve`、`wipe-right`（水平擦除）、`iris-reveal`（圓形光圈）、`clock-wipe`（時鐘掃描）、`flip-3d`（3D 翻轉），未指定時自動輪替不重複，並可設 `none` 關閉。
- **8 套內建主題**：包含 **群創光電企業識別（黑底／白底簡報版）**、暗黑暖橘網格、極客電光藍、翡翠駭客綠、紫羅蘭點陣、極簡黑白與霓虹洋紅掃描線。

### 5. 即時可視化微調、教學快捷工作流與多格式輸出
- 工作台內修改任何積木文字、切換積木類型（0 Token 智慧欄位搬移）或調整轉場，右側播放器 **0 延遲即時預覽** 並自動儲存。
- 內建 **功能教學快捷工作流**：支援 **「📋 教學骨架開拍（免 AI）」** 秒建 6 幕標準教學結構、**「📸 批次多圖一鍵排鏡」** 拖曳多圖自動建幕、圖片畫布 **`Ctrl+V` 貼圖 ＋ 60fps 拖曳標註點**，以及 **2 首無縫循環 BGM 襯底混音**。
- 支援一鍵輸出 **完整版 1080p MP4**、**無字幕／無角標純淨版 MP4**、**1080p 無損 PNG 停格畫面**（`npx remotion still`）以及標準 **`.srt` 字幕檔**，並支援多核 `--concurrency` 併發加速渲染。

---

## 五、常用指令速查

```powershell
# 1. 啟動一站式製片工作台（前端 + FastAPI 後端）
npm run workbench

# 2. 依劇本建置語音 MP3、精準時間軸 JSON 與 .srt 字幕
.\.venv\Scripts\python.exe scripts/build_audio.py --script src/episodes/<episodeId>-script.json

# 3. 同步單集清單並做 TypeScript 型別檢查
npm run typecheck

# 4. 啟動 Remotion Studio 逐格預覽
npm run studio

# 5. 建置工作台前端生產檔
npm run workbench:build

# 6. 指令列渲染指定單集為 1080p MP4
npx remotion render src/index.ts <CompositionId> out/<episodeId>.mp4
```
