# Changelog

本檔案記錄各版本的重要變更。格式參考 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)，版本號遵循[語意化版本](https://semver.org/lang/zh-TW/)。

## [1.2.4] - 2026-12-23

### 新增

- **群創公版 PPTX 雙軌匯出與即時進度條**（[pptx_exporter.py](workbench/server/pptx_exporter.py)、[export_beat_stills.mjs](scripts/export_beat_stills.mjs)、[renders.py](workbench/server/routes/renders.py)、[models.py](workbench/server/models.py)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)）：
  - 新增 `POST /api/episodes/{episode_id}/export-pptx`（非同步任務）、`GET /api/pptx-exports/{task_id}` 進度輪詢與 `GET /api/pptx-exports/capabilities`，並在單集工作區匯出工具列新增 **「匯出 PPTX」** 按鈕與即時進度條彈窗。
  - **群創白底快出簡報版（`screenshot`，0 Token）**：內建群創 16:9 白底公版母片，完整保留官方深藍底白色 Logo 封面頁（原地替換白字置中標題／署名／日期）與最後一頁官方機密結尾頁；強制以 `innoluxLight` 淺色主題單次打包批次擷取無角標、無進度條乾淨畫面，智慧裁切多餘白邊後置入安全區並寫入旁白備忘稿。
  - **AI Agent 1:1 群創可編輯版（`agent_innolux`）**：自動產生「1:1 逐頁群創版型映射總表」對應群創 40 種原生版型，預設為複雜 `custom-svg` 頁擷取淺色圖層供 `V5` 嵌入，並透過 Skill Store 本機安全通道一鍵投餵給 `generate-innolux-ppt` AI Agent 精製；投餵後彈窗顯示引導畫面與「喚起 Skill Store 視窗」按鈕。
- **Skill Store 託管模式與模型清單同步**（[app.py](workbench/server/app.py)、[llm_runner.py](workbench/server/llm_runner.py)、[AiSettingsModal.tsx](workbench/ui/AiSettingsModal.tsx)）：
  - 支援 `TECH_EXPLAINER_MANAGED_BY=skill-store` 託管啟動，自動從環境變數注入共用 `INNOLUX_API_KEY` / `INNOLUX_TTS_API_KEY`，並透過 `SKILL_STORE_MODELS_API_URL` 同步 Skill Store Server 的可用模型清單。
- **雙包增量打包工具與自動同步**（[build_portable_split.ps1](scripts/build_portable_split.ps1)、[build_menu.ps1](scripts/build_menu.ps1)、[build-portable.bat](build-portable.bat)）：
  - 支援互動式打包選單（`[1]` 僅更新 App 包、`[2]` 僅更新 Runtime、`[3]` 雙包、`[4]` 傳統單包），打包完成自動同步至 `skill-store/portable_apps/`；排除重複的 `workbench/ui/dist/bgm`、`dist/sfx`、`dist/brand` 與 `server.log*`（現省約 10 MB），並補齊 PowerShell 5.1 所需的 UTF-8 BOM 編碼。

### 修正

- **修復 `custom-svg` 自訂圖片在匯出 MP4 時破圖的問題**（[CustomSvgScene.tsx](src/components/blocks/CustomSvgScene.tsx)）：
  - 新增 `resolveSvgImageHrefs()` 將 SVG 內的本機相對 `<image href="media/...">` 路徑轉為 Remotion `staticFile(...)`，並在匯出模式下搭配 `delayRender` / `continueRender` 預載解碼，解決 Vite 預覽正常但匯出 MP4 出現破圖圖示的問題。
- **修復託管設定視窗無法取得模型清單的問題**（[app.py](workbench/server/app.py)）：
  - 補上漏寫的 `import httpx` 並加入錯誤 `logger.warning(...)`，避免 `NameError` 被靜默吞掉導致誤報「無法連線至 Skill Store Server」。
- **入口 `index.html` 禁止快取與啟動自癒同步**（[app.py](workbench/server/app.py)）：
  - 新增 `_no_cache_index_html` middleware 對 `/` 與 `/index.html` 回傳 `Cache-Control: no-store`，更新後重開工作台免手動 `Ctrl + F5`；並於 FastAPI `lifespan` 啟動時背景執行 `sync_episode_registry` 確保單集註冊表自動自癒，同時掛載 `/bgm` 與 `/brand` 靜態路由。
- **相依套件更新**（[requirements.txt](requirements.txt)）：
  - 新增 `python-pptx>=1.0,<2.0` 與 `Pillow>=10.0,<14.0`。

## [1.2.3] - 2026-12-17

