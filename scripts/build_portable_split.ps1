param(
    [ValidateSet("app", "runtime", "all")]
    [string]$Mode = "app",
    [string]$SyncServerAppsDir = "D:\Git_Code\AI_Tools\skill-store\portable_apps\tech-explainer-studio",
    [switch]$NoSync
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$PythonVer = "3.13.7"
$NodeVer = "22.19.0"

$CacheDir = Join-Path $ProjectRoot ".portable-cache"
$OutBase = Join-Path $ProjectRoot "dist-portable"
$RuntimeStage = Join-Path $OutBase "_stage-runtime"
$AppStage = Join-Path $OutBase "_stage-app"
$RuntimeZip = Join-Path $OutBase "TechExplainer-Runtime.zip"
$AppZip = Join-Path $OutBase "TechExplainer-App.zip"

$SevenZip = $null
$cand7z = @("7z.exe", "C:\Program Files\7-Zip\7z.exe", "C:\Program Files (x86)\7-Zip\7z.exe")
foreach ($c in $cand7z) {
    $cmd = Get-Command $c -ErrorAction SilentlyContinue
    if ($cmd) { $SevenZip = $cmd.Source; break }
    if (Test-Path $c) { $SevenZip = $c; break }
}

function Invoke-Robocopy {
    param(
        [string]$Source,
        [string]$Dest,
        [string[]]$ExtraArgs = @()
    )
    New-Item -ItemType Directory -Force -Path $Dest | Out-Null
    $argsList = @($Source, $Dest, "/E", "/XJ", "/MT:16", "/R:2", "/W:1", "/NFL", "/NDL", "/NJH", "/NJS", "/NP") + $ExtraArgs
    & robocopy @argsList | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "robocopy failed ($Source -> $Dest), ExitCode: $LASTEXITCODE"
    }
}

function Compress-StageDir {
    param(
        [string]$StageDir,
        [string]$ZipPath
    )
    if (Test-Path $ZipPath) {
        Remove-Item -Force $ZipPath
    }
    Push-Location $StageDir
    try {
        if ($SevenZip) {
            & $SevenZip a -tzip -mx=1 -mmt=on $ZipPath "." | Out-Null
            if ($LASTEXITCODE -ne 0) {
                throw "7z compression failed, ExitCode: $LASTEXITCODE"
            }
        } else {
            & tar.exe -a -c -f $ZipPath "."
            if ($LASTEXITCODE -ne 0) {
                throw "tar.exe compression failed, ExitCode: $LASTEXITCODE"
            }
        }
    } finally {
        Pop-Location
    }
}

