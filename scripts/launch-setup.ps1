# Prepares .env before start.bat runs docker compose (Windows).
# Handles: creating .env on first run, checking the TMDB key against TMDB and
# asking again when it's missing or wrong, and moving the app to free ports
# when 3000 / 8000 / 5432 are taken by something else.
# Does NOT start docker or the containers; start.bat does that.
# scripts/launch-setup.sh is the macOS / Linux twin; keep the two in step.
# NOTE: written for Windows PowerShell 5.1 (what every Windows 10/11 has), so no
# PowerShell 7-only syntax such as ?? or -SkipHttpErrorCheck.

Set-Location (Split-Path -Parent $PSScriptRoot)

$TmdbKeyUrl = 'https://www.themoviedb.org/settings/api'
$TmdbCheckUrl = 'https://api.themoviedb.org/3/configuration'
$KeyPlaceholder = 'your_tmdb_api_key_here'
# How far past the default port to look for a free one
$PortSearchRange = 50
$EnvPath = Join-Path (Get-Location) '.env'
# UTF-8 without a BOM: a BOM would glue itself onto the first variable's name
$Utf8NoBom = New-Object System.Text.UTF8Encoding $false

# --- .env helpers ----------------------------------------------------------

function Get-EnvValue([string]$Name) {
    # Value of NAME from .env, or '' when absent
    foreach ($line in [IO.File]::ReadAllLines($EnvPath)) {
        if ($line.StartsWith("$Name=")) { return $line.Substring($Name.Length + 1).Trim() }
    }
    return ''
}

function Set-EnvValue([string]$Name, [string]$Value) {
    # Sets NAME=VALUE in .env, replacing the line if it exists, appending if not
    $lines = New-Object System.Collections.Generic.List[string]
    $done = $false
    foreach ($line in [IO.File]::ReadAllLines($EnvPath)) {
        if ($line.StartsWith("$Name=")) {
            if (-not $done) { $lines.Add("$Name=$Value") }
            $done = $true
        } else {
            $lines.Add($line)
        }
    }
    if (-not $done) { $lines.Add("$Name=$Value") }
    [IO.File]::WriteAllLines($EnvPath, $lines, $Utf8NoBom)
}

# --- TMDB key --------------------------------------------------------------

function Test-TmdbKey([string]$Key) {
    <# Asks TMDB whether the key works. Returns valid, invalid or unreachable. #>
    # Windows PowerShell 5.1 can default to TLS 1.0, which TMDB refuses
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $url = $TmdbCheckUrl + '?api_key=' + [Uri]::EscapeDataString($Key)
    try {
        $null = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10
        return 'valid'
    } catch {
        $response = $_.Exception.Response
        if ($response -and ([int]$response.StatusCode -eq 401 -or [int]$response.StatusCode -eq 404)) {
            return 'invalid'
        }
        return 'unreachable'
    }
}

function Confirm-TmdbKey {
    <# Makes sure .env holds a working TMDB key, asking until it does or the user
       skips with enter. Never blocks the launch: a bad key only breaks search
       and posters, so the app still starts. #>
    $key = Get-EnvValue 'TMDB_API_KEY'
    while ($true) {
        if ($key -eq '' -or $key -eq $KeyPlaceholder) { $status = 'missing' } else { $status = Test-TmdbKey $key }
        if ($status -eq 'valid') { return }
        if ($status -eq 'unreachable') {
            Write-Host "couldn't reach tmdb to check your api key, starting anyway."
            return
        }
        if ($status -eq 'missing') {
            Write-Host 'tvtime needs a free tmdb api key for search and posters.'
        } else {
            Write-Host "tmdb says that api key doesn't work."
            # The long "API Read Access Token" starts with eyJ; the app needs the short "API Key"
            if ($key.StartsWith('eyJ')) {
                Write-Host 'that looks like the long "api read access token". use the short "api key" from the same page.'
            }
        }
        $key = (Read-Host "paste your tmdb api key ($TmdbKeyUrl), or press enter to skip") -replace '\s', ''
        if ($key -eq '') {
            Write-Host "skipped: search and posters won't work until you add a key. run the launcher again any time to add one."
            return
        }
        Set-EnvValue 'TMDB_API_KEY' $key
    }
}

# --- ports -----------------------------------------------------------------

function Test-PortInUse([int]$Port) {
    # True when something on this machine already listens on 127.0.0.1:PORT
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        return $client.ConnectAsync('127.0.0.1', $Port).Wait(500)
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Test-OursOnPort([string]$Service, [int]$ContainerPort, [int]$HostPort) {
    # True when tvtime's own container is the one publishing HOST_PORT, i.e. the
    # app is already running there and the port isn't really "taken"
    $published = (& docker compose port $Service $ContainerPort 2>$null | Out-String).Trim()
    return $published.EndsWith(":$HostPort")
}

function Select-Port([string]$Var, [int]$Default, [string]$Service, [string]$What) {
    <# Returns the host port SERVICE should use: the one saved in .env (or the
       default) if it's free or already ours, otherwise the next free one above it. #>
    $saved = Get-EnvValue $Var
    if ($saved -eq '') { $current = $Default } else { $current = [int]$saved }
    if ((Test-OursOnPort $Service $Default $current) -or -not (Test-PortInUse $current)) { return $current }
    for ($p = $current + 1; $p -le $current + $PortSearchRange; $p++) {
        if (-not (Test-PortInUse $p)) {
            Write-Host "port $current is already in use by another program, so the $What will use port $p."
            return $p
        }
    }
    Write-Host "ports $current-$($current + $PortSearchRange) are all in use, trying $current anyway."
    return $current
}

function Test-PortMoved([string]$Var, [int]$Port, [int]$Default) {
    # True when PORT differs from what .env records for VAR (DEFAULT when unset)
    $saved = Get-EnvValue $Var
    if ($saved -eq '') { $saved = $Default }
    return $Port -ne [int]$saved
}

function Confirm-Ports {
    <# Moves web / api / db to free ports when needed and keeps the urls that
       point at them (FRONTEND_URL for cors, NEXT_PUBLIC_API_URL for the browser,
       DATABASE_URL for dev mode) in step. Writes nothing when nothing moved. #>
    $web = Select-Port 'TVTIME_WEB_PORT' 3000 'web' 'app'
    $api = Select-Port 'TVTIME_API_PORT' 8000 'api' 'api'
    $db = Select-Port 'TVTIME_DB_PORT' 5432 'db' 'database'

    if (Test-PortMoved 'TVTIME_WEB_PORT' $web 3000) {
        Set-EnvValue 'TVTIME_WEB_PORT' $web
        Set-EnvValue 'FRONTEND_URL' "http://localhost:$web"
    }
    if (Test-PortMoved 'TVTIME_API_PORT' $api 8000) {
        Set-EnvValue 'TVTIME_API_PORT' $api
        Set-EnvValue 'NEXT_PUBLIC_API_URL' "http://localhost:$api/api"
    }
    if (Test-PortMoved 'TVTIME_DB_PORT' $db 5432) {
        Set-EnvValue 'TVTIME_DB_PORT' $db
        $dbUrl = Get-EnvValue 'DATABASE_URL'
        if ($dbUrl -match '^(.*@(localhost|127\.0\.0\.1):)[0-9]+(/.*)$') {
            Set-EnvValue 'DATABASE_URL' ($Matches[1] + $db + $Matches[3])
        }
    }
}

# --- main ------------------------------------------------------------------

if (-not (Test-Path $EnvPath)) {
    Copy-Item '.env.example' $EnvPath
    Write-Host 'first run: created .env'
}
Confirm-TmdbKey
Confirm-Ports
exit 0