### 新增與設計系統更新

- **全站離線思源黑體與幾何英數雙拼升級**（[fonts.ts](src/theme/fonts.ts)、[tokens.ts](src/theme/tokens.ts)、[EpisodePlayer.tsx](src/components/EpisodePlayer.tsx)、[main.tsx](workbench/ui/main.tsx)、[styles.css](workbench/ui/styles.css)、[index.html](workbench/ui/index.html)、[package.json](package.json)）：
  - 安裝離線字型套件 `@fontsource/noto-sans-tc`（400 / 500 / 700 / 900）、`@fontsource/outfit`（400 / 500 / 600 / 700 / 800 / 900）與 `@fontsource/jetbrains-mono`（400 / 600 / 700），集中由 [fonts.ts](src/theme/fonts.ts) 導入並移除 [index.html](workbench/ui/index.html) 對 `fonts.googleapis.com` 的外網依賴，確保內網離線渲染與工作台介面 100% 穩定載入。
  - 統一影片主題（`FONT_SANS` / `FONT_MONO`）與工作台（`--font-sans`）字型優先順序為 **`'Outfit', 'Noto Sans TC'`**，兼具幾何英數現代感與思源黑體完整字重層次。
- **版本更新履歷視窗改版為下拉選擇與單版本瀏覽**（[ChangelogModal.tsx](workbench/ui/ChangelogModal.tsx)）：
  - 左上角靜態版本標籤升級為版本下拉選單（預設僅顯示目前／最新版本，大幅減少長滾動），支援切換任一歷史版本或「全部版本（一次瀏覽）」，並於切換時自動將視窗捲回頂端。
  - 下拉選單旁新增「上一版 / 下一版」快速切換按鈕，單手即可連續前後瀏覽歷代變更。

### 修正

- **更新履歷淺色主題對比與粗體內反引號解析修正**（[ChangelogModal.tsx](workbench/ui/ChangelogModal.tsx)）：
  - 擴充 `renderInlineText` 以 `renderCodeAndLinks` 遞迴解析 `**粗體**` 內嵌套的 `` `程式碼` `` 與連結，修正粗體標題內直接印出反引號字元的問題。
  - 將 `<code>` 背景、版本卡片與分類徽章（「新增」／「效能與架構優化」／「修正」）全面改為主題 Token（`var(--bg-inset)`、`var(--bg-elevated)`、`var(--success)`、`var(--warning)`、`var(--accent-bright)`），確保淺色與深色主題皆具備清晰對比。

## [1.2.2] - 2026-12-17

### 新增

- **工作台即時幕次顯示與快速定位**（[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)）：
  - 右側 16:9 播放器上方新增即時狀態列，跨幕切換或拖曳時間軸時即時顯示 `目前：#N beat-XX / 總幕數`、章節名稱與積木類型，採跨幕才更新機制避免 30fps 逐格重繪，且不影響匯出 MP4 畫面。
  - 新增 `上一幕` / `下一幕` 快速跳轉、`🎯 定位此幕` 一鍵置中捲動至左側對應分鏡卡片，以及預設關閉的「跟隨捲動」開關；左側正在播放的分鏡卡片同步亮框並顯示 `● 目前播放畫面` 徽章。