function Build-RuntimePack {
    Write-Host "[Runtime] Building TechExplainer-Runtime.zip (Python + Node + node_modules)..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
    if (Test-Path $RuntimeStage) {
        cmd /c rmdir /s /q "$RuntimeStage" 2>$null
    }
    New-Item -ItemType Directory -Force -Path $RuntimeStage | Out-Null

    $PyZipName = "python-$PythonVer-embed-amd64.zip"
    $PyUrl = "https://www.python.org/ftp/python/$PythonVer/$PyZipName"
    $NodeZipName = "node-v$NodeVer-win-x64.zip"
    $NodeUrl = "https://nodejs.org/dist/v$NodeVer/$NodeZipName"

    $PyCacheZip = Join-Path $CacheDir $PyZipName
    if (-not (Test-Path $PyCacheZip)) {
        Write-Host "      Downloading portable Python $PythonVer..." -ForegroundColor Gray
        Invoke-WebRequest -Uri $PyUrl -OutFile $PyCacheZip -UseBasicParsing
    }
    $NodeCacheZip = Join-Path $CacheDir $NodeZipName
    if (-not (Test-Path $NodeCacheZip)) {
        Write-Host "      Downloading portable Node.js v$NodeVer..." -ForegroundColor Gray
        Invoke-WebRequest -Uri $NodeUrl -OutFile $NodeCacheZip -UseBasicParsing
    }

    $RuntimePy = Join-Path $RuntimeStage "runtime\python"
    New-Item -ItemType Directory -Force -Path $RuntimePy | Out-Null
    Expand-Archive -Path $PyCacheZip -DestinationPath $RuntimePy -Force

    $PthFile = Get-ChildItem -Path $RuntimePy -Filter "python*._pth" | Select-Object -First 1
    if (-not $PthFile) {
        throw "Cannot find python*._pth in $RuntimePy"
    }
    $PyShortVer = ($PythonVer.Split('.')[0..1]) -join ''
    $PthLines = @(
        "python$PyShortVer.zip",
        ".",
        "Lib\site-packages",
        "..\..",
        "import site"
    )
    [System.IO.File]::WriteAllLines($PthFile.FullName, $PthLines, [System.Text.UTF8Encoding]::new($false))

    $VenvSitePackages = Join-Path $ProjectRoot ".venv\Lib\site-packages"
    if (-not (Test-Path $VenvSitePackages)) {
        throw "Cannot find local .venv\Lib\site-packages."
    }
    Invoke-Robocopy -Source $VenvSitePackages -Dest (Join-Path $RuntimePy "Lib\site-packages") -ExtraArgs @("/XD", "__pycache__", ".pytest_cache")

    $NodeExtractTmp = Join-Path $CacheDir "node-extract"
    if (Test-Path $NodeExtractTmp) { Remove-Item -Recurse -Force $NodeExtractTmp }
    Expand-Archive -Path $NodeCacheZip -DestinationPath $NodeExtractTmp -Force
    $NodeInnerDir = Get-ChildItem -Path $NodeExtractTmp -Directory | Select-Object -First 1
    Invoke-Robocopy -Source $NodeInnerDir.FullName -Dest (Join-Path $RuntimeStage "runtime\node")
    Remove-Item -Recurse -Force $NodeExtractTmp

    Invoke-Robocopy -Source (Join-Path $ProjectRoot "node_modules") -Dest (Join-Path $RuntimeStage "node_modules")

    $packer = if ($SevenZip) { "7-Zip (multi-thread)" } else { "tar.exe" }
    Write-Host "      Compressing Runtime pack with $packer..." -ForegroundColor Gray
    Compress-StageDir -StageDir $RuntimeStage -ZipPath $RuntimeZip
    cmd /c rmdir /s /q "$RuntimeStage" 2>$null

    $SizeMb = [math]::Round((Get-Item $RuntimeZip).Length / 1MB, 1)
    Write-Host "[OK] Runtime pack ready: $RuntimeZip ($SizeMb MB)" -ForegroundColor Green
}

function Build-AppPack {
    Write-Host "[App] Building frontend static assets (npm run workbench:build)..." -ForegroundColor Cyan
    & npm.cmd run workbench:build
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend build failed."
    }

    if (Test-Path $AppStage) {
        cmd /c rmdir /s /q "$AppStage" 2>$null
    }
    New-Item -ItemType Directory -Force -Path $AppStage | Out-Null

    Invoke-Robocopy -Source (Join-Path $ProjectRoot "src") -Dest (Join-Path $AppStage "src") -ExtraArgs @(
        "/XF", "*-script.json", "*-timeline.json", "registry.ts"
    )
    $PortableRegistry = @"
// Auto-generated for portable package
import { CompiledEpisodeTimeline } from '../types/episode';

export interface RegisteredEpisode {
  episodeId: string;
  compositionId: string;
  timeline: CompiledEpisodeTimeline;
}

