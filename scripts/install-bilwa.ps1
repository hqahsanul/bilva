# Add Bilva CLI to PATH + PowerShell profile so `bilwa start all` works.
# Preferred local usage (no install needed):
#   ./bilwa start all
# Usage: .\scripts\install-bilwa.ps1

$ErrorActionPreference = "Stop"
$ScriptsDir = $PSScriptRoot
$RepoRoot = Split-Path $ScriptsDir -Parent
$BilwaPs1 = Join-Path $ScriptsDir "bilwa.ps1"
$BilwaCmd = Join-Path $ScriptsDir "bilwa.cmd"
$RootBilwaPs1 = Join-Path $RepoRoot "bilwa.ps1"

if (-not (Test-Path $BilwaCmd)) {
    Write-Error "bilwa.cmd not found at $BilwaCmd"
}
if (-not (Test-Path $BilwaPs1)) {
    Write-Error "bilwa.ps1 not found at $BilwaPs1"
}

# ── 1) User PATH (scripts + repo root for .\bilwa / bilwa) ──
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
$parts = @()
if ($userPath) {
    $parts = $userPath -split ';' | Where-Object { $_ -and $_.Trim() -ne "" }
}

function Add-ToUserPath([string]$Dir) {
    $normalized = $Dir.TrimEnd('\')
    $exists = $script:parts | Where-Object {
        $_.TrimEnd('\').ToLowerInvariant() -eq $normalized.ToLowerInvariant()
    }
    if ($exists) {
        Write-Host "Already on user PATH: $Dir" -ForegroundColor Yellow
        return
    }
    $script:parts = @($script:parts) + $Dir
    [Environment]::SetEnvironmentVariable("Path", ($script:parts -join ';'), "User")
    Write-Host "Added to user PATH: $Dir" -ForegroundColor Green
}

Add-ToUserPath $ScriptsDir
Add-ToUserPath $RepoRoot

# Refresh THIS session from Machine + User
$env:Path = @(
    [Environment]::GetEnvironmentVariable("Path", "Machine")
    [Environment]::GetEnvironmentVariable("Path", "User")
) -join ';'

# ── 2) PowerShell profile function (literal path; keep @args for callers) ──
$markerBegin = "# >>> bilwa-cli >>>"
$markerEnd = "# <<< bilwa-cli <<<"
# Use single-quoted here-string so `$args` is not expanded at install time.
$profileBlock = @'
# >>> bilwa-cli >>>
function bilwa {
    & "___BILWA_PS1___" @args
}
# <<< bilwa-cli <<<
'@
$profileBlock = $profileBlock.Replace("___BILWA_PS1___", $BilwaPs1.Replace("'", "''"))

$profilePath = $PROFILE.CurrentUserAllHosts
if (-not $profilePath) {
    $profilePath = $PROFILE
}
$profileDir = Split-Path $profilePath -Parent
if (-not (Test-Path $profileDir)) {
    New-Item -ItemType Directory -Path $profileDir -Force | Out-Null
}
if (-not (Test-Path $profilePath)) {
    New-Item -ItemType File -Path $profilePath -Force | Out-Null
}

$existing = Get-Content -Raw -Path $profilePath -ErrorAction SilentlyContinue
if ($null -eq $existing) { $existing = "" }

if ($existing -match [regex]::Escape($markerBegin)) {
    $updated = [regex]::Replace(
        $existing,
        [regex]::Escape($markerBegin) + '[\s\S]*?' + [regex]::Escape($markerEnd),
        $profileBlock.TrimEnd()
    )
    Set-Content -Path $profilePath -Value $updated -Encoding UTF8
    Write-Host "Updated PowerShell profile function: $profilePath" -ForegroundColor Green
} else {
    Add-Content -Path $profilePath -Value "`r`n$profileBlock" -Encoding UTF8
    Write-Host "Added PowerShell profile function: $profilePath" -ForegroundColor Green
}

# Load into THIS session with a literal path (script scope ends after install)
$bilwaPathForSession = $BilwaPs1
Remove-Item -Path Function:\bilwa -ErrorAction SilentlyContinue
Set-Item -Path Function:\global:bilwa -Value ([scriptblock]::Create("& '$($bilwaPathForSession.Replace('''', ''''''))' @args"))

Write-Host ""
Write-Host "Ready. From the repo root prefer:" -ForegroundColor Cyan
Write-Host "  ./bilwa help"
Write-Host "  ./bilwa start all"
Write-Host ""
Write-Host "Or from anywhere (after PATH/profile):" -ForegroundColor Cyan
Write-Host "  bilwa help"
Write-Host "  bilwa start all"
Write-Host ""
if (Test-Path $RootBilwaPs1) {
    Write-Host "Root entrypoint: $RootBilwaPs1" -ForegroundColor DarkGray
}
Write-Host ""
