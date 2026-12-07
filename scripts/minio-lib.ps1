# Shared MinIO backup/restore helpers. Dot-source from backup-minio.ps1 and restore-minio.ps1.
$ErrorActionPreference = "Stop"

function Get-BilvaRoot {
    return (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}

function Read-DotEnvValue {
    param(
        [string]$Path,
        [string]$Key
    )
    if (-not (Test-Path $Path)) { return $null }
    foreach ($line in Get-Content -Path $Path) {
        $trim = $line.Trim()
        if ($trim.Length -eq 0 -or $trim.StartsWith("#")) { continue }
        $eq = $trim.IndexOf("=")
        if ($eq -lt 1) { continue }
        $name = $trim.Substring(0, $eq).Trim()
        if ($name -ne $Key) { continue }
        $value = $trim.Substring($eq + 1).Trim()
        if ($value.Length -ge 2) {
            $q = $value.Substring(0, 1)
            if (($q -eq '"' -or $q -eq "'") -and $value.EndsWith($q)) {
                $value = $value.Substring(1, $value.Length - 2)
            }
        }
        return $value
    }
    return $null
}

function Get-MinioSettings {
    $root = Get-BilvaRoot
    $envFile = Join-Path $root ".env"
    $user = Read-DotEnvValue $envFile "MINIO_ROOT_USER"
    if (-not $user) { $user = Read-DotEnvValue $envFile "S3_ACCESS_KEY_ID" }
    if (-not $user) { $user = "bilwa" }
    $pass = Read-DotEnvValue $envFile "MINIO_ROOT_PASSWORD"
    if (-not $pass) { $pass = Read-DotEnvValue $envFile "S3_SECRET_ACCESS_KEY" }
    if (-not $pass) { $pass = "bilwa_minio_change_me" }
    $bucket = Read-DotEnvValue $envFile "S3_BUCKET"
    if (-not $bucket) { $bucket = "bilwa" }
    return @{
        Root      = $root
        Container = "bilwa-minio"
        User      = $user
        Password  = $pass
        Bucket    = $bucket
        BackupDir = Join-Path $root "backups\minio\latest"
    }
}

function Ensure-MinioRunning {
    param($Settings)
    $running = docker inspect -f "{{.State.Running}}" $Settings.Container 2>$null
    if ($running -eq "true") { return }
    Write-Host "Starting MinIO..." -ForegroundColor Cyan
    Push-Location $Settings.Root
    try {
        $env:COMPOSE_MENU = "0"
        & docker compose up --detach minio
        if ($LASTEXITCODE -ne 0) { throw "Could not start MinIO." }
    } finally {
        Pop-Location
    }
    $deadline = (Get-Date).AddMinutes(2)
    do {
        $healthy = docker inspect -f "{{.State.Health.Status}}" $Settings.Container 2>$null
        if ($healthy -eq "healthy") { return }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $deadline)
    throw "MinIO did not become healthy in time."
}

function Set-MinioAlias {
    param($Settings)
    $env:BILVA_MINIO_USER = $Settings.User
    $env:BILVA_MINIO_PASS = $Settings.Password
    docker exec -e BILVA_MINIO_USER -e BILVA_MINIO_PASS $Settings.Container sh -c 'mc alias set local http://127.0.0.1:9000 "$BILVA_MINIO_USER" "$BILVA_MINIO_PASS" >/dev/null'
    if ($LASTEXITCODE -ne 0) { throw "Could not sign in to MinIO inside the container." }
}
