@echo off
setlocal
REM Repo-root CLI entrypoint.
REM Usage: bilwa start all   OR   .\bilwa start all
call "%~dp0scripts\bilwa.cmd" %*
exit /b %ERRORLEVEL%
