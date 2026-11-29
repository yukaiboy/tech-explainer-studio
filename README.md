# Tech Explainer Studio

> **Audio-First 2D Motion-Graphic Tech Explainer Video Studio**  
> 基於 **Remotion 4 + React + FastAPI + 多引擎 AI / TTS** 打造的「聲音先行（Audio-First）」2D 動態圖解科技解說製片系統

[繁體中文](#繁體中文說明) · [English](#english-documentation) · [System Design (`doc/design.html`)](doc/design.html) · [User Guide (`doc/usage.html`)](doc/usage.html)

---

<a id="繁體中文說明"></a>
## 🇹🇼 繁體中文說明

**Tech Explainer Studio** 是一套專為製作 **16:9（1920×1080）** 軟體架構、AI 工具與系統工程解說影片打造的程式化製片工作台。採用「聲音先行（Audio-First）」架構，先合成或錄製精確語音並讀取毫秒長度，再自動對齊 30fps 動畫影格與雙行高亮字幕，並支援純本機零 Token 渲染輸出 MP4。

### ✨ 核心特色

1. **52 種程式化 2D 動態視覺積木（嚴格不重複鐵律）**
   - 內建 8 大分類、共 **52 種**動態 UI 積木（涵蓋星軌破題、章節聚光燈、左右 PK 對比、前後演進、2×2 象限矩陣、長條圖、折線趨勢、多維雷達圖、稼動率儀表板、瀑布圖、熱力圖、時序圖、程式碼 Diff、API 檢視器、資料表 PK/FK 關聯、魚骨圖、文氏圖、樹狀圖、桑基圖、泳道圖、飛輪循環、WIP 看板、狀態機、即時日誌流、推播通知與裝置外框等）。
   - 支援 **52 幕以內全集不重複**自動防呆（`deduplicate_script_visuals`），避免長片出現重複版型。
2. **一體化製片工作台（Workbench `localhost:4320`）**
   - **5 大來源一鍵匯入**：網頁 URL、YouTube 連結（自動擷取字幕／摘要）、本機檔案拖放（`.pdf` / `.docx` / `.md` / `.txt`）、純文字逐字稿，以及 `Ctrl+V` 直接貼入截圖。
   - **52 種縮圖挑選器與 0 Token 換版**：提供 16:9 即時縮圖預覽與分類篩選，切換積木時自動無損搬移原標題與條列文字，停筆 1 秒自動儲存純畫面變更（不重算語音）。
   - **單幕 AI 重寫與真人錄音**：支援針對單一分鏡呼叫 AI 重寫畫面欄位，也支援瀏覽器麥克風直接錄音或上傳 `.mp3` / `.wav` 取代該段 AI 配音。
3. **多 AI 引擎與離線／內網雙重備援**
   - **LLM 引擎切換**：支援 `Antigravity`、本機模型（`Ollama` / `LM Studio`）、`Gemini API` 與任何 `OpenAI 相容端點`。
   - **三層 TTS 語音合成**：支援免費免 Key 的 `Microsoft Edge TTS`（預設台灣繁中 `zh-TW-HsiaoChenNeural`）、`內網 OpenAI 相容 TTS API`（`/v1/audio/speech`），以及無外網環境自動降級的 `Windows 離線 SAPI5` 語音。
4. **三種主題換膚與純本地 0 Token 出片**
   - 內建 `amber`（暗黑暖橘網格）、`cyber`（極客電光藍）、`emerald`（翡翠駭客綠）三套主題。
   - 渲染 MP4 完全於本機 Chromium 執行，**不消耗任何 AI Token**，提供「高畫質 1080p / 均衡瘦身 / 極小檔 720p / 🚀 H.265 高效壓縮」四段壓縮預設，並同步匯出乾淨無字幕版與 `.srt` 字幕檔。
     - `高畫質`：H.264 CRF 18，1080p，檔案最大、相容性最佳。
     - `均衡瘦身`：H.264 CRF 24，1080p，預設推薦。
     - `極小檔`：H.264 CRF 26，降採樣至 720p，適合上傳限檔場合。
     - `🚀 H.265 高效壓縮`：H.265（`--codec=h265`）CRF 22，維持 1080p，同視覺品質下約再省 40% 容量；舊版播放器與剪映對 HEVC 支援較差，需要後製請改用前三段。

### 🚀 快速開始

#### 1. 環境需求
- **Node.js** 18+（建議 20 / 22）
- **Python** 3.10+（已建立 `.venv` 虛擬環境）

#### 2. 安裝相依套件
```powershell
git clone https://github.com/yukaiboy/tech-explainer-studio.git
cd tech-explainer-studio
npm install
```
若尚未建立 Python 虛擬環境，請建立 `.venv` 後安裝後端相依套件：

```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
```

#### 3. 啟動製片工作台
- **Windows 一鍵啟動**：直接雙擊專案根目錄的 `start-workbench.bat`
- **指令列啟動**：
  ```powershell
  npm run workbench
  ```
啟動後開啟 **`http://localhost:4320`** 即可開始製作影片（後端 FastAPI 運行於 `127.0.0.1:4321`）。

#### 4. 常用 CLI 指令
```powershell
# 開啟 Remotion Studio 時間軸預覽
npm run studio

# 重新合成指定劇本的語音與精確影格時間軸
.\.venv\Scripts\python.exe scripts/build_audio.py --script src/episodes/demo-agent-script.json

# 本機渲染輸出 1080p MP4（0 Token）
npx remotion render src/index.ts DemoEpisode out/demo-agent.mp4

# 輸出無字幕與浮水印的乾淨版（供剪映 / Premiere 後製）
npx remotion render src/index.ts DemoEpisode out/demo-clean.mp4 --props="{\"showSubtitles\":false,\"showBranding\":false}"
```

### 📖 詳細文件
- **系統設計與架構**：[doc/design.html](doc/design.html)（含架構圖解、雙軌儲存與離線設計）
- **操作與使用手冊**：[doc/usage.html](doc/usage.html)（含 5 步驟流程圖、積木編輯與內網設定教學）

---

<a id="english-documentation"></a>
## 🇺🇸 English Documentation

**Tech Explainer Studio** is an **Audio-First** programmatic 2D motion-graphic explainer video studio built with **Remotion 4, React, FastAPI, and multi-provider AI / TTS engines**. Designed for **16:9 (1920×1080)** technical deep-dives, software architecture walkthroughs, and engineering tutorials, it generates or records voiceovers first, computes exact frame timings, and renders crisp vector animations locally with **zero AI token cost during video rendering**.

### ✨ Key Features

1. **52 Procedural 2D Dynamic Visual Blocks (Strict No-Repeat Rule)**
   - Ships with **52 animated React/SVG visual blocks** across 8 categories: Hero Orbit, Chapter Spotlight, Split Headline, Comparison Split, Before/After, Mode Toggle, Checklist Table, 2×2 Quadrant Matrix, Pros/Cons, Three-Tier Cards, Step Pipeline, Milestone Timeline, Topology Flow, Funnel Flow, Swimlane Board, Loop Flywheel, Kanban Board, State Machine, Bar Chart, Stat Counter, Donut Chart, Line Trend, Radar Chart, Gauge Meter, Waterfall Chart, Heatmap Grid, Code Diff, Sequence Diagram, File Tree, System Prompt, Sandbox Diagram, API Endpoint, DB Schema, Architecture Layers, Log Stream, Feature Grid, Prompt Template, FAQ Cards, Warning/Pitfall, Key Takeaways, Hex Swarm, Mind Map, Pyramid Layers, Fishbone Cause, Venn Diagram, Org Tree, Sankey Flow, Chat Bubbles, Browser Mockup, Phone Mockup, and Notification Feed.
   - Enforces unique block selection across up to **52 beats** per episode (`deduplicate_script_visuals`) so long-form videos stay visually fresh.
2. **All-in-One Production Workbench (`http://localhost:4320`)**
   - **5 Ingestion Sources**: Web URLs, YouTube links (auto transcript / summary), local files (`.pdf`, `.docx`, `.md`, `.txt`), raw text/scripts, and `Ctrl+V` pasted screenshots.
   - **Interactive 52-Block Thumbnail Picker & 0-Token Conversion**: Browse 16:9 live previews by category, switch any beat's visual block with automatic client-side content migration, edit via structured forms or raw JSON with **1-second auto-save** (without re-running TTS), or trigger single-beat AI visual rewrites.
   - **Voiceover Override**: Record directly from your microphone in the browser or upload `.mp3` / `.wav` files per beat.
3. **Multi-Provider AI & Offline / Intranet Fallback**
   - **LLM Providers**: Supports `Antigravity`, local models (`Ollama` / `LM Studio`), `Gemini API`, and any `OpenAI-compatible` intranet endpoint.
   - **3-Tier TTS Pipeline**: Supports `Microsoft Edge TTS` (keyless), `Intranet OpenAI-compatible TTS API` (`/v1/audio/speech`), and automatic fallback to offline `Windows SAPI5` voices for air-gapped environments.
4. **3 Built-in Themes & Zero-Token Local Rendering**
   - Includes `amber`, `cyber`, and `emerald` themes with dynamic chapter badges, highlighted kinetic subtitles, and UI sound effects.
   - Exports standard MP4s (`high` / `balanced` / `compact` / `h265` quality presets), clean subtitle-free MP4s for external NLEs, and `.srt` subtitle files—all rendered locally via Remotion + Chromium.
     - `high`: H.264 CRF 18 at 1080p — largest files, best player compatibility.
     - `balanced`: H.264 CRF 24 at 1080p — recommended default.
     - `compact`: H.264 CRF 26 downscaled to 720p — smallest files for upload caps.
     - `h265`: H.265 (`--codec=h265`) CRF 22 at 1080p — roughly 40% smaller at similar visual quality; older players and NLEs (e.g. CapCut) handle HEVC poorly, so pick one of the first three for post-production.

### 🚀 Quick Start

#### 1. Prerequisites
- **Node.js** 18+ (20 or 22 recommended)
- **Python** 3.10+ (`.venv` virtual environment)

#### 2. Installation
```bash
git clone https://github.com/yukaiboy/tech-explainer-studio.git
cd tech-explainer-studio
npm install
```
Create a Python `.venv` and install the backend dependencies:

```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

#### 3. Launch the Workbench
- **Windows**: Double-click `start-workbench.bat`
- **CLI**:
  ```bash
  npm run workbench
  ```
Open **`http://localhost:4320`** in your browser (FastAPI backend runs on `127.0.0.1:4321`).

#### 4. Useful CLI Commands
```bash
# Open Remotion Studio timeline preview
npm run studio

# Synthesize audio & rebuild exact frame timeline for an episode
.\.venv\Scripts\python.exe scripts/build_audio.py --script src/episodes/demo-agent-script.json

# Render 1080p MP4 locally (0 AI tokens)
npx remotion render src/index.ts DemoEpisode out/demo-agent.mp4
```

### 📖 Documentation
- **System Design & Architecture**: [doc/design.html](doc/design.html)
- **User Guide & Playbook**: [doc/usage.html](doc/usage.html)
