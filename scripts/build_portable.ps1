param(
    [switch]$SkipZip
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$PythonVer = "3.13.7"
$NodeVer = "22.19.0"

$CacheDir = Join-Path $ProjectRoot ".portable-cache"
$OutBase = Join-Path $ProjectRoot "dist-portable"
$PortableDir = Join-Path $OutBase "TechExplainer-Portable"
$ZipPath = Join-Path $OutBase "TechExplainer-Portable.zip"

$PyZipName = "python-$PythonVer-embed-amd64.zip"
$PyUrl = "https://www.python.org/ftp/python/$PythonVer/$PyZipName"
$NodeZipName = "node-v$NodeVer-win-x64.zip"
$NodeUrl = "https://nodejs.org/dist/v$NodeVer/$NodeZipName"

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

Write-Host "[1/6] Building frontend static assets (npm run workbench:build)..." -ForegroundColor Cyan
& npm.cmd run workbench:build
if ($LASTEXITCODE -ne 0) {
    throw "Frontend build failed. Please verify 'npm run workbench:build' succeeds."
}

Write-Host "[2/6] Preparing output directory and runtime cache..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
if (Test-Path $PortableDir) {
    cmd /c rmdir /s /q "$PortableDir" 2>$null
    if (Test-Path $PortableDir) {
        Start-Sleep -Milliseconds 600
        Remove-Item -Recurse -Force $PortableDir -ErrorAction SilentlyContinue
    }
}
New-Item -ItemType Directory -Force -Path $PortableDir | Out-Null

$PyCacheZip = Join-Path $CacheDir $PyZipName
if (-not (Test-Path $PyCacheZip)) {
    Write-Host "      Downloading portable Python $PythonVer ($PyUrl)..." -ForegroundColor Gray
    Invoke-WebRequest -Uri $PyUrl -OutFile $PyCacheZip -UseBasicParsing
}

$NodeCacheZip = Join-Path $CacheDir $NodeZipName
if (-not (Test-Path $NodeCacheZip)) {
    Write-Host "      Downloading portable Node.js v$NodeVer ($NodeUrl)..." -ForegroundColor Gray
    Invoke-WebRequest -Uri $NodeUrl -OutFile $NodeCacheZip -UseBasicParsing
}

Write-Host "[3/6] Assembling standalone Python runtime & site-packages..." -ForegroundColor Cyan
$RuntimePy = Join-Path $PortableDir "runtime\python"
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
    throw "Cannot find local .venv\Lib\site-packages. Please install Python dependencies first."
}
# Native modules (e.g. pydantic_core) are built per Python version (cp312, cp313...).
# The venv must match the embedded runtime, otherwise the portable app fails with ImportError.
$VenvCfg = Get-Content (Join-Path $ProjectRoot ".venv\pyvenv.cfg") -Raw
$VenvMinor = [regex]::Match($VenvCfg, 'version(?:_info)?\s*=\s*(\d+\.\d+)').Groups[1].Value
$EmbedMinor = ($PythonVer.Split('.')[0..1]) -join '.'
if ($VenvMinor -ne $EmbedMinor) {
    throw ".venv uses Python $VenvMinor but the portable runtime is Python $EmbedMinor. Recreate it with: py -$EmbedMinor -m venv .venv"
}
$TargetSitePackages = Join-Path $RuntimePy "Lib\site-packages"
Invoke-Robocopy -Source $VenvSitePackages -Dest $TargetSitePackages -ExtraArgs @("/XD", "__pycache__", ".pytest_cache")

Write-Host "[4/6] Assembling standalone Node.js v$NodeVer runtime..." -ForegroundColor Cyan
$NodeExtractTmp = Join-Path $CacheDir "node-extract"
if (Test-Path $NodeExtractTmp) {
    Remove-Item -Recurse -Force $NodeExtractTmp
}
Expand-Archive -Path $NodeCacheZip -DestinationPath $NodeExtractTmp -Force
$NodeInnerDir = Get-ChildItem -Path $NodeExtractTmp -Directory | Select-Object -First 1
$RuntimeNode = Join-Path $PortableDir "runtime\node"
Invoke-Robocopy -Source $NodeInnerDir.FullName -Dest $RuntimeNode
Remove-Item -Recurse -Force $NodeExtractTmp