export const EPISODE_REGISTRY: RegisteredEpisode[] = [];
"@
    [System.IO.File]::WriteAllText((Join-Path $AppStage "src\episodes\registry.ts"), ($PortableRegistry -replace "`r?`n", "`r`n"), [System.Text.UTF8Encoding]::new($false))

    Invoke-Robocopy -Source (Join-Path $ProjectRoot "public") -Dest (Join-Path $AppStage "public") -ExtraArgs @(
        "/XD", (Join-Path $ProjectRoot "public\audio"), (Join-Path $ProjectRoot "public\media")
    )
    New-Item -ItemType Directory -Force -Path (Join-Path $AppStage "public\audio") | Out-Null
    New-Item -ItemType File -Force -Path (Join-Path $AppStage "public\audio\.gitkeep") | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $AppStage "public\media") | Out-Null
    New-Item -ItemType File -Force -Path (Join-Path $AppStage "public\media\.gitkeep") | Out-Null

    Invoke-Robocopy -Source (Join-Path $ProjectRoot "scripts") -Dest (Join-Path $AppStage "scripts") -ExtraArgs @("/XD", "__pycache__", "/XF", "build_portable.ps1", "build_portable_split.ps1")
    Invoke-Robocopy -Source (Join-Path $ProjectRoot "workbench") -Dest (Join-Path $AppStage "workbench") -ExtraArgs @(
        "/XD", "__pycache__", ".state", "node_modules", "mcp_app_src",
        (Join-Path $ProjectRoot "workbench\ui\dist\audio"),
        (Join-Path $ProjectRoot "workbench\ui\dist\media"),
        (Join-Path $ProjectRoot "workbench\ui\dist\bgm"),
        (Join-Path $ProjectRoot "workbench\ui\dist\sfx"),
        (Join-Path $ProjectRoot "workbench\ui\dist\brand"),
        "/XF", ".ai_config.json", ".runtime_bridge.json", "server.log", "server.log.1"
    )

    $RootFiles = @("package.json", "tsconfig.json", "remotion.config.ts", "vite.config.mts", "requirements.txt", "README.md", "CHANGELOG.md")
    foreach ($f in $RootFiles) {
        $srcFile = Join-Path $ProjectRoot $f
        if (Test-Path $srcFile) {
            Copy-Item -Path $srcFile -Destination (Join-Path $AppStage $f) -Force
        }
    }
    New-Item -ItemType Directory -Force -Path (Join-Path $AppStage "out") | Out-Null

    $LaunchBat = @'
@echo off
chcp 65001 >nul
title Tech Explainer Studio - Portable
cd /d "%~dp0"
set "PATH=%~dp0runtime\node;%~dp0runtime\python;%PATH%"
set "PYTHONUTF8=1"
for /f "tokens=5" %%a in ('netstat -ano -p TCP ^| findstr /R ":4321 " ^| findstr "LISTENING"') do (
    if not "%%a"=="0" taskkill /F /T /PID %%a >nul 2>nul
)
start "" /B powershell -NoProfile -Command "for ($i=0; $i -lt 60; $i++) { Start-Sleep -Milliseconds 400; try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4321/openapi.json' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:4321'; break } } catch {} }"
"%~dp0runtime\python\python.exe" -m uvicorn workbench.server.app:app --host 0.0.0.0 --port 4321
'@
    [System.IO.File]::WriteAllText((Join-Path $AppStage "Start-Workbench.bat"), ($LaunchBat -replace "`r?`n", "`r`n"), [System.Text.UTF8Encoding]::new($false))

    Compress-StageDir -StageDir $AppStage -ZipPath $AppZip
    cmd /c rmdir /s /q "$AppStage" 2>$null

    $SizeMb = [math]::Round((Get-Item $AppZip).Length / 1MB, 1)
    Write-Host "[OK] App pack ready: $AppZip ($SizeMb MB)" -ForegroundColor Green
}

$sw = [System.Diagnostics.Stopwatch]::StartNew()
if ($Mode -eq "runtime" -or $Mode -eq "all") { Build-RuntimePack }
if ($Mode -eq "app" -or $Mode -eq "all") { Build-AppPack }

if (-not $NoSync -and -not [string]::IsNullOrWhiteSpace($SyncServerAppsDir)) {
    $SkillStoreParent = Split-Path -Parent (Split-Path -Parent $SyncServerAppsDir)
    if (Test-Path $SkillStoreParent) {
        New-Item -ItemType Directory -Force -Path $SyncServerAppsDir | Out-Null
        if (($Mode -eq "runtime" -or $Mode -eq "all") -and (Test-Path $RuntimeZip)) {
            Copy-Item -Path $RuntimeZip -Destination (Join-Path $SyncServerAppsDir "TechExplainer-Runtime.zip") -Force
            Write-Host "[Sync] Copied TechExplainer-Runtime.zip -> $SyncServerAppsDir" -ForegroundColor DarkCyan
        }
        if (($Mode -eq "app" -or $Mode -eq "all") -and (Test-Path $AppZip)) {
            Copy-Item -Path $AppZip -Destination (Join-Path $SyncServerAppsDir "TechExplainer-App.zip") -Force
            Write-Host "[Sync] Copied TechExplainer-App.zip -> $SyncServerAppsDir" -ForegroundColor DarkCyan
        }
    }
}

$sw.Stop()
Write-Host ("Done in {0:n1}s." -f $sw.Elapsed.TotalSeconds) -ForegroundColor Cyan
