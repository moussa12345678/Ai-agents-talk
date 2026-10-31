# ZENITH AI MANGA STUDIO — Windows Build Smoke Test
# ----------------------------------------------------
# Purpose: on a real Windows machine, verify the app builds, tests pass, launches,
# stays alive, and can be terminated cleanly.
# Prefers the PACKAGED app (release/win-unpacked) when present — the riskiest path
# (asar + unpacked natives + harfbuzzjs dynamic import) — and falls back to the dev tree.
# Usage:  powershell -ExecutionPolicy Bypass -File scripts/windows-smoke-test.ps1
# Options: -SkipInstall (npm ci already done), -SkipTests (build-only smoke), -WaitSeconds N
param(
  [switch]$SkipInstall,
  [switch]$SkipTests,
  [int]$WaitSeconds = 12
)
$ErrorActionPreference = 'Stop'
Write-Host '===== ZENITH AI MANGA STUDIO — Windows Smoke Test ====='

Write-Host '[1/6] Node version:' (node --version)
if (-not $SkipInstall) {
  Write-Host '[2/6] npm ci ...'
  npm ci
  if ($LASTEXITCODE -ne 0) { throw 'FAIL: npm ci' }
} else { Write-Host '[2/6] npm ci skipped' }

Write-Host '[3/6] typecheck ...'
npm run typecheck
if ($LASTEXITCODE -ne 0) { throw 'FAIL: typecheck' }

Write-Host '[4/6] build ...'
npm run build
if ($LASTEXITCODE -ne 0) { throw 'FAIL: build' }

if (-not $SkipTests) {
  Write-Host '[5/6] automated tests ...'
  npm test
  if ($LASTEXITCODE -ne 0) { throw 'FAIL: tests' }
} else { Write-Host '[5/6] tests skipped' }

# اختيار الهدف: النسخة المغلفة إن وُجدت، وإلا شجرة التطوير
$packagedExe = Get-ChildItem -Path '.\release\win-unpacked' -Filter '*.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($packagedExe) {
  Write-Host "[6/6] launching PACKAGED app: $($packagedExe.FullName) for $WaitSeconds seconds ..."
  $proc = Start-Process -FilePath $packagedExe.FullName -PassThru
} else {
  Write-Host "[6/6] launching DEV build (release/win-unpacked not found — run 'npm run dist:win' for the packaged path) for $WaitSeconds seconds ..."
  $proc = Start-Process -FilePath '.\node_modules\.bin\electron.cmd' -ArgumentList '.' -PassThru
}
Start-Sleep -Seconds $WaitSeconds
if ($proc.HasExited) { throw "FAIL: app exited prematurely (exit code $($proc.ExitCode))" }
Write-Host "App process is alive (PID $($proc.Id)). Window should be visible on screen."
Write-Host 'Terminating process tree ...'
# مراجعة R3: قتل شجرة العمليات كاملة (cmd wrapper يتيح أطفالاً)
taskkill /PID $proc.Id /T /F 2>$null | Out-Null
if (-not $?) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
Write-Host '===== SMOKE TEST PASSED ====='