- **Word 式還原／重做與單幕「依畫面重寫旁白」／「重配 AI 語音」**（[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[app.py](workbench/server/app.py)、[llm_runner.py](workbench/server/llm_runner.py)、[models.py](workbench/server/models.py)）：
  - 編修工作台加入最多 50 步的還原（Undo）與重做（Redo）堆疊及快捷鍵 `Ctrl+Z` / `Ctrl+Y`（避開輸入框原生編輯與 IME 組字中）。
  - 口播旁白區新增 `POST /api/episodes/{episode_id}/beats/{beat_id}/regenerate-narration`（依該幕畫面欄位與視覺圖檔重新生成口播稿，支援精簡／詳細等風格補充指示）。
  - 頂部「儲存變更並同步」按鈕精簡整合並只在左側頂部保留「全部重算語音」，將 AI 單幕重配下放至每幕卡片內（支援 `onlyBeats` 僅重算指定幕並保留其他幕音訊）。
- **單幕結尾額外停留時間（`holdSec`）與分鏡拖曳調序**（[episode.ts](src/types/episode.ts)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[build_audio.py](scripts/build_audio.py)、[app.py](workbench/server/app.py)）：
  - 各幕支援設定 0～10 秒停留延長時間，避免口播較短時動畫未演完即換幕，並於工作台即時更新 `liveTimeline` 預覽長度。
  - 支援左側分鏡卡片拖曳手柄即時調換順序、自動重新編號章節，且僅在實際調整配音／台詞時才標記語音需重配。
- **專案設計由來與操作指南整合網頁**（[studio-guide.html](doc/studio-guide.html)、[README.md](README.md)）：
  - 新增中文化視覺指南文件 `doc/studio-guide.html`，完整收錄系統設計由來、雙軌架構圖與 101+1 積木操作流程。

### 效能與架構優化

- **`custom-svg` 雙主題自動適配與高對比配色**（[customSvgTheme.ts](src/components/blocks/customSvgTheme.ts)、[CustomSvgScene.tsx](src/components/blocks/CustomSvgScene.tsx)、[llm_runner.py](workbench/server/llm_runner.py)、[visual_sanitizer.py](workbench/server/visual_sanitizer.py)）：
  - 抽出 `customSvgTheme` 統一提供 `__THEME_*__` token 與色盲／低對比配色解析，讓 AI 自由繪製的 `custom-svg` 圖卡能同時通吃深色與淺色主題；預設動畫改為 `none`（關閉懸浮擺動）、擴充安全邊距（Safe Inset）防邊緣裁切、支援最多 16 層分層繪製，並改進 Layer 0 背景與連結線段及均勻進場時間軸配置，避免起手只見箭頭或瞬間同時彈出。
- **`image-cursor-walkthrough` 排版與語音對齊優化**（[ImageExplainBlocks.tsx](src/components/blocks/ImageExplainBlocks.tsx)、[VisualBlockEditor.tsx](workbench/ui/VisualBlockEditor.tsx)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)）：
  - 透過 `TightImageStage` 保持原圖真實長寬比不拉寬變形，改採底部步驟解說條避免遮擋截圖互動區域，並以 `computeCursorWalkthroughSchedule` 貼齊口播分句與各步驟停留時間預覽。
- **字幕低位安全區調整**（[KineticSubtitle.tsx](src/components/KineticSubtitle.tsx)、[EpisodePlayer.tsx](src/components/EpisodePlayer.tsx)）：
  - 調降字幕預設基準位置（`bottomOffset` 82 / 34）並改為貼底向上自然延展（字體 46px），大幅減少對自由繪圖 SVG 圖層與標題區的遮擋。

### 修正

- **鎖定 Gemini TTS 性別聲線避免飄音**（[build_audio.py](scripts/build_audio.py)、[test_workbench_core.py](tests/test_workbench_core.py)）：
  - 新增 `_resolve_innolux_voice` 與 `build_innolux_tts_prompt`，以明確導演提示詞與 `#### TRANSCRIPT` 分隔符鎖定 Puck 等男聲與 Kore 等女聲音域，修正部分劇本重算後男聲誤變成女聲的問題；並同步擴充完整核心迴歸測試至 15 項。
- **多編輯器 `Ctrl+V` 貼圖與教學模板微調**（[tutorialTemplate.ts](workbench/ui/tutorialTemplate.ts)、[visualCatalog.ts](workbench/ui/visualCatalog.ts)、[visual_registry.json](src/shared/visual_registry.json)）：
  - 延續修復多編輯器 `Ctrl+V` 貼圖覆寫問題（commit `78917bb`），並同步更新教學骨架模板與視覺目錄設定。

## [1.2.1] - 2026-12-08

### 新增

- **兩段式「分鏡大綱審核（Storyboard Review）」工作流**（[StoryboardReview.tsx](workbench/ui/workspace/StoryboardReview.tsx)、[QuickComposer.tsx](workbench/ui/QuickComposer.tsx)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[app.py](workbench/server/app.py)、[llm_runner.py](workbench/server/llm_runner.py)、[models.py](workbench/server/models.py)）：
  - 建集面板新增「先審核分鏡大綱再出片」雙模式開關（預設開啟，亦可切換為原本一鍵直出）。
  - **階段一（規劃輕量分鏡，0 語音合成）**：全引擎通用（支援 Antigravity 對話引擎、Gemini CLI 與本機 Ollama / API 直連），先產出 `briefs/<episodeId>/storyboard.json` 並暫停於極簡企劃表介面，讓人員清楚檢視共規劃幾幕、每幕字幕／口播文字與畫面提示（`visualBrief`）。
  - **手動與 AI 雙向修訂**：人員可直接在企劃表修改標題、章節、字幕與畫面提示，或新增／刪除／上下移動幕次；亦可輸入整體修改意見讓 AI 重新規劃整份大綱，或針對單一幕點擊「AI 重寫此幕」。
  - **階段二（確認出片）**：審核完成後點擊「確認分鏡 → 生成完整畫面與語音」，自動展開 102 種動態積木 JSON 並執行語音合成與時間軸對齊，完成後切換至 16:9 編修工作台。

