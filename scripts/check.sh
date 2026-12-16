#!/usr/bin/env bash
# One command that tells you (or an agent) whether a change broke anything.
# Runs, in order:
#   backend  - byte-compiles app/ and alembic/, imports app.main (catches bad
#              imports / syntax without needing a running server)
#   db       - `alembic check`: fails if models.py changed without a migration.
#              Only runs when the db in DATABASE_URL answers; skipped otherwise.
#   frontend - typecheck, lint (must be clean: zero errors, zero warnings) and
#              a production build
#
# There is no unit test suite yet, so this is the closest thing to "the tests".
#
# Usage (from anywhere):
#   scripts/check.sh            # everything
#   scripts/check.sh backend    # just one part: backend | db | frontend
#
# Needs: python deps installed (`pip install -r requirements.txt`, venv active)
# and `npm install` already run in frontend/. On windows run it from git bash.
set -uo pipefail
cd "$(dirname "$0")/.."

PART="${1:-all}"
FAILED=()
PY="${PYTHON:-python}"
command -v "$PY" >/dev/null 2>&1 || PY=python3

step() { printf '\n== %s ==\n' "$1"; }
fail() { FAILED+=("$1"); echo "FAIL: $1"; }

run_backend() {
  step "backend: compile + import"
  "$PY" -m compileall -q app alembic || fail "backend compile"
  # create_engine() is lazy, so importing needs DATABASE_URL set but no live db
  DATABASE_URL="${DATABASE_URL:-postgresql+psycopg2://postgres:postgres@localhost:5432/tvtime}" \
    "$PY" -c "import app.main" || fail "backend import"
}

run_db() {
  step "db: models match migrations (alembic check)"
  if "$PY" - <<'PYEOF' 2>/dev/null
from sqlalchemy import text
from app.db.database import engine
with engine.connect() as c:
    c.execute(text("select 1"))
PYEOF
  then
    "$PY" -m alembic upgrade head >/dev/null || fail "alembic upgrade"
    # alembic logs every sequence it inspects at INFO; keep only the verdict
    "$PY" -m alembic check 2>&1 | grep -v '^INFO' || true
    "$PY" -m alembic check >/dev/null 2>&1 || fail "alembic check (models.py changed without a migration?)"
  else
    echo "skipped: no database answering at DATABASE_URL (start one with: docker compose up -d db)"
  fi
}

run_frontend() {
  if [[ ! -d frontend/node_modules ]]; then
    fail "frontend: run 'npm install' in frontend/ first"
    return
  fi
  step "frontend: typecheck"
  (cd frontend && npm run --silent typecheck) || fail "typecheck"

  # Lint is kept at zero. A warning fails too, so nothing piles up again.
  step "frontend: lint (zero errors, zero warnings)"
  (cd frontend && npm run --silent lint -- --max-warnings 0) || fail "lint"

  step "frontend: production build"
  (cd frontend && NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8000/api}" npm run --silent build >/tmp/tvtime-build.log 2>&1) \
    || { tail -40 /tmp/tvtime-build.log; fail "build"; }
}

case "$PART" in
  backend) run_backend ;;
  db) run_db ;;
  frontend) run_frontend ;;
  all) run_backend; run_db; run_frontend ;;
  *) echo "usage: scripts/check.sh [backend|db|frontend]"; exit 2 ;;
esac

echo
if (( ${#FAILED[@]} )); then
  echo "checks failed: ${FAILED[*]}"
  exit 1
fi
echo "all checks passed"
