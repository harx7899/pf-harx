# Rebuilds assets\Harshal_Pawar_Resume.pdf from index.html with Microsoft Edge (headless).
# The page's print styles print only the resume sheet (A4, two pages).
# Run after "python tools\build.py":   powershell -ExecutionPolicy Bypass -File tools\build-resume-pdf.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
          "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found.' }

$src = 'file:///' + ((Join-Path $root 'index.html') -replace '\\', '/') + '#resume'
$out = Join-Path $root 'assets\Harshal_Pawar_Resume.pdf'
$profile = Join-Path $env:TEMP 'resume-pdf-edge'
New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null

$tmp = Join-Path $env:TEMP ("resume-" + [guid]::NewGuid().ToString('N') + '.pdf')
# Edge logs harmless noise to stderr; don't let PowerShell treat it as a failure.
$ErrorActionPreference = 'Continue'
$p = Start-Process -FilePath $edge -Wait -PassThru -WindowStyle Hidden -ArgumentList @(
  '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=8000',
  "--user-data-dir=`"$profile`"", "--print-to-pdf=`"$tmp`"", "`"$src`"")
if (-not (Test-Path $tmp)) { throw "PDF was not written (Edge exit code $($p.ExitCode))." }
Move-Item -Force $tmp $out
Write-Host "Wrote $out ($((Get-Item $out).Length) bytes)"
