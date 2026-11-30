# ZeroTrace Checkpoint Auto-Resume & Integrity Script
# Usage: powershell scripts/resume_checkpoint.ps1

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   ZeroTrace Auto-Resume & Failover Health Check" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$checkpointFile = Join-Path $PSScriptRoot "..\.zerotrace_checkpoint.json"
if (-not (Test-Path $checkpointFile)) {
    Write-Error "Checkpoint file not found at $checkpointFile"
    exit 1
}

$checkpoint = Get-Content $checkpointFile -Raw | ConvertFrom-Json
Write-Host "Checkpoint Version: $($checkpoint.checkpoint_version)" -ForegroundColor Green
Write-Host "Current Phase:      Phase $($checkpoint.current_phase)" -ForegroundColor Green
Write-Host "Overall Status:     $($checkpoint.status)" -ForegroundColor Green
Write-Host "Last Updated:       $($checkpoint.updated_at)" -ForegroundColor DarkGray

Write-Host "`n[1/3] Checking Git Status..." -ForegroundColor Yellow
git status --short

Write-Host "`n[2/3] Checking Website Dist Integrity..." -ForegroundColor Yellow
$distIndex = Join-Path $PSScriptRoot "..\website\dist\index.html"
$distSitemap = Join-Path $PSScriptRoot "..\website\dist\sitemap.xml"
if ((Test-Path $distIndex) -and (Test-Path $distSitemap)) {
    Write-Host "  -> website/dist is intact and pre-rendered." -ForegroundColor Green
} else {
    Write-Warning "  -> website/dist missing or incomplete. Rebuilding..."
    Set-Location (Join-Path $PSScriptRoot "..\website")
    npm run build
}

Write-Host "`n[3/4] Checking Setup Installer EXE..." -ForegroundColor Yellow
$setupPath = Join-Path $PSScriptRoot "..\publish\ZeroTrace-Setup-v1.0.0.exe"
if (Test-Path $setupPath) {
    $setupItem = Get-Item $setupPath
    $sizeMb = [Math]::Round($setupItem.Length / 1MB, 2)
    Write-Host "  -> Setup Installer EXE present ($sizeMb MB): $setupPath" -ForegroundColor Green
} else {
    Write-Warning "  -> Setup Installer EXE not found in publish/"
}

Write-Host "`n[4/4] Checking Portable Release Zip..." -ForegroundColor Yellow
$zipPath = Join-Path $PSScriptRoot "..\publish\ZeroTrace-v1.0.0-win-x64.zip"
if (Test-Path $zipPath) {
    $zipItem = Get-Item $zipPath
    $sizeMb = [Math]::Round($zipItem.Length / 1MB, 2)
    Write-Host "  -> Portable ZIP present ($sizeMb MB): $zipPath" -ForegroundColor Green
} else {
    Write-Warning "  -> Portable ZIP not found in publish/"
}

Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host "   ZeroTrace Checkpoint Verification COMPLETE" -ForegroundColor Cyan
Write-Host "   Ready to resume or deploy without re-running past work." -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
