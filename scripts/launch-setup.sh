#!/usr/bin/env bash
# Prepares .env before start.sh runs docker compose (macOS / Linux).
# Handles: creating .env on first run, checking the TMDB key against TMDB and
# asking again when it's missing or wrong, and moving the app to free ports
# when 3000 / 8000 / 5432 are taken by something else.
# Does NOT start docker or the containers; start.sh does that.
# scripts/launch-setup.ps1 is the Windows twin; keep the two in step.
set -euo pipefail

cd "$(dirname "$0")/.."

TMDB_KEY_URL="https://www.themoviedb.org/settings/api"
TMDB_CHECK_URL="https://api.themoviedb.org/3/configuration"
KEY_PLACEHOLDER="your_tmdb_api_key_here"
# How far past the default port to look for a free one
PORT_SEARCH_RANGE=50

# --- .env helpers ----------------------------------------------------------

# Prints the value of NAME from .env (empty when absent). Strips a trailing CR
# so a .env saved on Windows still reads cleanly.
get_env() {
  awk -v n="$1" 'index($0, n "=") == 1 { v = substr($0, length(n) + 2); sub(/\r$/, "", v); print v; exit }' .env
}

# Sets NAME=VALUE in .env, replacing the line if it exists, appending if not.
# The value goes through the environment, not the awk program, so a key with
# odd characters can't break anything.
set_env() {
  local tmp
  tmp="$(mktemp)"
  NAME="$1" VALUE="$2" awk '
    BEGIN { n = ENVIRON["NAME"]; v = ENVIRON["VALUE"]; done = 0 }
    index($0, n "=") == 1 { if (!done) print n "=" v; done = 1; next }
    { print }
    END { if (!done) print n "=" v }
  ' .env > "$tmp"
  cat "$tmp" > .env   # cat, not mv, so .env keeps its permissions
  rm -f "$tmp"
}

# --- TMDB key --------------------------------------------------------------

# Asks TMDB whether the key works. Prints valid, invalid or unreachable.
check_key() {
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 --get \
    --data-urlencode "api_key=$1" "$TMDB_CHECK_URL" 2>/dev/null || true)"
  case "$code" in
    200) echo valid ;;
    401|404) echo invalid ;;
    *) echo unreachable ;;
  esac
}

# Makes sure .env holds a working TMDB key, asking until it does or the user
# skips with enter. Never blocks the launch: a bad key only breaks search and
# posters, so the app still starts.
ensure_tmdb_key() {
  local key status
  key="$(get_env TMDB_API_KEY)"
  while true; do
    if [[ -z "$key" || "$key" == "$KEY_PLACEHOLDER" ]]; then
      status=missing
    else
      status="$(check_key "$key")"
    fi
    case "$status" in
      valid) return ;;
      missing)
        echo "tvtime needs a free tmdb api key for search and posters." ;;
      unreachable)
        echo "couldn't reach tmdb to check your api key, starting anyway."
        return ;;
      invalid)
        echo "tmdb says that api key doesn't work."
        # The long "API Read Access Token" starts with eyJ; the app needs the short "API Key"
        if [[ "$key" == eyJ* ]]; then
          echo "that looks like the long \"api read access token\". use the short \"api key\" from the same page."
        fi ;;
    esac
    if [[ ! -t 0 ]]; then
      echo "no tmdb api key set: search and posters won't work. set TMDB_API_KEY in .env, then run the launcher again."
      return
    fi
    read -rp "paste your tmdb api key ($TMDB_KEY_URL), or press enter to skip: " key
    # trim spaces a copy-paste may bring along
    key="$(printf '%s' "$key" | tr -d '[:space:]')"
    if [[ -z "$key" ]]; then
      echo "skipped: search and posters won't work until you add a key. run the launcher again any time to add one."
      return
    fi
    set_env TMDB_API_KEY "$key"
  done
}

# --- ports -----------------------------------------------------------------

# True when something on this machine already listens on 127.0.0.1:PORT.
port_in_use() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

# True when tvtime's own SERVICE container is the one publishing HOST_PORT,
# i.e. the app is already running there and the port isn't really "taken".
ours_on_port() {
  local svc="$1" container_port="$2" host_port="$3" published
  published="$(docker compose port "$svc" "$container_port" 2>/dev/null || true)"
  [[ "$published" == *":$host_port" ]]
}

# Prints the host port SERVICE should use: the one saved in .env (or the
# default) if it's free or already ours, otherwise the next free one above it.
# Messages go to stderr so the caller can capture the port.
pick_port() {
  local var="$1" default="$2" svc="$3" what="$4" current p
  current="$(get_env "$var")"
  current="${current:-$default}"
  if ours_on_port "$svc" "$default" "$current" || ! port_in_use "$current"; then
    echo "$current"
    return
  fi
  for ((p = current + 1; p <= current + PORT_SEARCH_RANGE; p++)); do
    if ! port_in_use "$p"; then
      echo "port $current is already in use by another program, so the $what will use port $p." >&2
      echo "$p"
      return
    fi
  done
  echo "ports $current-$((current + PORT_SEARCH_RANGE)) are all in use, trying $current anyway." >&2
  echo "$current"
}

# True when PORT differs from what .env records for VAR (DEFAULT when unset).
port_moved() {
  local recorded
  recorded="$(get_env "$1")"
  [[ "$2" != "${recorded:-$3}" ]]
}

# Moves web / api / db to free ports when needed and keeps the urls that point
# at them (FRONTEND_URL for cors, NEXT_PUBLIC_API_URL for the browser,
# DATABASE_URL for dev mode) in step. Writes nothing when nothing moved.
ensure_ports() {
  local web api db db_url
  web="$(pick_port TVTIME_WEB_PORT 3000 web "app")"
  api="$(pick_port TVTIME_API_PORT 8000 api "api")"
  db="$(pick_port TVTIME_DB_PORT 5432 db "database")"

  if port_moved TVTIME_WEB_PORT "$web" 3000; then
    set_env TVTIME_WEB_PORT "$web"
    set_env FRONTEND_URL "http://localhost:$web"
  fi
  if port_moved TVTIME_API_PORT "$api" 8000; then
    set_env TVTIME_API_PORT "$api"
    set_env NEXT_PUBLIC_API_URL "http://localhost:$api/api"
  fi
  if port_moved TVTIME_DB_PORT "$db" 5432; then
    set_env TVTIME_DB_PORT "$db"
    db_url="$(get_env DATABASE_URL)"
    if [[ "$db_url" =~ ^(.*@(localhost|127\.0\.0\.1):)[0-9]+(/.*)$ ]]; then
      set_env DATABASE_URL "${BASH_REMATCH[1]}$db${BASH_REMATCH[3]}"
    fi
  fi
}

# --- main ------------------------------------------------------------------

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "first run: created .env"
fi
ensure_tmdb_key
ensure_ports
