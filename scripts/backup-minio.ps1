# Copy every object in the MinIO bucket to backups/minio/latest.
# Restore with a double-click of restore-minio.cmd (project root).
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "minio-lib.ps1")

$settings = Get-MinioSettings
Ensure-MinioRunning $settings
Set-MinioAlias $settings

$stamp = Get-Date -Format "yyyy-MM-dd-HHmmss"
$snapshot = Join-Path $settings.Root "backups\minio\$stamp"
New-Item -ItemType Directory -Force -Path $snapshot | Out-Null

Write-Host "Backing up bucket '$($settings.Bucket)'..." -ForegroundColor Cyan
docker exec $settings.Container sh -c "rm -rf /tmp/bilva-minio-backup && mkdir -p /tmp/bilva-minio-backup"
if ($LASTEXITCODE -ne 0) { throw "Could not prepare the backup folder in MinIO." }

docker exec -e "BILVA_MINIO_BUCKET=$($settings.Bucket)" $settings.Container sh -c 'mc mirror --overwrite "local/$BILVA_MINIO_BUCKET" /tmp/bilva-minio-backup'
if ($LASTEXITCODE -ne 0) { throw "MinIO mirror failed." }

docker cp "$($settings.Container):/tmp/bilva-minio-backup/." $snapshot
if ($LASTEXITCODE -ne 0) { throw "Could not copy the backup out of the container." }

$latest = $settings.BackupDir
if (Test-Path $latest) { Remove-Item -Recurse -Force $latest }
New-Item -ItemType Directory -Force -Path (Split-Path $latest) | Out-Null
Copy-Item -Recurse -Force $snapshot $latest

$files = Get-ChildItem -Recurse -File $latest
$manifest = @{
    createdAt = (Get-Date).ToString("o")
    bucket    = $settings.Bucket
    objects   = @($files | ForEach-Object { $_.FullName.Substring($latest.Length + 1) })
    bytes     = ($files | Measure-Object -Property Length -Sum).Sum
}
$manifest | ConvertTo-Json | Set-Content -Path (Join-Path $latest "backup-manifest.json") -Encoding utf8

Write-Host "Saved $($files.Count) object(s) to:" -ForegroundColor Green
Write-Host "  $latest"
Write-Host "  $snapshot"
Write-Host "Restore anytime by double-clicking restore-minio.cmd"
