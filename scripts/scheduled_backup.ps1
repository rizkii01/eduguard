# Skrip backup terjadwal lokal (dapat dipasang di Windows Task Scheduler).
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$python = Join-Path (Get-Location) "backend\.venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    $python = "python"
}
& $python "scripts\backup_restore.py" backup
