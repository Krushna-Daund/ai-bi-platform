Write-Host "Starting Backend on port 8001..." -ForegroundColor Cyan
Set-Location $PSScriptRoot\..
.\venv\Scripts\Activate.ps1
$env:PYTHONPATH = (Get-Location).Path
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8001 --reload
