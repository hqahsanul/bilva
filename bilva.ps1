# Repo-root CLI entrypoint.
# Usage (from repo root):
#   ./bilva start all
#   .\bilva start all
#   ./bilva help

$ErrorActionPreference = "Stop"
& (Join-Path $PSScriptRoot "scripts\bilva.ps1") @args