### 修正

- **核心 API 測試版本比對動態化**（[test_workbench_core.py](tests/test_workbench_core.py)）：修正 `/api/health` 與 `/api/changelog` 測試由寫死版本改為動態讀取 `package.json` 版本號進行比對。

## [1.2.0] - 2026-12-08

### 新增與核心節奏升級

- **語音節奏引擎 `BeatPacingContext` 與「一邊講說一邊動」全積木升級**（[BeatPacingContext.tsx](src/components/BeatPacingContext.tsx)、[EpisodePlayer.tsx](src/components/EpisodePlayer.tsx)）：
  - 建立共用節奏引擎 `BeatPacingProvider` 與 `useBeatPacing()` Hook（提供 `getItemPacing`、`getItemDelay`、`rangeProgress`、`progress`、`isPreview`），無需改動既有 102 種積木的外部 Props 簽名與劇本 JSON，即可直接驅動所有舊片與新片。
  - **自動語音與字幕句段對齊**：優先對齊 `timeline.json` 內建的逐句 `subtitles` 起始影格；若項目數與句數差距較大，則自動在有效語音區間（`5%`～`76%` `audioDurationFrames`）均勻展開，並保留最後約 12%～20% 時間完整展示全貌。
  - **柔和焦點接力**：當前旁白講解的項目自動亮起主題邊框與柔和光暈並微幅放大（`~1.03x`），已講過的項目退回正常邊框並維持清晰可讀（不透明度 `~0.9`）；在工作台積木挑選器縮圖（`SingleBlockPreview`）自動啟用 `isPreview: true` 維持全展開狀態。
- **全量改造 34 個積木元件檔（全部 102 種積木）**：
  - 全面涵蓋流程／時間軸／破題、對比／決策／重點、數據／圖表／動態排印、系統／程式碼／架構、結構／根因／互動介面與圖影解說全數 34 個元件檔，徹底解決積木只在前 1～2 秒跑完動畫後靜止的問題，實現從頭到尾跟著旁白推進的動態敘事體驗。

## [1.1.4] - 2026-12-08

### 新增

- **插入新幕支援多張圖片與視覺積木挑選**（[InsertBeatModal.tsx](workbench/ui/workspace/InsertBeatModal.tsx)、[VisualBlockPickerModal.tsx](workbench/ui/VisualBlockPickerModal.tsx)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[app.py](workbench/server/app.py)、[llm_runner.py](workbench/server/llm_runner.py)）：
  - 支援多選上傳與連續 `Ctrl+V` 貼上多張截圖（單幕最多 6 張），提供前移／後移排序與單張移除控制。
  - 整合 102 種動態視覺積木縮圖挑選器，預設「AI 自動推薦」，亦可指定任一積木並強制依其 Schema 與多張參考圖片生成單幕內容。
- **多張截圖步驟輪播支援停留秒數與切換效果**（[ImageExplainBlocks.tsx](src/components/blocks/ImageExplainBlocks.tsx)、[EpisodePlayer.tsx](src/components/EpisodePlayer.tsx)、[VisualBlockEditor.tsx](workbench/ui/VisualBlockEditor.tsx)、[episode.ts](src/types/episode.ts)）：
  - `image-sequence-steps` 新增整幕預設轉場與單步停留秒數（`durationSec`）／進入轉場（`fade-zoom`、`crossfade`、`slide-left`、`slide-up`、`zoom-in`、`none`），維持聲音先行不改旁白總長，並同步對齊步驟切換音效。
