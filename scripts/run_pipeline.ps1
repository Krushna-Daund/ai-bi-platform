Write-Host "Running Full Data Pipeline..." -ForegroundColor Cyan
Set-Location $PSScriptRoot\..
.\venv\Scripts\Activate.ps1
$env:PYTHONPATH = (Get-Location).Path
Write-Host "[1/4] Scraping products..." -ForegroundColor Yellow
python pipeline/scraper.py
Write-Host "[2/4] ETL Silver layer..." -ForegroundColor Yellow
python pipeline/etl_products.py
Write-Host "[3/4] Gold metrics..." -ForegroundColor Yellow
python pipeline/gold_metrics.py
Write-Host "[4/4] Building AI vector store..." -ForegroundColor Yellow
python ai/engine.py
Write-Host "Pipeline complete!" -ForegroundColor Green
