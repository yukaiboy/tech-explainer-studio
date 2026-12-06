---
name: awesome-design-md
description: >-
  從 VoltAgent/awesome-design-md 精選設計系統庫（design-md/<brand>/DESIGN.md，含 Apple、Linear、Stripe、Vercel 等 130+ 品牌）讀取色彩 Token、字體排印、圓角與元件規範，並套用至本專案前端 UI 或主題配色。
---

# Awesome DESIGN.md Skill

此技能收錄來自 `https://github.com/VoltAgent/awesome-design-md` 的真實設計系統文件（位於 `design-md/<brand>/DESIGN.md`）。

## 使用方式

1. 根據使用者指定的品牌（例如 `apple`、`linear`、`stripe`、`vercel`），先讀取對應的 `design-md/<brand>/DESIGN.md`。
2. 抽取 `colors`、`typography`、`rounded`、`spacing` 與設計原則，對映轉換為目標樣式檔（如 `workbench/ui/styles.css` 的 CSS Custom Properties）。
3. 套用時保持原本深色／淺色結構的語意分離（例如 `--danger`、`--success`、`--warning` 不與主互動色混淆），並確保對比度清晰。
4. 修改完成後執行 `npm run typecheck` 與 `npm run workbench:build` 驗證並重建前端產物。