- **全部重算語音與即時試聽按鈕**（[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[app.py](workbench/server/app.py)）：
  - 頂部新增「全部重算語音」按鈕與確認視窗，強制依目前人物與語速重錄全部 AI 語音（保留自備真人錄音檔）。
  - 語音人物與語速右側新增 `POST /api/tts/preview` 試聽按鈕，支援瀏覽器快取免重複合成。
- **標籤膠囊字幕高亮編輯、項目快速排序與模型擴充**（[HighlightChipsInput.tsx](workbench/ui/workspace/HighlightChipsInput.tsx)、[VisualBlockEditor.tsx](workbench/ui/VisualBlockEditor.tsx)、[types.ts](workbench/ui/types.ts)）：
  - 字幕高亮詞改為標籤膠囊編輯器（Enter 新增、自動拆詞與去重），並將自動存檔防抖延長至 2.5 秒、避開中文輸入法組字期間並於失焦時即時儲存。
  - 積木編輯器所有陣列項目新增「上移 ↑ / 下移 ↓」快速排序按鈕；INNOLUX 模型清單新增 `gemini-4-hydrogen`。

### 修正

- **修復 `image-sequence-steps` 播放後段黑屏與音軌上限錯誤**（[ImageExplainBlocks.tsx](src/components/blocks/ImageExplainBlocks.tsx)、[EpisodePlayer.tsx](src/components/EpisodePlayer.tsx)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)）：
  - 改為預先同時掛載全部步驟圖片（上限放寬至 6 張），避免播放中途切換 `src` 觸發 `delayRender` 卡死；並為音效 `<Sequence>` 補上 `durationInFrames` 釋放音軌、調高播放器 `numberOfSharedAudioTags={16}` 且補上詳細 `errorFallback`。
- **AI 引擎狀態燈改為語意紅綠燈**（[app.py](workbench/server/app.py)、[App.tsx](workbench/ui/App.tsx)）：
  - `/api/health` 新增輕量端點可達性探測，側欄狀態燈排除主題色影響，連線正常固定顯示綠燈、異常顯示閃爍紅燈。
- **淺色主題編輯器配色與其他修正**（[VisualBlockEditor.tsx](workbench/ui/VisualBlockEditor.tsx)、[HighlightChipsInput.tsx](workbench/ui/workspace/HighlightChipsInput.tsx)、[App.tsx](workbench/ui/App.tsx)、[build_portable.ps1](scripts/build_portable.ps1)、[start_workbench.mjs](scripts/start_workbench.mjs)、[vite.config.mts](vite.config.mts)）：
  - 修正積木編輯器與高亮詞膠囊在淺色主題下的深灰底色，全面改用主題變數；修正不存在單集 `404` 無限輪詢、重新產生模型白名單覆寫與 `build_portable.ps1` 漏包 `CHANGELOG.md`／`vite.config.mts` 問題；消除 Node.js `DEP0190` 與 Vite CJS API 棄用警告。

## [1.1.3] - 2026-12-06

### 新增與設計系統更新

- **導入 `awesome-design-md` 技能並套用 Apple 淺色主題**（[.agents/skills/awesome-design-md](.agents/skills/awesome-design-md/SKILL.md)、[styles.css](workbench/ui/styles.css)）：
  - 下載並整合 `VoltAgent/awesome-design-md`（含 130+ 品牌 `DESIGN.md` 規範）至專案技能庫。
  - 依據 `apple/DESIGN.md` 規範全面重設淺色模式 Token（`#f5f5f7` 畫布、`#ffffff` 卡片、`#1d1d1f` 深曜石文字與 `#0066cc` / `#0071e3` Action Blue 互動色），並透過 `--accent-hover` 與 `--accent-shadow` 變數分離，讓深色模式維持焦糖沉穩橘配色。
- **重繪首頁雙欄工作台預覽卡並連動深淺主題**（[HeroStudioPreview.tsx](workbench/ui/components/HeroStudioPreview.tsx)、[LandingPage.tsx](workbench/ui/components/LandingPage.tsx)）：
  - 依真實工作台介面重新打造迷你雙欄剪輯室預覽（左側分鏡卡、轉場、積木標籤與 AI 指令列；右側 16:9 模擬播放器、主題色塊、字幕／角標開關與 MP4 匯出條）。
  - 預覽舞台主題自動跟隨頂部深／淺色開關連動（深色預設「群創深色」、淺色預設「群創淺色」），亦可點選色塊即時切換預覽。

### 修正

- **移除首頁展示區非必要跳轉連結**（[HeroStudioPreview.tsx](workbench/ui/components/HeroStudioPreview.tsx)、[LandingPage.tsx](workbench/ui/components/LandingPage.tsx)、[styles.css](workbench/ui/styles.css)）：
  - 取消右側預覽舞台與「101+1 種不重複 2D 視覺積木」分類卡片點擊進入工作台的連結與游標手勢，維持純展示與內部互動體驗。

## [1.1.2] - 2026-12-06

### 新增與視覺設計更新

- **全新工作台首頁與雙主題焦糖橘配色**（[LandingPage.tsx](workbench/ui/components/LandingPage.tsx)、[HeroStudioPreview.tsx](workbench/ui/components/HeroStudioPreview.tsx)、[styles.css](workbench/ui/styles.css)）：
  - 新增工作台 Landing Page 與即時互動製片預覽卡（展示劇本、動態圖解與語音時間軸同步結構）。
  - 全面調整深色與淺色主題主色系為**焦糖沉穩橘**（`#ea580c` / `#fb923c` / `#c2410c`），與錯誤提示（`--danger` 紅）明確區隔，消除誤判警告感。
