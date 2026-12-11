@echo off
setlocal
REM Bilva CLI shim for Windows CMD / PowerShell PATH
REM Usage: bilva start all

set "SCRIPT_DIR=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%bilva.ps1" %*
exit /b %ERRORLEVEL%
