<#
  Sets up this Windows PC as the app's AI backend. Run it in PowerShell from the repo:

      powershell -ExecutionPolicy Bypass -File server\pc\setup.ps1

  Safe to run again: it updates and restarts the server, and keeps your app key.
  What it does:
    1. checks Node.js and your Claude sign-in (`ant auth login`; no API key is used or stored)
    2. installs and builds the server
    3. writes server\.env once (a new random app key, backups folder)
    4. starts the server now and every time you sign in to Windows, restarting it if it stops
    5. publishes it at a fixed https address with Tailscale Funnel, so the phone reaches it anywhere
    6. shows a QR code: scan it with the phone and the app connects to this PC
#>
# 'Continue', not 'Stop': Windows PowerShell 5.1 turns any stderr line from a native tool (npm, ant,
# tailscale) into a terminating error under 'Stop'. Each step checks its own result instead.
$ErrorActionPreference = 'Continue'
$Server = Split-Path -Parent $PSScriptRoot
Set-Location $Server
$Port = 8787

function Step($m) { Write-Host "`n== $m" -ForegroundColor Cyan }
function Fail($m) { Write-Host $m -ForegroundColor Red; exit 1 }
function Note($m) { Write-Host $m -ForegroundColor Yellow }

Step 'Node.js'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail 'Node.js 20 or later is needed. Install it with:  winget install OpenJS.NodeJS.LTS  then open a new PowerShell and run this again.' }
$major = [int]((node -v).TrimStart('v').Split('.')[0])
if ($major -lt 20) { Fail "Node.js $(node -v) is too old; 20 or later is needed (winget upgrade OpenJS.NodeJS.LTS)." }
Write-Host "Node $(node -v)"

Step 'Claude sign-in'
if (-not (Get-Command ant -ErrorAction SilentlyContinue)) { Fail 'The Anthropic CLI (ant) is not installed. Install it, run  ant auth login  and then run this again.' }
if ($env:ANTHROPIC_API_KEY -or $env:ANTHROPIC_AUTH_TOKEN) { Note 'An ANTHROPIC_API_KEY or ANTHROPIC_AUTH_TOKEN variable is set on this PC. It overrides your sign-in; remove it if you meant to use ant auth login.' }
$status = (& ant auth status 2>&1 | Out-String)
if ($status -notmatch '\(active\)') {
  Write-Host 'Not signed in yet. Opening the browser to sign in...'
  & ant auth login
  $status = (& ant auth status 2>&1 | Out-String)
  if ($status -notmatch '\(active\)') { Fail 'Still no active sign-in. Run  ant auth login  and then this script again.' }
}
Write-Host 'Signed in. The server uses this sign-in; no key is copied anywhere.'

Step 'Build'
& npm ci --no-audit --no-fund
if ($LASTEXITCODE) { Fail 'npm ci failed (see above).' }
& npm run build
if ($LASTEXITCODE) { Fail 'Build failed (see above).' }

Step 'Settings'
$envFile = Join-Path $Server '.env'
if (-not (Test-Path $envFile)) {
  $bytes = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $key = -join ($bytes | ForEach-Object { $_.ToString('x2') })
  # Backups are encrypted on the phone; keeping them in OneDrive gives an off-PC copy too.
  $backups = if ($env:OneDrive) { Join-Path $env:OneDrive 'targetupsc-backups' } else { Join-Path $env:LOCALAPPDATA 'targetupsc\backups' }
  @("APP_KEY=$key", 'HOST=127.0.0.1', "PORT=$Port", 'DAILY_LIMIT=500', "BACKUP_DIR=$backups") | Set-Content -Encoding ascii $envFile
  Write-Host "Wrote server\.env (new app key; backups in $backups)."
} else {
  Write-Host 'server\.env exists; keeping your app key.'
}

Step 'Start with Windows'
$run = Join-Path $PSScriptRoot 'run.ps1'
$startup = [Environment]::GetFolderPath('Startup')
$vbs = Join-Path $startup 'targetupsc-server.vbs'
"CreateObject(""Wscript.Shell"").Run ""powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """"$run"""""", 0, False" | Set-Content -Encoding ascii $vbs
# Stop a running copy (the new build starts below).
# The keep-alive loop first, so it cannot restart the old server; then the server itself.
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*pc\run.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*dist*index.js*' -and $_.CommandLine -like '*env-file*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 1
Start-Process wscript.exe -ArgumentList "`"$vbs`""
$ok = $false
foreach ($i in 1..20) {
  Start-Sleep -Seconds 1
  try { $h = Invoke-RestMethod "http://127.0.0.1:$Port/health" -TimeoutSec 2 -ErrorAction Stop; $ok = $true; break } catch {}
}
if (-not $ok) { Fail "The server did not start. See $Server\data\server.log" }
Start-Sleep -Seconds 3
$h = Invoke-RestMethod "http://127.0.0.1:$Port/health" -TimeoutSec 5 -ErrorAction Stop
Write-Host "Server running on this PC: model $($h.model), Claude $(if ($h.ai) { 'ready' } else { 'NOT signed in' })."

Step 'Reach it from anywhere (Tailscale Funnel)'
if (-not (Get-Command tailscale -ErrorAction SilentlyContinue)) {
  Note 'Tailscale is not installed. Install it (winget install Tailscale.Tailscale), sign in, then run this script again.'
  Note "Until then the phone can reach the server only through this PC's own Wi-Fi address."
  exit 0
}
& tailscale funnel --bg $Port
if ($LASTEXITCODE) { Fail 'Tailscale Funnel did not start. If it printed a link, open it to allow Funnel for this PC, then run this again.' }
# TeachMeBetter Studio's phone server (port 4547) under /studio, so Studio sync works away from home too.
& tailscale funnel --bg --set-path=/studio http://127.0.0.1:4547
if ($LASTEXITCODE) { Note 'Could not add the /studio path for TeachMeBetter Studio; the AI server is unaffected.' }
$ts = (& tailscale status --json | Out-String) | ConvertFrom-Json
$dns = if ($ts -and $ts.Self -and $ts.Self.DNSName) { $ts.Self.DNSName.TrimEnd('.') } else { '' }
if (-not $dns) { Fail 'Could not read this PC''s Tailscale name. Is Tailscale signed in?' }
$url = "https://$dns"
Write-Host "Public address: $url  (new addresses can take up to 10 minutes to resolve)"
Write-Host "Studio sync:    $url/studio  (put this in Studio > Phone > public address)"

Step 'Connect the phone'
& node (Join-Path $Server 'scripts\pair.mjs') $url
Write-Host "`nDone. The server starts whenever you sign in to Windows. Keep the PC awake (Settings > System > Power > Never sleep)." -ForegroundColor Green
