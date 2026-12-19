# Bilva CLI - Docker Compose ops
#
#   bilva start all
#   bilva restart all
#   bilva stop all
#   bilva build all
#   bilva status
#   bilva logs
#   bilva logs backend
#   bilva start backend crm
#   bilva restart mongo

param(
    [Parameter(Position = 0)]
    [string]$Verb = "help",

    [Parameter(Position = 1, ValueFromRemainingArguments = $true)]
    [string[]]$Rest = @()
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

$ValidServices = @(
    "mongo", "redis", "rabbitmq", "kafka", "kafka-ui",
    "bilva-backend", "bilva-app-backend", "bilva-crm", "bilva-app"
)

$AliasMap = @{
    "api"           = "bilva-backend"
    "backend"       = "bilva-backend"
    "landing-api"   = "bilva-app-backend"
    "landingapi"    = "bilva-app-backend"
    "landing-backend" = "bilva-app-backend"
    "app-backend"   = "bilva-app-backend"
    "db"            = "mongo"
    "mongodb"       = "mongo"
    "mq"            = "rabbitmq"
    "rabbit"        = "rabbitmq"
    "ui"            = "kafka-ui"
    "kafkaui"       = "kafka-ui"
    "web"           = "bilva-app"
    "site"          = "bilva-app"
    "landing"       = "bilva-app"
    "frontend"      = "bilva-crm"
    "crm"           = "bilva-crm"
}

function Show-Help {
    Write-Host @"

Bilva CLI

  bilva start all              Build images (if needed) and start every service
  bilva start <service...>     Build and start specific services
  bilva restart all            Restart running containers only (no rebuild)
  bilva restart <service...>   Restart specific services only (no rebuild)
  bilva stop all               Stop and remove containers (keeps volumes)
  bilva stop <service...>      Stop specific services
  bilva build all|...          Same as start (build + start)
  bilva status                 Show container status
  bilva logs [options] [...]   Follow logs

  start  = docker compose up --detach --build   (rebuild + create/start; exits when done)
  restart = docker compose restart        (bounce only; no image rebuild)

  Services:
    mongo  redis  rabbitmq  kafka  kafka-ui  bilva-backend  bilva-app-backend  bilva-crm  bilva-app

  Aliases:
    api|backend→bilva-backend  landing-api|landing-backend→bilva-app-backend
    web|site|landing→bilva-app  frontend|crm→bilva-crm

  Logs:
    bilva logs -n 50 backend crm
    bilva logs --no-follow landing

  Seed:
    bilva seed admin           Create missing CRM admins from root .env
    bilva seed catalog         Add missing local demo catalog products
    bilva unseed admin         Remove the admins listed in root .env

  MinIO photos:
    bilva backup minio         Save the bucket to backups/minio/latest
    bilva restore minio        Put backups/minio/latest back into the bucket

  Examples:
    bilva start all
    bilva start bilva-app-backend bilva-crm
    bilva restart bilva-app-backend
    bilva logs crm
    bilva seed admin

"@ -ForegroundColor Gray
}

function Require-Docker {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        Write-Error "Docker is not installed or not on PATH."
    }
    if (-not (Test-Path (Join-Path $Root "docker-compose.yml"))) {
        Write-Error "docker-compose.yml not found in $Root"
    }
}

if (-not (Test-Path (Join-Path $Root ".env"))) {
    Write-Warning ".env missing - copy .env.example to .env before starting apps that need secrets."
}

