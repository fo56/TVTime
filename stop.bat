@echo off
REM Stops db/api/web (data is kept in the docker volume). Double-click start.bat to bring it back.
cd /d "%~dp0"
docker compose stop
timeout /t 3 >nul
