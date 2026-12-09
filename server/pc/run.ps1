<#
  Keeps the targetupsc server running on this PC. Started hidden at sign-in by the Startup entry that
  setup.ps1 writes. Restarts the server if it stops, and keeps a small log in server\data\server.log.
#>
$Server = Split-Path -Parent $PSScriptRoot
Set-Location $Server
$logDir = Join-Path $Server 'data'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir 'server.log'
$mutex = New-Object System.Threading.Mutex($false, 'Local\targetupsc-server')
if (-not $mutex.WaitOne(0)) { exit 0 }  # already running
while ($true) {
  if ((Test-Path $log) -and (Get-Item $log).Length -gt 5MB) { Move-Item -Force $log "$log.old" }
  Add-Content $log "`r`n[$(Get-Date -Format s)] starting"
  & cmd.exe /c "node --env-file=.env dist\index.js >> `"$log`" 2>&1"
  Add-Content $log "[$(Get-Date -Format s)] stopped (exit $LASTEXITCODE); restarting in 10 s"
  Start-Sleep -Seconds 10
}
