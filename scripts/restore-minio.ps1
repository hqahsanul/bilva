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

$listing = docker exec $settings.Container sh -c "ls -R /tmp/bilva-minio-restore"
if ($LASTEXITCODE -ne 0) { throw "Could not read the backup inside MinIO." }
foreach ($file in $objects) {
    if ($listing -notlike "*$($file.Name)*") {
        throw "MinIO cannot see '$($file.Name)' inside the container. Restore stopped so the bucket was not changed."
    }
}

$summary = docker exec -e "BILVA_MINIO_BUCKET=$($settings.Bucket)" $settings.Container sh -c 'mc mirror --quiet --json --overwrite --remove --exclude "backup-manifest.json" /tmp/bilva-minio-restore "local/$BILVA_MINIO_BUCKET"'
if ($LASTEXITCODE -ne 0) { throw "MinIO restore failed." }
$last = @($summary | Where-Object { $_ })[-1]
if ($last -notmatch '"status":"success"') { throw "MinIO restore failed: $last" }

$remote = docker exec -e "BILVA_MINIO_BUCKET=$($settings.Bucket)" $settings.Container sh -c 'mc ls --recursive "local/$BILVA_MINIO_BUCKET"'
if ($LASTEXITCODE -ne 0) { throw "Could not list the bucket after restore." }
$remoteCount = @($remote | Where-Object { $_ }).Count
if ($remoteCount -lt $objects.Count) {
    throw "Restore finished but bucket '$($settings.Bucket)' has $remoteCount object(s); the backup has $($objects.Count)."
}

$copied = 0
if ($last -match '"transferred":(\d+)') { $copied = [int64]$Matches[1] }
if ($copied -eq 0) {
    Write-Host "Bucket '$($settings.Bucket)' already matches the backup ($($objects.Count) objects). Nothing new was copied." -ForegroundColor Green
} else {
    Write-Host "Restored $($objects.Count) object(s) into bucket '$($settings.Bucket)' ($copied bytes copied)." -ForegroundColor Green
}
