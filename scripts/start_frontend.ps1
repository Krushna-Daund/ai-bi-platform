Write-Host "Starting Frontend on port 3000..." -ForegroundColor Cyan
Set-Location $PSScriptRoot\..\frontend
npm run dev
