@echo off
REM One-click launcher for Windows: double-click this file.
REM Starts docker desktop if needed, prepares .env (scripts\launch-setup.ps1), builds + starts
REM db/api/web via docker compose, then opens the app. Does NOT stop anything - see stop.bat.
setlocal
REM Always run from the repo root, wherever this was double-clicked from
cd /d "%~dp0"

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

REM Create .env on first run, check the tmdb key (asks again if it's missing or
REM wrong) and move to free ports if 3000 / 8000 / 5432 are taken.
REM Bypass only applies to this one script, so a downloaded copy isn't blocked.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launch-setup.ps1"
if errorlevel 1 (
  pause
  exit /b 1
)
set "WEB_PORT=3000"
for /f "usebackq tokens=1,* delims==" %%a in (".env") do if "%%a"=="TVTIME_WEB_PORT" set "WEB_PORT=%%b"
set "APP_URL=http://localhost:%WEB_PORT%"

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
