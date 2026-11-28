# Tech Explainer Studio — Agent Instructions

- 一律使用繁體中文（台灣用語）撰寫劇本台詞、字幕、UI 文案與程式碼註解。
- 製作或修改解說影片時，請遵循上層工作區技能 `../.agents/skills/tech-explainer-video/SKILL.md` 的「聲音先行（Audio-First）」流程：
  1. 先新增或修改 `src/episodes/<episodeId>-script.json`
  2. 執行 `.\.venv\Scripts\python.exe scripts/build_audio.py --script src/episodes/<episodeId>-script.json` 產出語音與精確影格時間軸
  3. 執行 `npm run typecheck` 確認型別正確，再透過 `npm run studio` 預覽或 `npx remotion render` 輸出 MP4。
