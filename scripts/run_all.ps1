Write-Host "========================================" -ForegroundColor Cyan
Write-Host "   AI BI Platform - Full Startup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Set-Location $PSScriptRoot\..
.\venv\Scripts\Activate.ps1
$env:PYTHONPATH = (Get-Location).Path

Write-Host ""
Write-Host "--- Health Checks ---" -ForegroundColor Yellow

python -c "from backend.database.mongo import get_collection; db=get_collection().database; print('MongoDB   : OK -', db.name)"
python -c "import os; from dotenv import load_dotenv; load_dotenv(); k=os.getenv('GROQ_API_KEY',''); print('Groq key  :', 'SET' if k else 'MISSING - add to .env')"
python -c "import os; from dotenv import load_dotenv; load_dotenv(); k=os.getenv('PLATFORM_API_KEY',''); print('API key   :', 'SET' if k else 'MISSING - add to .env')"
python -c "import chromadb; c=chromadb.PersistentClient('./ai/chroma_db'); col=c.get_or_create_collection('laptop_insights'); print('VectorDB  :', col.count(), 'docs')"

Write-Host ""
Write-Host "--- Starting Servers ---" -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit -File `"$PSScriptRoot\start_backend.ps1`""
Start-Sleep -Seconds 4
Start-Process powershell -ArgumentList "-NoExit -File `"$PSScriptRoot\start_frontend.ps1`""

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Platform is starting up..." -ForegroundColor Green
Write-Host "  Backend  -> http://127.0.0.1:8001" -ForegroundColor Green
Write-Host "  Frontend -> http://localhost:3000" -ForegroundColor Green
Write-Host "  API Docs -> http://127.0.0.1:8001/docs" -ForegroundColor Green
Write-Host "  Health   -> http://127.0.0.1:8001/health" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