Write-Host "[5/6] Copying source code, compiled UI, and node_modules (excluding personal episodes)..." -ForegroundColor Cyan
Invoke-Robocopy -Source (Join-Path $ProjectRoot "src") -Dest (Join-Path $PortableDir "src") -ExtraArgs @(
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
[System.IO.File]::WriteAllText((Join-Path $PortableDir "src\episodes\registry.ts"), ($PortableRegistry -replace "`r?`n", "`r`n"), [System.Text.UTF8Encoding]::new($false))

Invoke-Robocopy -Source (Join-Path $ProjectRoot "public") -Dest (Join-Path $PortableDir "public") -ExtraArgs @(
    "/XD", (Join-Path $ProjectRoot "public\audio"), (Join-Path $ProjectRoot "public\media")
)
New-Item -ItemType Directory -Force -Path (Join-Path $PortableDir "public\audio") | Out-Null
New-Item -ItemType File -Force -Path (Join-Path $PortableDir "public\audio\.gitkeep") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $PortableDir "public\media") | Out-Null
New-Item -ItemType File -Force -Path (Join-Path $PortableDir "public\media\.gitkeep") | Out-Null

Invoke-Robocopy -Source (Join-Path $ProjectRoot "scripts") -Dest (Join-Path $PortableDir "scripts") -ExtraArgs @("/XD", "__pycache__", "/XF", "build_portable.ps1")
Invoke-Robocopy -Source (Join-Path $ProjectRoot "workbench") -Dest (Join-Path $PortableDir "workbench") -ExtraArgs @(
    "/XD", "__pycache__", ".state", "node_modules",
    (Join-Path $ProjectRoot "workbench\ui\dist\audio"),
    (Join-Path $ProjectRoot "workbench\ui\dist\media"),
    "/XF", ".ai_config.json", ".runtime_bridge.json"
)
Invoke-Robocopy -Source (Join-Path $ProjectRoot "node_modules") -Dest (Join-Path $PortableDir "node_modules")

$RootFiles = @("package.json", "tsconfig.json", "remotion.config.ts", "vite.config.mts", "requirements.txt", "README.md", "CHANGELOG.md")
foreach ($f in $RootFiles) {
    $srcFile = Join-Path $ProjectRoot $f
    if (Test-Path $srcFile) {
        Copy-Item -Path $srcFile -Destination (Join-Path $PortableDir $f) -Force
    }
}
New-Item -ItemType Directory -Force -Path (Join-Path $PortableDir "out") | Out-Null

Write-Host "[6/6] Generating launcher Start-Workbench.bat..." -ForegroundColor Cyan
$LaunchBat = @'
@echo off
chcp 65001 >nul
title Tech Explainer Studio - Portable
cd /d "%~dp0"

set "PATH=%~dp0runtime\node;%~dp0runtime\python;%PATH%"
set "PYTHONUTF8=1"

echo ========================================================
echo   Tech Explainer Studio - Portable Workbench
echo ========================================================
echo.

for /f "tokens=5" %%a in ('netstat -ano -p TCP ^| findstr /R ":4321 " ^| findstr "LISTENING"') do (
    if not "%%a"=="0" taskkill /F /T /PID %%a >nul 2>nul
)

echo [INFO] Starting workbench server at http://127.0.0.1:4321 ...
echo        Browser will open automatically. Close this window to stop.
echo.

start "" /B powershell -NoProfile -Command "for ($i=0; $i -lt 60; $i++) { Start-Sleep -Milliseconds 400; try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4321/openapi.json' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:4321'; break } } catch {} }"

"%~dp0runtime\python\python.exe" -m uvicorn workbench.server.app:app --host 0.0.0.0 --port 4321

if errorlevel 1 (
    echo.
    echo [ERROR] Server exited unexpectedly. See details above.
    pause
)
'@
$LaunchBatCrlf = ($LaunchBat -replace "`r?`n", "`r`n")
[System.IO.File]::WriteAllText((Join-Path $PortableDir "Start-Workbench.bat"), $LaunchBatCrlf, [System.Text.UTF8Encoding]::new($false))

if (-not $SkipZip) {
    Write-Host "Compressing TechExplainer-Portable.zip (tens of thousands of files, please wait 1-3 min)..." -ForegroundColor Cyan
    if (Test-Path $ZipPath) {
        Remove-Item -Force $ZipPath
    }
    Push-Location $OutBase
    try {
        & tar.exe -a -c -f $ZipPath "TechExplainer-Portable"
        if ($LASTEXITCODE -ne 0) {
            throw "tar.exe compression failed, ExitCode: $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
}

Write-Host ""
Write-Host "[OK] Portable package ready!" -ForegroundColor Green
Write-Host "     Folder: $PortableDir"
if (-not $SkipZip -and (Test-Path $ZipPath)) {
    $SizeMb = [math]::Round((Get-Item $ZipPath).Length / 1MB, 1)
    Write-Host "     Zip:    $ZipPath ($SizeMb MB)"
}
Write-Host "     On the target PC, extract and double-click Start-Workbench.bat!"