- **劇本與語音生成即時進度條**（[app.py](workbench/server/app.py)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[types.ts](workbench/ui/types.ts)）：
  - 後端 `GET /api/episodes/{episode_id}` 新增 `generationProgress` 欄位，即時偵測 `BRIEF.md`、`-script.json`、已合成語音幕數與 `-timeline.json`，並為 JSON 讀取加上寫入中容錯。
  - 前端等待畫面新增混合式階段進度條、百分比與已耗時計時器（支援頁面重整接續計時，失敗時切換紅色並凍結當下進度）。

### 修正與同步

- **全專案 101+1（共 102 種）積木數量一致化**：
  - 同步更新前端 UI（[QuickComposer.tsx](workbench/ui/QuickComposer.tsx)、[LandingPage.tsx](workbench/ui/components/LandingPage.tsx)、[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)、[visualCatalog.ts](workbench/ui/visualCatalog.ts)）、後端 Prompt 與註解（[app.py](workbench/server/app.py)、[llm_runner.py](workbench/server/llm_runner.py)、[visual_registry.py](workbench/server/visual_registry.py)、[visual_sanitizer.py](workbench/server/visual_sanitizer.py)）以及全套文件（[README.md](README.md)、[BLOCKS_CATALOG.md](doc/BLOCKS_CATALOG.md)、[PROJECT_OVERVIEW.md](doc/PROJECT_OVERVIEW.md) 等），確保前後端與文件皆完整對齊 101+1 種積木規格。

## [1.1.1] - 2026-12-06

### 新增

- **生動故事化專案介紹腳本**：新增 [STUDIO_INTRO_STORY.md](doc/STUDIO_INTRO_STORY.md)，以痛點共鳴與故事節奏介紹 Tech Explainer Studio 核心工作流（五大來源、聲音先行、102 種動態積木、停筆秒存與雙軌出片）。

### 修正與優化

- **單幕 AI 重寫自動備援機制**（[llm_runner.py](workbench/server/llm_runner.py)）：
  - 新增 `_call_antigravity_cli_or_fallback`，當 `antigravity` 模式下本機 `gemini.cmd` / `claude.cmd` 失敗（例如 Google Workspace 帳號未設定 `GOOGLE_CLOUD_PROJECT`）時，自動依序備援嘗試已設定的 INNOLUX API、OpenAI 相容端點或本機模型端點。
  - 若所有備援引擎皆無法連線，改為直接回報明確錯誤訊息，不再靜默退回「特色一／說明」空白預設模板。
- **修復本機 CLI 非互動呼叫參數**（[llm_runner.py](workbench/server/llm_runner.py)、[agy_bridge.py](workbench/server/agy_bridge.py)）：
  - 修正 `_run_fast_cli` 與 `create_conversation` 降級路徑：一般長度 Prompt（`< 12,000` 字）直接帶 `-p` 參數呼叫，超長 Prompt 才結合 `-p` 與 `stdin` 傳遞，避免 CLI 進入互動模式而失敗。
- **工作台錯誤通知醒目化**（[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx)）：
  - 將 `toastMsg` 由左側頂部工具列改為**右下角固定浮動提示**，遇到 `❌`／`⚠️` 錯誤時自動切換為紅色警示樣式、延長顯示時間至 7 秒並提供關閉按鈕，確保捲動頁面時仍清楚可見。

## [1.1.0] - 2026-12-06

### 新增

- **92 → 102 種視覺積木與單一真實來源（Single Source of Truth）**：
  - 建立 [visual_registry.json](src/shared/visual_registry.json) 與載入器 [visual_registry.py](workbench/server/visual_registry.py)，統一管理 101 種標準積木與 `custom-svg` 逃生門之索引表、語意鄰居表與 Schema 範例。
  - 參考 `reactvideoeditor/remotion-templates` 補齊 10 個結構缺口積木（[MotionPackBlocks.tsx](src/components/blocks/MotionPackBlocks.tsx)）：`lower-third-card`（名牌卡）、`flip-card-reveal`（3D 翻轉卡）、`marquee-ribbon`（雙向跑馬燈）、`countdown-timer-hook`（倒數破題）、`circular-progress-rings`（進度圓環）、`progress-bar-race`（進度條競賽）、`area-stack-chart`（漸層面積圖）、`animated-checklist`（動態打勾清單）、`bubble-pop-callout`（氣泡彈跳字）與 `split-flap-board`（機械翻牌板）。
  - 新增一致性驗證腳本 [sync_visual_registry.py](scripts/sync_visual_registry.py)（並於 `package.json` 加入 `npm run verify:registry`），確保 JSON Registry、Python 後端、TypeScript 型別與前端 `visualCatalog.ts` 完全同步。
