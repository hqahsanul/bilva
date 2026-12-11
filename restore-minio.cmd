@echo off
setlocal
cd /d "%~dp0"
echo Restoring the MinIO backup into the bilva bucket...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\restore-minio.ps1"
if errorlevel 1 (
  echo.
  echo Restore failed.
) else (
  echo.
  echo MinIO backup restored.
)
echo.
pause
exit /b %ERRORLEVEL%
