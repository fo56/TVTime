#!/usr/bin/env bash
# One command that tells you (or an agent) whether a change broke anything.
# Runs, in order:
#   backend  - byte-compiles app/ and alembic/, imports app.main (catches bad
#              imports / syntax without needing a running server)
#   db       - `alembic check`: fails if models.py changed without a migration.
#              Only runs when the db in DATABASE_URL answers; skipped otherwise.
#   frontend - typecheck, lint (against a known baseline, see below) and a
#              production build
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

# NOTE: main still has 53 eslint errors (mostly `any` types, see docs/notes.md).
# Lint passes as long as a change doesn't ADD errors. Lower this number whenever
# you fix some, never raise it.
LINT_ERROR_BASELINE=53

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

  step "frontend: lint (baseline $LINT_ERROR_BASELINE errors)"
  local out errors
  out="$(cd frontend && npx eslint . 2>&1)"
  errors="$(printf '%s\n' "$out" | grep -Eo '[0-9]+ errors?' | tail -1 | grep -Eo '[0-9]+')"
  errors="${errors:-0}"
  echo "eslint errors: $errors"
  if (( errors > LINT_ERROR_BASELINE )); then
    printf '%s\n' "$out" | tail -40
    fail "lint: $errors errors, baseline is $LINT_ERROR_BASELINE (a change added new ones)"
  fi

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
