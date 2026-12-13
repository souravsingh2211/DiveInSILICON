# Starts the FastAPI backend on http://localhost:8000
# Usage (from the backend folder):  .\run.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
    Write-Host 'Created backend\.env from .env.example. Fill in DATABASE_URL and JWT_SECRET, then run again.'
    exit 1
}
if (-not (Test-Path venv)) {
    python -m venv venv
}
.\venv\Scripts\python -m pip install -q -r requirements.txt
.\venv\Scripts\python -m uvicorn main:app --reload --port 8000
