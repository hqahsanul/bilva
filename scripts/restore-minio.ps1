# Put backups/minio/latest back into the MinIO bucket.
# One click: double-click restore-minio.cmd in the project root.
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "minio-lib.ps1")

$settings = Get-MinioSettings
$source = $settings.BackupDir
if (-not (Test-Path $source)) {
    throw "No backup found at $source. Run scripts/backup-minio.ps1 first."
}

$objects = @(Get-ChildItem -Recurse -File $source | Where-Object { $_.Name -ne "backup-manifest.json" })
if ($objects.Count -eq 0) {
    throw "Backup folder is empty: $source"
}

Ensure-MinioRunning $settings
Set-MinioAlias $settings

Write-Host "Restoring $($objects.Count) object(s) into bucket '$($settings.Bucket)'..." -ForegroundColor Cyan
docker exec $settings.Container sh -c "rm -rf /tmp/bilva-minio-restore && mkdir -p /tmp/bilva-minio-restore"
if ($LASTEXITCODE -ne 0) { throw "Could not prepare the restore folder in MinIO." }

docker cp "$source/." "$($settings.Container):/tmp/bilva-minio-restore"
if ($LASTEXITCODE -ne 0) { throw "Could not copy the backup into MinIO." }

docker exec $settings.Container sh -c "rm -f /tmp/bilva-minio-restore/backup-manifest.json"
docker exec -e "BILVA_MINIO_BUCKET=$($settings.Bucket)" $settings.Container sh -c 'mc mirror --overwrite --remove /tmp/bilva-minio-restore "local/$BILVA_MINIO_BUCKET"'
if ($LASTEXITCODE -ne 0) { throw "MinIO restore failed." }

Write-Host "Restore finished. Bucket '$($settings.Bucket)' matches backups/minio/latest." -ForegroundColor Green
