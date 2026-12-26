# development

how to work on tvtime's code: run it with hot reload, check your change, and the usual recipes (new endpoint, new migration, new page). if you just want to *use* the app, the [readme](../README.md) is all you need.

agents: [`AGENTS.md`](../AGENTS.md) has the rules that are easy to break. this file is the how-to.

## contents
1. [prerequisites](#prerequisites)
2. [first-time setup](#first-time-setup)
3. [running it day to day](#running-it-day-to-day)
4. [env vars](#env-vars)
5. [tmdb key](#tmdb-key)
6. [checks and ci](#checks-and-ci)
7. [recipes](#recipes)
8. [checking ui changes](#checking-ui-changes)
9. [git](#git)

## prerequisites
- python 3.12+
- node 22 (same as `frontend/Dockerfile` and ci)
- docker desktop, for postgres. or any local postgres 15+, see below
- a free [tmdb api key](https://www.themoviedb.org/settings/api)
- on windows, git bash for `scripts/check.sh`

## first-time setup
```bash
cp .env.example .env              # put your TMDB_API_KEY in there
docker compose up -d db           # just the database, on localhost:5432

python -m venv .venv
source .venv/bin/activate         # windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head

cd frontend
echo "NEXT_PUBLIC_API_URL=http://localhost:8000/api" > .env.local
npm install
```

**no docker?** any postgres 15+ works. create a `tvtime` database and point `DATABASE_URL` in `.env` at it.

**already running the one-click docker app?** its `api` and `web` containers hold ports 8000 and 3000. stop them first with `docker compose stop api web`. your data is in the db container, which keeps running, so dev mode sees your real library.

## running it day to day
two terminals:

```bash
# terminal 1, repo root, venv active
uvicorn app.main:app --reload     # http://127.0.0.1:8000, hit /health first
```

```bash
# terminal 2
cd frontend
npm run dev                       # http://localhost:3000
```

- `/health` should say `{"status":"ok","database":"connected"}`. anything else is a db problem, see [troubleshooting](troubleshooting.md).
- `http://127.0.0.1:8000/docs` is fastapi's interactive api explorer. handy for poking endpoints without the ui.
- backend `print()` output shows in terminal 1. there's no structured logging yet.
- `next dev` rewrites `frontend/AGENTS.md` on start. that's expected; commit it if it changed.

## env vars
everything lives in `.env` at the repo root, except the dev frontend which reads `frontend/.env.local`.

| var | read by | what it does |
|---|---|---|
| `DATABASE_URL` | api, alembic | `postgresql+psycopg2://user:pass@host:5432/tvtime`. a bare `postgresql://` gets pinned to psycopg2 for you |
| `TMDB_API_KEY` | api | needed for search, add and sync. everything else works without it |
| `FRONTEND_URL` | api | the only origin cors allows. default `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | browser | where the browser finds the api. baked in at **build** time |
| `API_INTERNAL_URL` | next server | set by docker only, so server components reach the api as `http://api:8000` |
| `DATABASE_HOST` / `DATABASE_PORT` | api | set by docker only, swaps the host in `DATABASE_URL` for `db` |
| `POSTGRES_USER` / `_PASSWORD` / `_DB` | docker db | only read the **first** time the db volume is created |
| `TVTIME_WEB_PORT` / `_API_PORT` / `_DB_PORT` | docker compose | host ports for web / api / db (default 3000 / 8000 / 5432). the launchers move them when taken and rewrite `FRONTEND_URL`, `NEXT_PUBLIC_API_URL` and `DATABASE_URL` to match |

add a new var? add it to `.env.example` with a comment in the same commit.

## tmdb key
on [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) there are two credentials. tvtime wants the short **"API Key"** (v3), sent as `?api_key=`. the long "API Read Access Token" won't work.

without a key, or without network to `api.themoviedb.org`, the api still starts and every page renders. search, add-to-library and sync just return nothing. posters load straight from `image.tmdb.org` in the browser, so they need network too. if you couldn't test those, say so in your pr.

## checks and ci
there's no unit test suite yet. `scripts/check.sh` is the gate:

```bash
scripts/check.sh            # everything
scripts/check.sh backend    # byte-compile app/ + alembic/, import app.main
scripts/check.sh db         # alembic upgrade head + alembic check (skipped if no db answers)
scripts/check.sh frontend   # typecheck, lint, production build
```

- lint is at **zero errors and zero warnings** and has to stay there (`--max-warnings 0`).
- `alembic check` fails when `models.py` changed without a migration.
- `db` runs `alembic upgrade head` against whatever `DATABASE_URL` points at, same as the api does on start.
- ci (`.github/workflows/checks.yml`) runs the same script on every push and pr, against a throwaway postgres and with no tmdb key.

the single commands, if you want them: `npm run typecheck`, `npm run lint`, `npm run build` in `frontend/`.

## recipes

### change the schema
1. edit `app/db/models.py`.
2. `alembic revision --autogenerate -m "short description"`
3. **read the generated file** in `alembic/versions/` and trim anything autogenerate got wrong (it likes to drop and recreate things it doesn't understand).
4. `alembic upgrade head`, then `scripts/check.sh db`.
5. update the data model section (§10) of `codebase-analysis-docs/CODEBASE_KNOWLEDGE.md`.

never edit or delete a migration that's been applied anywhere. add a new one.

### add an api endpoint
1. logic goes in a service in `app/services/` (new file if it's a new area). routers stay thin.
2. request/response models go in `app/schemas.py`.
3. the route goes in the matching `app/routers/*.py`, with a one-line comment above it saying what it does. a new router file also needs an `include_router` in `app/main.py`.
4. try it at `http://127.0.0.1:8000/docs` or with `curl`.
5. mirror the response type in `frontend/src/types/`.
6. call it from the frontend with `api()` from `frontend/src/utils/api.ts`, which throws on any failure. if it changes data, call `notifyLibraryUpdated()` afterwards so every page re-fetches.
7. add it to the api surface table (§6) in `CODEBASE_KNOWLEDGE.md`.

### add a page
1. a folder under `frontend/src/app/` with a `page.tsx` (app router). this is next.js 16, which differs from older versions: read `frontend/AGENTS.md` first.
2. add it to the nav in `frontend/src/components/nav/NavLinks.tsx`.
3. data fetching goes in a hook in `frontend/src/hooks/`, listening for `library-updated` like the others.
4. use the shared building blocks and tokens listed in `docs/design.md`. no hardcoded colours, sizes or radii.

### add a design token
add it to `frontend/src/app/styles/variables.css` under `:root`, with a dark value under `[data-theme='dark']` if it differs, and document it in `docs/design.md`. the black-and-white base never changes.

## checking ui changes
look at every page you touched in:
- light mode and dark mode (the theme menu in the nav, or set your os theme with "system")
- a phone width, ~390px (devtools device toolbar)
- with an empty library too, since that's what a fresh install and ci see

## git
- branch off `main`: `feat/whatever` for people, `claude/whatever` for agents. never push to `main`.
- small commits: `feat:` / `fix:` / `chore:` / `docs:` / `refactor:` / `style:`.
- run `scripts/check.sh` before pushing.
- a pr says how it was tested (commands run, pages looked at, themes and widths) and says plainly what wasn't, especially tmdb calls and posters.
- touched a feature? update `CODEBASE_KNOWLEDGE.md`, and the readme if users can see it.