- **Schema-driven 視覺積木通用清洗引擎**：
  - 新增 [visual_sanitizer.py](workbench/server/visual_sanitizer.py)，從統一 Registry 的 `schemaExample` 推導原型骨架與遞迴清洗，取代原本合計近 2,000 行的手寫 `if/elif` 分支，並保留 `custom-svg` XSS 淨化、圖片百分比座標 `[0, 100]` 夾限與圖表索引邊界保護。
- **核心迴歸測試套件**：
  - 新增 [test_workbench_core.py](tests/test_workbench_core.py)（相容 `unittest` 與 `pytest`），覆蓋全部 92 種積木容錯清洗契約、`custom-svg` XSS 防護、圖片座標夾限、單集去重器及 FastAPI 核心唯讀路由。
- **多種主題類型**：主題除了配色，新增背景圖樣（`grid` 網格、`dots` 點陣、`scanline` 掃描線、`plain` 純色）。
  - 新增「紫羅蘭點陣」「極簡黑白」「霓虹洋紅掃描線」三個主題，共六個主題。
  - 主題清單集中在 `src/theme/tokens.ts`，型別、Remotion 參數驗證與工作台選單皆由此派生。

### 效能與架構優化

- **Remotion 播放器逐格渲染加速**：
  - [EpisodePlayer.tsx](src/components/EpisodePlayer.tsx) 的 `BeatVisualRenderer` 移除每影格觸發 `querySelectorAll('*')` 的全樹 DOM 掃描（預設字級縮放零遍歷，並改用 `MutationObserver` 僅處理動態新增節點），以 `useMemo` 快取章節與字幕清單，並將 900 行 `VisualBlockDispatcher` `switch` 重構為型別安全的元件映射表 `VISUAL_BLOCK_RENDERERS`。
- **後端領域路由拆分與資源控管**：
  - 抽離請求模型 [models.py](workbench/server/models.py) 與共用儲存層 [store.py](workbench/server/store.py)，將來源管理與渲染佇列拆分為獨立 FastAPI `APIRouter`（[routes/sources.py](workbench/server/routes/sources.py)、[routes/renders.py](workbench/server/routes/renders.py)）。
  - 為 `RENDER_TASKS` 加入 `RENDER_SEMAPHORE = asyncio.Semaphore(1)` 避免多 Remotion Chromium 進程並發導致 OOM，並自動清理超過 30 筆的歷史渲染紀錄。
  - `jobs.json` 與 `sources.json` 讀寫補上 `threading.Lock` 與原子寫入（`.tmp` + `os.replace`），`_refresh_active_jobs` 改為 `asyncio.gather` 並發查詢對話狀態。
- **LLM 與來源擷取／語音合成管線加速**：
  - [llm_runner.py](workbench/server/llm_runner.py) 修正 Prompt 僅注入 52 種舊積木與單幕生成硬切 `[:20]` 的問題，抽取共用 `_post_chat_completions` 與走 `stdin` 的 `_run_fast_cli`（避開 Windows 32KB 命令列長度限制），並補齊結構化日誌。
  - [ingest.py](workbench/server/ingest.py) 將 `BeautifulSoup` / `trafilatura` 解析移至 `asyncio.to_thread` 避免阻塞 event loop，並將 `_extract_html_images` 改為 `asyncio.Semaphore(4)` 並發下載外部圖片。
  - [build_audio.py](scripts/build_audio.py) 改為共用 `httpx.AsyncClient` 搭配 `asyncio.Semaphore(4)` 受控併發合成語音。
- **前端工作台元件拆解與輪詢效能**：
  - 抽離 [InsertBeatModal.tsx](workbench/ui/workspace/InsertBeatModal.tsx) 與 [BatchImageModal.tsx](workbench/ui/workspace/BatchImageModal.tsx)，並將 [EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx) 內全部 14 處阻塞式原生 `alert(...)` 統一改為非阻塞式 `showToast(...)`。
  - [App.tsx](workbench/ui/App.tsx) 修正輪詢 `useEffect` 依賴陣列避免每次更新重建 `setInterval`，並加入 `document.visibilityState` 檢查與防重疊鎖。

