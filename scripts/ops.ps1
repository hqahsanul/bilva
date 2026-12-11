# Compatibility wrapper — prefer: bilva start all
# Forwards to scripts\bilva.ps1 (maps start-all → start all).

param(
    [Parameter(Position = 0)]
    [string]$Command = "help",

    [Parameter(Position = 1, ValueFromRemainingArguments = $true)]
    [string[]]$Rest = @()
)

$ErrorActionPreference = "Stop"
$Bilva = Join-Path $PSScriptRoot "bilva.ps1"

$Action = $Command.ToLowerInvariant()
$Targets = @($Rest)

if ($Action -match '^(start|restart|stop|build)-all$') {
    & $Bilva $Matches[1] all @Targets
    exit $LASTEXITCODE
}

if ($Action -match '^(start|restart|stop|build|logs)-(.+)$') {
    & $Bilva $Matches[1] $Matches[2] @Targets
    exit $LASTEXITCODE
}

& $Bilva $Command @Targets
exit $LASTEXITCODE
