# AGENTS.md

Guide for AI coding agents (Claude Code, Codex, Cursor, …) and humans working on
TVTime. `CLAUDE.md` just imports this file, so keep everything here.

TVTime is a single-user, self-hosted TV/movie tracker: a FastAPI + Postgres API,
a Next.js frontend, and TMDB for metadata. It runs on localhost with no auth.

## Read first

| Need | File |
|---|---|
| What the app does, how users run it | `README.md` |
| How to use each page (user guide) | `docs/user-guide.md` |
| Dev setup, env vars, checks, recipes (new endpoint, migration, page) | `docs/development.md` |
| Something's broken (CORS, TMDB key, db credentials, ports) | `docs/troubleshooting.md` |
| Deep reference: schema, every endpoint, data flow, gotchas | `codebase-analysis-docs/CODEBASE_KNOWLEDGE.md` |
| Design tokens and UI rules | `docs/design.md` + `frontend/src/app/styles/variables.css` |
| Known bugs, open work, pre-commit checklist | `docs/notes.md` |
| Next.js 16 warning (APIs differ from older versions) | `frontend/AGENTS.md` |

Don't read `CODEBASE_KNOWLEDGE.md` end to end. Search it for the feature you are
touching (`grep -n "recap" codebase-analysis-docs/CODEBASE_KNOWLEDGE.md`).

## Layout

```text
app/                 FastAPI backend
  main.py            app, CORS, router registration, /health
  db/models.py       SQLAlchemy models (the schema)
  db/database.py     engine, get_db, get_database_url()
  routers/           thin HTTP layer, one file per area (shows, movies, lists, recap, …)
  services/          business logic; tmdb_client / tmdb_mapper / tmdb_sync talk to TMDB
  schemas.py         Pydantic request/response models
alembic/versions/    migrations (never edit one that has been applied)
frontend/src/
  app/               Next.js App Router pages (dashboard, shows, movies, lists, recap)
  app/styles/        variables.css (tokens), components.css, typography.css
  components/        UI, grouped by feature (media, seasons, search, lists, recap, …)
  hooks/             data + behaviour hooks (useLibrary, useLists, useRecap, useSyncStatus, useEpisodeActions, …)
  types/             shared TS types mirroring the API
  utils/             api.ts (every browser API call), labels.ts (every state name), dates, formatting, serverApiUrl.ts
scripts/check.sh     run every check (see below)
scripts/launch-setup.sh / .ps1   launcher prep: .env, tmdb key check, free ports
docker-compose.yml   db + api + web containers; start.* / stop.* wrap it
```

## Setup

Full walkthrough, with the no-Docker and Windows variants: `docs/development.md`.
The short version:

```bash
cp .env.example .env                 # then set TMDB_API_KEY (see below)
docker compose up -d db              # Postgres on localhost:5432
python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload        # http://127.0.0.1:8000, check /health
cd frontend && echo "NEXT_PUBLIC_API_URL=http://localhost:8000/api" > .env.local
npm install && npm run dev           # http://localhost:3000
```

If the docker `api`/`web` containers are running, stop them first
(`docker compose stop api web`) or the ports clash.

### Env vars (`.env` at repo root)

| Var | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | api, alembic | `postgresql+psycopg2://user:pass@host:5432/tvtime` |
| `TMDB_API_KEY` | api | TMDB **v3 API Key** (Settings → API → "API Key"), not the long "Read Access Token". Sent as `?api_key=`. |
| `FRONTEND_URL` | api | the only CORS origin. Frontend on another port = nothing loads. |
| `NEXT_PUBLIC_API_URL` | browser | baked in at build time. For `npm run dev` it comes from `frontend/.env.local`. |
| `API_INTERNAL_URL` | Next server | set by docker only; see `frontend/src/utils/serverApiUrl.ts` |
| `POSTGRES_*` | docker db | only read when the volume is first created |
| `TVTIME_*_PORT` | docker compose | host ports (web 3000, api 8000, db 5432). `scripts/launch-setup.*` moves them when taken |

### Without a TMDB key or network

The API starts and every page renders with an empty library, so most UI and
backend work can be checked without TMDB. Search, add-to-library and "sync
library" need a key and access to `api.themoviedb.org`; posters load from
`image.tmdb.org` in the browser. If you could not reach those, say so in your
summary or PR ("TMDB calls / posters not tested").

## Checks

