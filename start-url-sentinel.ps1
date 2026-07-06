$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $ProjectRoot "backend"
$BuildDir = Join-Path $ProjectRoot "build\chrome-mv3-prod"
$EnvFile = Join-Path $BackendDir ".env.local"
$Requirements = Join-Path $BackendDir "requirements.txt"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"
$DemoUrl = "http://127.0.0.1:4173/tabs/home.html"

function Test-PortOpen {
    param([int] $Port)
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

if (-not (Test-Path $BuildDir)) {
    Write-Host "Missing build output. Run npm run build before using this package." -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $EnvFile)) {
    Copy-Item -LiteralPath (Join-Path $BackendDir ".env.local.example") -Destination $EnvFile
    Write-Host "Created backend\.env.local from example. Fill API keys for real model calls." -ForegroundColor Yellow
}

if (-not (Test-Path $PythonExe)) {
    Write-Host "Creating backend Python virtual environment..."
    python -m venv (Join-Path $BackendDir ".venv")
}

& $PythonExe -c "import fastapi, uvicorn, pydantic" *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Installing backend dependencies..."
    & $PythonExe -m pip install -r $Requirements
} else {
    Write-Host "Backend dependencies are already available."
}

if (-not (Test-PortOpen 8001)) {
    Write-Host "Starting FastAPI backend at http://127.0.0.1:8001 ..."
    $env:URL_SENTINEL_LOAD_ENV_FILE = "1"
    Start-Process -FilePath $PythonExe -ArgumentList @("-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8001") -WorkingDirectory $BackendDir -WindowStyle Minimized
} else {
    Write-Host "Backend port 8001 is already in use; reusing it."
}

if (-not (Test-PortOpen 4173)) {
    Write-Host "Starting product web entry at http://127.0.0.1:4173 ..."
    Start-Process -FilePath $PythonExe -ArgumentList @("-m", "http.server", "4173", "--bind", "127.0.0.1") -WorkingDirectory $BuildDir -WindowStyle Minimized
} else {
    Write-Host "Product web port 4173 is already in use; reusing it."
}

Start-Sleep -Seconds 2
Start-Process $DemoUrl

Write-Host ""
Write-Host "URL Sentinel runtime is starting." -ForegroundColor Green
Write-Host "Product web entry: $DemoUrl"
Write-Host "Backend health:   http://127.0.0.1:8001/health"
Write-Host "Browser extension: open chrome://extensions, enable Developer mode, Load unpacked, select:"
Write-Host "  $BuildDir"
Write-Host ""
Write-Host "Keep the backend and product web windows open while using URL Sentinel."
