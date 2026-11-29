@echo off
chcp 65001 >nul
title Tech Explainer Studio - Build Portable
cd /d "%~dp0"

echo ========================================================
echo   Tech Explainer Studio - Build Portable Package
echo ========================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build_portable.ps1" %*
if errorlevel 1 (
    echo.
    echo [ERROR] Portable build failed.
    pause
    exit /b 1
)

echo.
pause
