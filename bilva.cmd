@echo off
setlocal
REM Repo-root CLI entrypoint.
REM Usage: bilva start all   OR   .\bilva start all
call "%~dp0scripts\bilva.cmd" %*
exit /b %ERRORLEVEL%
