#!/usr/bin/env bash
# Stops db/api/web (data is kept in the docker volume). Run start.sh / start.command to bring it back.
cd "$(dirname "$0")" && docker compose stop