function Invoke-Compose {
    param(
        [Parameter(Mandatory = $true)]
        [string[]]$ComposeArgs
    )
    # Always pass args as an array. Bare `Invoke-Compose up -d` lets PowerShell
    # eat `-d`, so compose stays attached and shows the Docker Desktop menu.
    $env:COMPOSE_MENU = "0"
    & docker compose @ComposeArgs
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

function Resolve-ServiceName {
    param([string]$Name)
    $key = $Name.ToLowerInvariant()
    if ($AliasMap.ContainsKey($key)) { return $AliasMap[$key] }
    return $key
}

function Assert-Services {
    param([string[]]$Names)
    $filtered = @($Names | Where-Object { $_ -and $_.Trim() -ne "" })
    if ($filtered.Count -eq 0) {
        Write-Error "Specify at least one service, or use 'all'. Valid: $($ValidServices -join ', ')"
    }
    $resolved = @()
    foreach ($n in $filtered) {
        $s = Resolve-ServiceName $n
        if ($ValidServices -notcontains $s) {
            Write-Error "Unknown service '$n'. Valid: $($ValidServices -join ', ')"
        }
        $resolved += $s
    }
    return $resolved
}

function Parse-LogsArgs {
    param([string[]]$LogArgs)
    $tail = "100"
    $follow = $true
    $services = [System.Collections.Generic.List[string]]::new()
    for ($i = 0; $i -lt $LogArgs.Count; $i++) {
        $a = $LogArgs[$i]
        switch -Regex ($a) {
            '^(-n|--tail)$' {
                $i++
                if ($i -ge $LogArgs.Count) { Write-Error "Missing value for $a" }
                $tail = $LogArgs[$i]
            }
            '^--tail=(.+)$' { $tail = $Matches[1] }
            '^-n(\d+)$' { $tail = $Matches[1] }
            '^(-f|--follow)$' { $follow = $true }
            '^--no-follow$' { $follow = $false }
            '^(all)$' { }
            default { $services.Add($a) }
        }
    }
    return @{ Tail = $tail; Follow = $follow; Services = $services.ToArray() }
}

function Show-Urls {
    $landing = if ($env:LANDING_PORT) { $env:LANDING_PORT } else { "8000" }
    $crm = if ($env:CRM_PORT) { $env:CRM_PORT } else { "8001" }
    $api = if ($env:API_PORT) { $env:API_PORT } else { "8400" }
    $landingApi = if ($env:LANDING_API_PORT) { $env:LANDING_API_PORT } else { "8410" }
    $kafkaUi = if ($env:KAFKA_UI_PORT) { $env:KAFKA_UI_PORT } else { "8088" }
    $rabbitMgmt = if ($env:RABBITMQ_MGMT_PORT) { $env:RABBITMQ_MGMT_PORT } else { "8568" }
    Write-Host ""
    Write-Host "  Bilva app        http://localhost:$landing" -ForegroundColor Green
    Write-Host "  CRM              http://localhost:$crm" -ForegroundColor Green
    Write-Host "  CRM API          http://localhost:$api" -ForegroundColor Green
    Write-Host "  App API          http://localhost:$landingApi" -ForegroundColor Green
    Write-Host "  Kafka UI         http://localhost:$kafkaUi" -ForegroundColor DarkCyan
    Write-Host "  RabbitMQ         http://localhost:$rabbitMgmt" -ForegroundColor DarkCyan
    Write-Host ""
}

# Normalize legacy forms: start-all → start all, start-backend → start backend
$Action = $Verb.ToLowerInvariant()
$Targets = @($Rest | Where-Object { $_ -ne $null })

if ($Action -match '^(start|restart|stop|build|logs)-(.+)$') {
    $Action = $Matches[1]
    $Targets = @($Matches[2]) + $Targets
}

$ScopeAll = $false
if ($Targets.Count -gt 0 -and $Targets[0].ToLowerInvariant() -eq "all") {
    $ScopeAll = $true
    $Targets = @($Targets | Select-Object -Skip 1)
}

switch ($Action) {
    { $_ -in @("help", "-h", "--help") } {
        Show-Help
    }
    "backup" {
        $what = if ($Targets.Count -gt 0) { $Targets[0].ToLowerInvariant() } else { "" }
        if ($what -ne "minio") {
            Write-Error "Unknown backup target '$what'. Use: bilva backup minio"
        }
        & (Join-Path $PSScriptRoot "backup-minio.ps1")
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    "restore" {
        $what = if ($Targets.Count -gt 0) { $Targets[0].ToLowerInvariant() } else { "" }
        if ($what -ne "minio") {
            Write-Error "Unknown restore target '$what'. Use: bilva restore minio"
        }
        & (Join-Path $PSScriptRoot "restore-minio.ps1")
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    { $_ -in @("seed", "unseed") } {
        $what = if ($Targets.Count -gt 0) { $Targets[0].ToLowerInvariant() } else { "admin" }
        if ($Action -eq "seed" -and $what -eq "catalog") {
            $running = (Get-Command docker -ErrorAction SilentlyContinue) -and ((& docker inspect -f "{{.State.Running}}" bilva-backend 2>$null) -eq "true")
            if ($running) {
                & docker exec bilva-backend node dist/seed-catalog.js
                if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                break
            }
            if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
                Write-Error "Start the API first (bilva start backend), or install Node.js."
            }
            & npm --prefix (Join-Path $Root "bilva-backend") run build
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            & npm --prefix (Join-Path $Root "bilva-backend") run seed:catalog
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
            break
        }
        if ($what -ne "admin") {
            Write-Error "Unknown $Action target '$what'. Use: bilva $Action admin"
        }
        $seedScript = Join-Path $PSScriptRoot "seed-admin.mjs"
        if (-not (Test-Path $seedScript)) {
            Write-Error "Missing $seedScript"
        }
        if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
            Write-Error "Node.js is required to seed admin (node not on PATH)."
        }
        $env:SEED_MODE = $(if ($Action -eq "unseed") { "remove" } else { "seed" })
        if ($Action -eq "unseed") {
            Write-Host "Removing CRM admin from root .env..." -ForegroundColor Cyan
        } else {
            Write-Host "Seeding CRM admin from root .env..." -ForegroundColor Cyan
        }
        & node $seedScript
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    "start" {
        Require-Docker
        if ($ScopeAll -or $Targets.Count -eq 0) {
            Write-Host "Building and starting all Bilva services..." -ForegroundColor Cyan
            Invoke-Compose -ComposeArgs @("up", "--detach", "--build")
            Show-Urls
        } else {
            $svcs = Assert-Services $Targets
            Write-Host "Building and starting: $($svcs -join ', ')" -ForegroundColor Cyan
            Invoke-Compose -ComposeArgs (@("up", "--detach", "--build") + $svcs)
        }
    }
    "restart" {
        Require-Docker
        if ($ScopeAll -or $Targets.Count -eq 0) {
            Write-Host "Restarting all services (no rebuild)..." -ForegroundColor Cyan
            Invoke-Compose -ComposeArgs @("restart")
        } else {
            $svcs = Assert-Services $Targets
            Write-Host "Restarting (no rebuild): $($svcs -join ', ')" -ForegroundColor Cyan
            Invoke-Compose -ComposeArgs (@("restart") + $svcs)
        }
    }
    "stop" {
        Require-Docker
        if ($ScopeAll -or $Targets.Count -eq 0) {
            Write-Host "Stopping stack (volumes kept)..." -ForegroundColor Yellow
            Invoke-Compose -ComposeArgs @("down")
        } else {
            $svcs = Assert-Services $Targets
            Write-Host "Stopping: $($svcs -join ', ')" -ForegroundColor Yellow
            Invoke-Compose -ComposeArgs (@("stop") + $svcs)
        }
    }
    "build" {
        Require-Docker
        if ($ScopeAll -or $Targets.Count -eq 0) {
            Write-Host "Building and starting all Bilva services..." -ForegroundColor Cyan
            Invoke-Compose -ComposeArgs @("up", "--detach", "--build")
            Show-Urls
        } else {
            $svcs = Assert-Services $Targets
            Write-Host "Building and starting: $($svcs -join ', ')" -ForegroundColor Cyan
            Invoke-Compose -ComposeArgs (@("up", "--detach", "--build") + $svcs)
        }
    }
    { $_ -in @("down") } {
        Require-Docker
        Write-Host "Stopping stack (volumes kept)..." -ForegroundColor Yellow
        Invoke-Compose -ComposeArgs @("down")
    }
    { $_ -in @("up") } {
        Require-Docker
        Write-Host "Building and starting all Bilva services..." -ForegroundColor Cyan
        Invoke-Compose -ComposeArgs @("up", "--detach", "--build")
        Show-Urls
    }
    "status" {
        Require-Docker
        Invoke-Compose -ComposeArgs @("ps")
    }
    "logs" {
        Require-Docker
        $parsed = Parse-LogsArgs $Targets
        $logCmd = @("logs", "--tail", $parsed.Tail)
        if ($parsed.Follow) { $logCmd += "--follow" }
        if ($parsed.Services.Count -gt 0) {
            $svcs = Assert-Services $parsed.Services
            $logCmd += $svcs
            $svcList = $svcs -join ", "
            Write-Host "Logs ($svcList, tail=$($parsed.Tail)) - Ctrl+C to exit" -ForegroundColor DarkGray
        } else {
            Write-Host "Logs (all, tail=$($parsed.Tail)) - Ctrl+C to exit" -ForegroundColor DarkGray
        }
        Invoke-Compose -ComposeArgs $logCmd
    }
    default {
        Write-Host "Unknown command: $Verb" -ForegroundColor Red
        Show-Help
        exit 1
    }
}
