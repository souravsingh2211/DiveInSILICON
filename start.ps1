# Starts the whole site for local work: backend (port 8000) and frontend (port 5173),
# each in its own PowerShell window. Close a window to stop that server.
# Usage (from the project folder):  .\start.ps1
$root = $PSScriptRoot

$backendUp = Test-NetConnection -ComputerName localhost -Port 8000 -InformationLevel Quiet -WarningAction SilentlyContinue
if ($backendUp) {
    Write-Host 'Backend is already running on port 8000.'
} else {
    Start-Process powershell -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $root 'backend\run.ps1')
    Write-Host 'Starting the backend in a new window...'
}

$frontendUp = Test-NetConnection -ComputerName localhost -Port 5173 -InformationLevel Quiet -WarningAction SilentlyContinue
if ($frontendUp) {
    Write-Host 'Frontend is already running on port 5173.'
} else {
    Start-Process powershell -WorkingDirectory (Join-Path $root 'frontend') -ArgumentList '-NoExit', '-Command', 'npm run dev'
    Write-Host 'Starting the frontend in a new window...'
}

Write-Host ''
Write-Host 'Open http://localhost:5173 (use localhost, not 127.0.0.1, so Google sign-in works).'
