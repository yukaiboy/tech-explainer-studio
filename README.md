# Tech Explainer Studio（2D 動態圖解科技解說製片系統）

基於 **Remotion 4 + React + Microsoft Edge TTS** 打造的「聲音先行（Audio-First）」程式化科技解說影片產線。專為製作 **16:9 橫式（1920×1080）** AI 工具、軟體工程與系統架構深度解說影片設計。

---

## ✨ 核心特色

1. **同款高質感視覺系統（可一鍵換膚）**
   - 內建三種主題配色：
     - `amber`：**暗黑暖橘網格（預設經典同款）** — 深棕黑漸層＋方形網格＋環境漂浮光塵＋琥珀亮橘重點色
     - `cyber`：**極客電光藍**
     - `emerald`：**翡翠駭客綠**
   - 支援右上角頻道膠囊浮水印、左上角動態章節圓標、右下角訂閱角標。
2. **8 大模組化技術解說積木（`src/components/blocks/`）**
   - `hero-orbit`：旋轉星軌四芒星＋漂浮膠囊開場破題
   - `comparison-split`：左右雙卡定位 PK 對比
   - `sandbox-diagram`：本機探針＋動態粉紅虛線沙盒隔離圖
   - `system-prompt`：macOS 護欄視窗／終端機逐行指令輸出＋權限打勾打叉清單
   - `hex-swarm`：Swarm 蜂巢六邊形多代理協作矩陣
   - `checklist-table`：多維度雙欄總結對照表
   - `mode-toggle`：macOS 視窗膠囊開關滑動切換動畫
   - `topology-flow`：多節點動態資料流拓撲連線圖
3. **聲音先行（Audio-First）免金鑰配音管線**
   - 預設串接免費免 API Key 的 **Microsoft Edge TTS**（預設台灣繁中自然語音 `zh-TW-HsiaoChenNeural`，亦支援 `zh-TW-HsiaoYuNeural`）。
   - 自動讀取音檔精確毫秒數並換算為影格（Frames），動畫與語音 100% 同步不脫節。
   - **支援真人錄音無縫替換**：只要放入 `public/audio/<episodeId>/custom_<beatId>.mp3` 即自動優先採用。
4. **一條龍出片 & 剪映混合流雙模式支援**
   - 預設直接合成「語音＋動態圖解＋斜體黑邊高亮字幕＋免版權 UI 音效」輸出完整 MP4。
   - 同步自動匯出標準 `out/<episodeId>.srt` 字幕檔，並提供一鍵隱藏字幕與浮水印開關（`npm run render:clean`），方便丟進剪映／Premiere Pro 加背景音樂或精修。

---

## 🚀 快速開始

### 0. 開啟一站式「快速需求＆多來源製片工作台」（推薦！）
```powershell
cd d:\Git\tech-explainer-studio
npm run workbench
```
- 瀏覽器開啟 **`http://localhost:4320`**（支援即時 HMR 與內嵌 16:9 `@remotion/player` 動態預覽；純後端靜態入口亦同步運行於 `http://127.0.0.1:4321`）。
- **支援 5 大來源掛載**：網頁 URL、YouTube 連結（自動抓字幕，無字幕時自動以 Gemini CLI 摘要）、本地文件拖放（`.pdf` / `.docx` / `.md` / `.txt`）、純文字／逐字稿、以及 `Ctrl+V` 直接貼入螢幕截圖。
- **連動 Antigravity 自動製片**：送出後自動打包 `briefs/<episodeId>/BRIEF.md` 並建立本機 Antigravity 對話完成劇本與台灣繁中配音；完成後可直接在網頁內快編台詞、麥克風錄製真人配音、下 AI 修改指令與一鍵輸出標準版／乾淨版 MP4。
- **Antigravity 側邊欄面板**：已安裝本機插件 `explainer-workbench`，可隨時從 Antigravity 右側面板 `＋` 選單或左側欄開啟「Tech Explainer 製片台」極速投遞需求。

### 1. 開啟視覺化預覽工作室（Remotion Studio）
```powershell
cd d:\Git\tech-explainer-studio
npm run studio
```
執行後瀏覽器會開啟即時時間軸預覽介面，可在右側 Props 面板即時切換配色主題、修改頻道名稱、開關字幕／浮水印／音效。

### 2. 重新合成語音與時間軸（修改劇本台詞後執行）
```powershell
npm run tts
```

### 3. 輸出 1080p 成品 MP4
- **輸出完整版（含配音、音效、高亮字幕、頻道角標）**：
  ```powershell
  npm run render
  ```
  成品位於 `out/demo-episode.mp4`。

- **輸出乾淨無字幕版（供剪映／PR 後製配樂精修）**：
  ```powershell
  npm run render:clean
  ```
  成品位於 `out/demo-clean.mp4`，並可搭配 `out/demo-agent.srt` 匯入剪輯軟體。

---

## 🤖 搭配 Antigravity 自動做新的一集

工作區已內建專屬技能 `d:\Git\.agents\skills\tech-explainer-video\SKILL.md`。  
未來你要製作任何新影片，只需直接在 Antigravity 對話框說：

> 「請幫我做一支新影片，主題是《MCP 協議是什麼？為什麼它是 AI 連接萬物的 USB-C》，片長約 3 分鐘。」  
> 或直接貼上你自己寫好的口播逐字稿！

AI 就會自動幫你拆解分鏡、挑選或客製視覺積木、跑台灣繁中配音對齊時間軸，並準備好讓你預覽或直接渲染成 MP4。
