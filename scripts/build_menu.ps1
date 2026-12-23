$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

function Show-Menu {
    Clear-Host
    Write-Host "================================================================" -ForegroundColor DarkGray
    Write-Host "  Tech Explainer Studio - 互動式打包工具" -ForegroundColor Cyan
    Write-Host "================================================================" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "  請選擇要產生的打包模式：" -ForegroundColor White
    Write-Host ""
    Write-Host "  [1] 僅更新 App 程式碼包（日常推薦，最快）" -ForegroundColor Green
    Write-Host "      - 適用：修改 UI、後端 Python、動態積木或文案"
    Write-Host "      - 產出：dist-portable\TechExplainer-App.zip（已去重瘦身，並自動同步至 Skill Store Server）"
    Write-Host "      - 搭配：Skill Store 會自動跳過未變更的 Runtime，秒速更新"
    Write-Host ""
    Write-Host "  [2] 僅更新 Runtime 環境包" -ForegroundColor Yellow
    Write-Host "      - 適用：異動 requirements.txt、package.json 或 Python/Node 版本"
    Write-Host "      - 產出：dist-portable\TechExplainer-Runtime.zip（約 500 MB，約 1-2 分鐘）"
    Write-Host ""
    Write-Host "  [3] 同時產生雙包（Runtime + App）" -ForegroundColor Cyan
    Write-Host "      - 適用：首次建立雙包分發，或同時修改程式碼與相依套件"
    Write-Host "      - 產出：TechExplainer-Runtime.zip + TechExplainer-App.zip"
    Write-Host ""
    Write-Host "  [4] 產生傳統完整單包（向下相容）" -ForegroundColor Gray
    Write-Host "      - 適用：直接提供給沒有 Skill Store 的同事解壓即用"
    Write-Host "      - 產出：dist-portable\TechExplainer-Portable.zip（約 505 MB，約 2-3 分鐘）"
    Write-Host ""
    Write-Host "  [0] 取消離開" -ForegroundColor DarkGray
    Write-Host ""
    Write-Host "================================================================" -ForegroundColor DarkGray
}

while ($true) {
    Show-Menu
    $choice = Read-Host "請輸入選項 [1/2/3/4/0]（直接按 Enter 預設為 1）"
    if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "1" }
    $choice = $choice.Trim()

    switch ($choice) {
        "1" {
            Write-Host "`n[執行] 僅更新 App 程式碼包（TechExplainer-App.zip）`n" -ForegroundColor Green
            & (Join-Path $PSScriptRoot "build_portable_split.ps1") -Mode app
            break
        }
        "2" {
            Write-Host "`n[執行] 僅更新 Runtime 環境包（TechExplainer-Runtime.zip）`n" -ForegroundColor Yellow
            & (Join-Path $PSScriptRoot "build_portable_split.ps1") -Mode runtime
            break
        }
        "3" {
            Write-Host "`n[執行] 同時產生雙包（TechExplainer-Runtime.zip + TechExplainer-App.zip）`n" -ForegroundColor Cyan
            & (Join-Path $PSScriptRoot "build_portable_split.ps1") -Mode all
            break
        }
        "4" {
            Write-Host "`n[執行] 產生傳統完整單包（TechExplainer-Portable.zip）`n" -ForegroundColor Gray
            & (Join-Path $PSScriptRoot "build_portable.ps1")
            break
        }
        "0" {
            exit 0
        }
        default {
            Write-Host "`n[提示] 無效的選項：$choice，請重新輸入。" -ForegroundColor Red
            Start-Sleep -Seconds 1
            continue
        }
    }
    break
}

Write-Host "`n[OK] 打包作業完成！" -ForegroundColor Green
Read-Host "按 Enter 鍵結束" | Out-Null