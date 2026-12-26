#!/usr/bin/env bash
# One-click launcher for macOS / Linux (macOS users double-click start.command,
# which just runs this). Starts docker if needed, prepares .env,
# builds + starts db/api/web via docker compose, then opens the app.
# The .env work (tmdb key check, free ports) lives in scripts/launch-setup.sh.
# Does NOT stop anything — see stop.sh for that.
set -euo pipefail

# Always run from the repo root, wherever this was double-clicked from
cd "$(dirname "$0")"

DOCKER_WAIT_SECONDS=120
APP_WAIT_SECONDS=180

if ! command -v docker >/dev/null 2>&1; then
  echo "docker isn't installed — get docker desktop from https://www.docker.com/products/docker-desktop/"
  exit 1
fi

# Docker desktop not running -> start it and wait for the daemon to answer
if ! docker info >/dev/null 2>&1; then
  echo "starting docker..."
  if [[ "$(uname)" == "Darwin" ]]; then
    open -a Docker
  else
    systemctl --user start docker-desktop 2>/dev/null || true
  fi
  for ((i = 0; i < DOCKER_WAIT_SECONDS; i += 2)); do
    docker info >/dev/null 2>&1 && break
    sleep 2
  done
  docker info >/dev/null 2>&1 || { echo "docker didn't start — open docker desktop manually and try again"; exit 1; }
fi

# Create .env on first run, check the tmdb key (asks again if it's missing or
# wrong) and move to free ports if 3000 / 8000 / 5432 are taken
bash scripts/launch-setup.sh
web_port="$(awk -F= '$1 == "TVTIME_WEB_PORT" { sub(/\r$/, "", $2); print $2; exit }' .env)"
APP_URL="http://localhost:${web_port:-3000}"

echo "starting tvtime (first run builds the images, takes a few minutes)..."
# --build is cheap when nothing changed (layer cache) and picks up new code after a git pull
docker compose up -d --build

echo "waiting for the app..."
for ((i = 0; i < APP_WAIT_SECONDS; i += 2)); do
  curl -s -o /dev/null "$APP_URL" && break
  sleep 2
done

if [[ "$(uname)" == "Darwin" ]]; then open "$APP_URL"; else xdg-open "$APP_URL" >/dev/null 2>&1 || true; fi
echo "tvtime is running at $APP_URL"