### 修正

- **原圖互動積木座標偏移**：[ImageExplainBlocks.tsx](src/components/blocks/ImageExplainBlocks.tsx) 新增貼齊圖片實際邊界的 `TightImageStage` 與共用 `MacWindowTitleBar`，修正 `ImageCursorWalkthroughScene` 與 `ImageCalloutPinsScene` 因 `objectFit: 'contain'` 留白造成的百分比座標偏移。
- **前端即時預覽字幕對齊**：[EpisodeWorkspace.tsx](workbench/ui/EpisodeWorkspace.tsx) 的 `liveTimeline` 在字幕行未變動時保留後端精準 Edge TTS word-timing，修改字幕時改用與 `build_audio.py` 對齊的提早秒數與跨幕截斷演算法。
- **自動秒存失敗卡死狀態**：修正 `flushVisualSave` 在網路或伺服器錯誤時永遠停在 `'saving'` 的問題，改為切換至 `'error'` 並顯示錯誤提示。
- **視覺積木表單編輯器**：[VisualBlockEditor.tsx](workbench/ui/VisualBlockEditor.tsx) 依積木型別拆分 `code-diff` 與 `state-machine` 的 `kind`、`cicd-pipeline` 與 `latency-percentile` 的 `status` 下拉選單，補齊 `motion`、`lane`、`result`、`focusEdge` 枚舉，並修正空陣列欄位誤判。
- **圖片積木路徑與 TTS 快取**：`app.py` 的 `_fix_script_media_paths` 完整涵蓋所有圖片積木型別；`build_audio.py` 修正 `_tts_meta.json` 遺失時 `.wav`/`.mp3` 快取檢查；[agy_bridge.py](workbench/server/agy_bridge.py) 改走 `stdin` 並追蹤背景 CLI 結束碼，防止任務永遠卡在執行中。
- **可攜包打包與過時指令**：[build_portable.ps1](scripts/build_portable.ps1) 排除 `public/media`、`workbench/ui/dist/audio` 與 `workbench/ui/dist/media` 防止個人媒體帶入可攜包，修正 `$PythonVer` 動態衍生檔名與 `findstr /R ":4321 "` 精準清理埠號；`package.json` 更新過時的 `render` / `render:clean` 單集指令。

### 變更

- 工作台單集頁的主題按鈕改用各主題的簡短名稱，不再使用 emoji。
- `uvicorn` 啟動預設關閉熱重載，改由環境變數 `WORKBENCH_RELOAD=1` 控制。
- `scripts/build_audio.py` 的 `--script` 參數省略時自動選取 `src/episodes/` 內第一份劇本。

## [1.0.1] - 2026-11-30

### 新增

- **字幕以旁白為準**：字幕行與旁白不一致時，重算語音會自動依旁白切成兩行；一致時保留微調過的換行。
- **字幕逐字對齊**：Edge TTS 合成時寫入逐字時間戳（`<音檔>.words.json`），字幕依實際發音時間顯示。沒有時間戳的音源（自備錄音、內網 TTS、Windows 離線語音）退回字數比例估算。
- **字幕提前秒數**：劇本新增 `subtitleLeadSeconds`（預設 0.5，範圍 0–2），工作台頂部可調，調整後需重算。
- **字幕不一致提示**：微調雙行字幕的文字與旁白不同時，畫面會顯示警告。
- **同步台詞確認**：「同步台詞至投影片與字幕」若會覆寫已有內容的標題、副標題或字幕，會先跳出確認。

### 修正

- 重算語音期間的編輯不再被覆寫：移除由 `audioVersion` 觸發的草稿重設，送出後只清除送出前未再修改的未儲存旗標。
- 「儲存並重算」與「秒存視覺」在伺服器端以每集一把鎖互斥，避免時間軸被另一方的舊快照覆寫。
- 修改中與劇本生成中的提示不再寫死為「Antigravity」，改依實際使用的引擎顯示（自訂 API、本機 AI、Gemini 等）。
- AI 產生的字幕不再被濃縮，後備切行也不再截斷到 24 字。

### 變更

- 字幕時間計算抽成共用函式，「儲存並重算」與「秒存視覺」產生的字幕時間一致。
- 重算後會把對齊後的字幕行寫回劇本，編輯區與實際字幕一致。
- 舊的 Edge 音檔缺少逐字時間戳，重算時會自動重新合成一次。
- 可攜版啟動腳本（`scripts/build_portable.ps1`）的伺服器位址改為 `0.0.0.0`。

## [1.0.0]

- 首個版本（標記於 `efaad88`）。
