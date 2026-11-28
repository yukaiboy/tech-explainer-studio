@echo off
chcp 65001 >nul
title Tech Explainer Studio - 製片工作台
cd /d "%~dp0"

echo ========================================================
echo   Tech Explainer Studio — 2D 動態圖解製片工作台
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [錯誤] 找不到 Node.js，請先確認已安裝 Node.js 並加入 PATH。
    pause
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo [錯誤] 找不到 Python 虛擬環境 .venv\Scripts\python.exe！
    pause
    exit /b 1
)

node scripts\start_workbench.mjs --open

if errorlevel 1 (
    echo.
    echo [提示] 工作台異常結束，請檢視上方錯誤訊息。
    pause
)
