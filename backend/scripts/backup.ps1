# RetailMind AI daily backup: database (mongodump) + product photos.
# Saves to %USERPROFILE%\RetailMind-Backups and keeps the last 14 days.
$ErrorActionPreference = "Stop"
$backend = Split-Path -Parent $PSScriptRoot
$root = Join-Path $env:USERPROFILE "RetailMind-Backups"
$logFile = Join-Path $root "backup.log"
New-Item -ItemType Directory -Force -Path $root | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"

try {
  $line = Get-Content (Join-Path $backend ".env") | Where-Object { $_ -match "^MONGO_URI=" } | Select-Object -First 1
  if (-not $line) { throw "MONGO_URI not found in backend\.env" }
  $uri = $line -replace "^MONGO_URI=", ""

  if (-not (Get-Command mongodump -ErrorAction SilentlyContinue)) {
    throw "mongodump not installed. Install 'MongoDB Database Tools' from mongodb.com/try/download/database-tools"
  }

  $dest = Join-Path $root $stamp
  New-Item -ItemType Directory -Force -Path $dest | Out-Null

  & mongodump --uri="$uri" --out="$(Join-Path $dest 'db')"
  if ($LASTEXITCODE -ne 0) { throw "mongodump failed with exit code $LASTEXITCODE" }

  $uploads = Join-Path $backend "uploads"
  if (Test-Path $uploads) { Copy-Item -Recurse -Force $uploads (Join-Path $dest "uploads") }

  Get-ChildItem $root -Directory | Where-Object { $_.CreationTime -lt (Get-Date).AddDays(-14) } | Remove-Item -Recurse -Force

  Add-Content $logFile "$stamp OK -> $dest"
  "Backup saved: $dest"
} catch {
  Add-Content $logFile "$stamp FAILED: $($_.Exception.Message)"
  Write-Error $_.Exception.Message
  exit 1
}