There is no unit test suite yet. `scripts/check.sh` is the gate; run it before
you commit:

```bash
scripts/check.sh            # all: backend, db, frontend
scripts/check.sh frontend   # typecheck + lint + production build
scripts/check.sh backend    # compile + import app.main
scripts/check.sh db         # alembic upgrade + alembic check (skipped if no db)
```

- `alembic check` fails if `models.py` changed without a migration.
- Lint is at **zero errors and zero warnings**, and it stays there:
  `check.sh` runs eslint with `--max-warnings 0`, and CI
  (`.github/workflows/checks.yml`) runs `check.sh` on every push. Fix what you
  add; don't silence a rule without an `eslint-disable-next-line` and a reason.
- Individual commands: `npm run typecheck`, `npm run lint`, `npm run build`
  in `frontend/`.

Then check the behaviour itself: hit the endpoint with `curl`
(`curl localhost:8000/api/shows`), or open the page. For UI changes look at
**light mode, dark mode and a phone width (~390px)**, and an empty library. The
theme menu in the nav (light, dark, system) sets `data-theme` on `<html>`.

## Rules that are easy to break

Data model:
- `episode_watch_log` / `movie_watch_log` are the source of truth for watching.
  `watched_count`, `last_watched_at`, `is_watched` are caches. Never write them
  without writing a log row too.
- Rating something unwatched marks it watched. Rating 0 deletes the rating but
  does not un-watch.
- Removing a title is a soft delete. Nothing is purged.
- Specials (season 0) are excluded from all stats.
- Schema changes go through a new alembic migration
  (`alembic revision --autogenerate -m "..."`, then read and trim it). Never
  edit or delete a migration that may already be applied.
- Exports strip TMDB fields; a re-import needs a sync to look right. The special
  flags (`is_special`, `is_specials`) are kept: the sync never sets them again. They do
  carry reviews and genres (`app/services/backup_service.py`): a new table or
  column with user data must be added to the export there, or Replace loses it.

Architecture:
- The frontend has no business logic. Stats, status rules, filtering rules live
  in `app/services/`.
- Routers stay thin and call services.
- Browser API calls go through `api()` in `utils/api.ts` (it throws on any
  failure). After a mutation call `notifyLibraryUpdated()`, which fires the
  `library-updated` event every data hook re-fetches on.
- The dashboard is server-rendered. Use `SERVER_API_URL` (`utils/serverApiUrl.ts`) for server-side fetches,
  `process.env.NEXT_PUBLIC_API_URL` in the browser.

Design (full rules in `docs/design.md`):
- **Black and white is the base palette. Never change it.** Canvas, ink,
  surfaces and hairlines stay monochrome in both themes.
- Colour beyond that is **pastel, for accents only** (small highlights, chart
  marks, badges), never backgrounds of whole areas or body text.
- Never hardcode colours, sizes or radii in components. Use the CSS variables in
  `variables.css`, and add a new token there (with a dark-mode value) if you need
  one.
- Icons are `lucide-react`. Hairline borders first; shadows and glass only on
  things that float (popovers, menus, modals).
- Reuse the shared building blocks (Dialog, ConfirmDialog, MenuButton, Poster,
  StatusBadge, undoToast) and the names in `utils/labels.ts`. The list is in
  `docs/design.md` under "Consistency rules".

## Conventions

- Comments: every file opens with a header saying what it handles and what it
  doesn't. Functions over ~10 lines get a docstring (purpose, return shape,
  side effects such as "commits inside"). Comment the *why*, not the *what*.
  Mark cached/derived fields as such. Use `TODO:`, `FIXME:`, `NOTE:`.
- Keep modules small and single-purpose; constants over magic values.
- Commits: small, `feat:` / `fix:` / `chore:` / `docs:` / `refactor:` / `style:`.
- `README.md` keeps its voice: casual, all lowercase, short. Don't make it formal.
- When you add a feature or endpoint, update `CODEBASE_KNOWLEDGE.md` (and the
  README and `docs/user-guide.md` if users see it) in the same branch. Update `.env.example` when you add
  an env var.

## Git and PRs

- Work on a `claude/…` branch (agents) or `feat/…` (humans). Never push to `main`.
- Don't open a PR until the owner asks; they review on the branch first.
- A PR says how it was tested (commands run, pages looked at, themes and widths)
  and states plainly what wasn't, especially TMDB calls and posters.
