#!/usr/bin/env bash
# One-click launcher for macOS / Linux (macOS users double-click start.command,
# which just runs this). Starts docker if needed, creates .env on first run,
# builds + starts db/api/web via docker compose, then opens the app.
# Does NOT stop anything — see stop.sh for that.
set -euo pipefail

# Always run from the repo root, wherever this was double-clicked from
cd "$(dirname "$0")"

APP_URL="http://localhost:3000"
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

# First run: create .env from the example and ask for the tmdb key
if [[ ! -f .env ]]; then
  cp .env.example .env
  read -rp "first run — paste your tmdb api key (https://www.themoviedb.org/settings/api): " tmdb_key
  # rewrite the line in place without depending on GNU vs BSD sed flags
  tmp="$(mktemp)"
  sed "s|^TMDB_API_KEY=.*|TMDB_API_KEY=${tmdb_key}|" .env > "$tmp" && mv "$tmp" .env
fi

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
