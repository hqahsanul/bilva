# Repo-root CLI entrypoint.
# Usage (from repo root):
#   ./bilwa start all
#   .\bilwa start all
#   ./bilwa help

$ErrorActionPreference = "Stop"
& (Join-Path $PSScriptRoot "scripts\bilwa.ps1") @args
