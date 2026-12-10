$ErrorActionPreference = 'Stop'
$repo = $PSScriptRoot
$backend = Join-Path $repo 'backend'
$venv = Join-Path $HOME 'shenv'
$python = Join-Path $venv 'Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    & py -3.13 --version
    if ($LASTEXITCODE -eq 0) { & py -3.13 -m venv $venv }
    else {
        & py -3.12 --version
        if ($LASTEXITCODE -ne 0) { throw 'Install Python 3.13 or 3.12 with the Windows py launcher.' }
        & py -3.12 -m venv $venv
    }
    if ($LASTEXITCODE -ne 0) { throw 'Could not create the virtual environment.' }
}
& $python -m pip install -r (Join-Path $backend 'requirements-live.txt')
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. See the pip error above.' }
$dotEnv = Join-Path $backend '.env'
if (-not (Test-Path -LiteralPath $dotEnv) -or (Get-Item -LiteralPath $dotEnv).Length -eq 0) {
    $keyLine = & $python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32))"
    if ($LASTEXITCODE -ne 0) { throw 'Could not create a local secret.' }
    Set-Content -LiteralPath $dotEnv -Value $keyLine -Encoding ascii
}
if (-not $env:SAFEHER_DB_PATH) { $env:SAFEHER_DB_PATH = Join-Path $backend 'safeher-live-test.db' }
Push-Location -LiteralPath $backend
try {
    Write-Host 'Open http://127.0.0.1:8000/app/ after startup completes.'
    & $python -m uvicorn main:app --env-file $dotEnv --host 127.0.0.1 --port 8000
    if ($LASTEXITCODE -ne 0) { throw 'Backend exited with an error. See the server log above.' }
} finally { Pop-Location }
