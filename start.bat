@echo off
REM One-click launcher for Windows: double-click this file.
REM Starts docker desktop if needed, creates .env on first run, builds + starts
REM db/api/web via docker compose, then opens the app. Does NOT stop anything - see stop.bat.
setlocal
REM Always run from the repo root, wherever this was double-clicked from
cd /d "%~dp0"
set "APP_URL=http://localhost:3000"

where docker >nul 2>&1
if errorlevel 1 (
  echo docker is not installed - get docker desktop from https://www.docker.com/products/docker-desktop/
  pause
  exit /b 1
)

REM Docker desktop not running: start it and wait (up to ~2 min) for the daemon
docker info >nul 2>&1 && goto docker_ready
echo starting docker...
start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
for /l %%i in (1,1,60) do (
  docker info >nul 2>&1 && goto docker_ready
  timeout /t 2 /nobreak >nul
)
echo docker did not start - open docker desktop manually and try again
pause
exit /b 1
:docker_ready

REM First run: create .env from the example and ask for the tmdb key
if exist .env goto env_ready
copy .env.example .env >nul
set /p "TMDB_KEY=first run - paste your tmdb api key (https://www.themoviedb.org/settings/api): "
REM Key is passed via an env var rather than pasted into the command, so odd characters can't break the quoting
powershell -NoProfile -Command "(Get-Content .env) -replace '^TMDB_API_KEY=.*', ('TMDB_API_KEY=' + $env:TMDB_KEY) | Set-Content .env"
:env_ready

echo starting tvtime - the first run builds the images, takes a few minutes...
REM --build is cheap when nothing changed (layer cache) and picks up new code after a git pull
docker compose up -d --build
if errorlevel 1 (
  pause
  exit /b 1
)

echo waiting for the app...
for /l %%i in (1,1,90) do (
  curl -s -o nul %APP_URL% && goto app_ready
  timeout /t 2 /nobreak >nul
)
:app_ready
start "" %APP_URL%
echo tvtime is running at %APP_URL%
timeout /t 3 >nul
