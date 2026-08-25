# tvtime

a personal media tracker with an append-only watch log, so "watched" is never just a checkbox lying to you. built after tvtime shut down and there was nowhere else for the data to go.


## contents
1. [what it does](#what-it-does)
2. [stack](#stack)
3. [architecture](#architecture)
4. [structure](#structure)
5. [running it](#running-it)
6. [importing your own data](#importing-your-own-data)
7. [config](#config)
8. [things worth knowing before you touch the code](#things-worth-knowing-before-you-touch-the-code)
9. [contributing](#contributing)
10. [what's not here yet](#whats-not-here-yet)

---

## what it does
![Dashboard Preview](previews/dash.png)
![Watch Log](previews/movie.png)
![Show Details](previews/show.png)
![Lists](previews/list.png)

- imports shows/episodes/movies from a tvtime gdpr export (zip) or json backup, matches to tmdb for posters/overview/genres
- watch history is an append-only log — rewatch something 6 times, all 6 timestamps exist, nothing gets collapsed into a boolean
- rate episodes and movies (1-5), write reviews, both saved separately from watch status
- show status (up to date / continuing / stopped / not started) auto-updates as you watch, or set it manually
- custom lists carried over from tvtime, including things you added to a list but never tracked in your library
- search + add new titles straight from tmdb going forward, no export needed for new stuff
- dashboard with real stats — watch time, rewatch time, time to catch up, broken down by status
- export your whole library back out as json whenever you want, it's yours
- infinite-scroll grid, handles thousands of cards without the frontend choking
- dark/light theme, because obviously

## stack
- fastapi + postgresql + sqlalchemy + alembic on the backend
- next.js + react + typescript on the frontend
- tmdb for metadata
- docker for the db

## architecture
strictly decoupled, on purpose:
- **fastapi** is the api. ingestion, tmdb sync (queued as background tasks so a search-add doesn't hang the request), db operations. zero awareness of the frontend.
- **next.js** is a pure client. no business logic — it consumes the api, handles rendering and state, nothing else.
- **postgres** runs in its own docker container, schema changes go through alembic, never manual `alter table`.

frontend hooks (`useShows`, `useMovies`, `useLists`) all listen for a `library-updated` window event and re-fetch whenever anything changes anywhere — watch a show, add something, import a backup, doesn't matter, everything stays in sync without prop-drilling.

## structure
```text
tvtime/
├── app/               # fastapi backend — routers, services, schemas, db models
├── alembic/           # migrations
├── frontend/          # next.js frontend
├── docker-compose.yml # postgres container
└── requirements.txt
```

## running it

**prerequisites**: docker, python 3.12+, node 18+, a [tmdb api key](https://www.themoviedb.org/settings/api) (free, instant).

**1. env**
```bash
cp .env.example .env
# put your TMDB_API_KEY and DATABASE_URL in there

cd frontend
cp .env.example .env.local
```

**2. database**
```bash
docker compose up -d
```

**3. backend**
```bash
python -m venv .venv
source .venv/bin/activate       # windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```
runs on `http://127.0.0.1:8000`. hit `/health` first — if the db connection isn't right, nothing past this point matters.

**4. frontend**
```bash
cd frontend
npm install
npm run dev
```
`http://localhost:3000`.

## importing your own data
open settings (gear icon, top right) and upload either your tvtime gdpr export (`.zip`) or a `.json` backup. the backend figures out which one it is, unzips if needed, maps legacy statuses, loads everything. you'll get a choice between merging into what's already there or wiping the db first.

run "sync library" from settings afterward to pull posters/overviews/episode data from tmdb — this is rate-limited on purpose and runs in the background, so it'll take a few minutes depending on library size. skip it and you'll just have a pile of untitled "loading..." cards.

no export, no problem — search and add directly from tmdb using the search bar up top.

## config
everything's in `.env` (backend) and `frontend/.env.local`. `TMDB_API_KEY` is required for any metadata to load. `NEXT_PUBLIC_API_URL` needs to point at wherever the backend actually is if you're not running defaults.

## things worth knowing before you touch the code
- `watched_count` / `last_watched_at` / `is_watched` on episodes and movies are **cached fields**, not the source of truth — the real history lives in `episode_watch_log` / `movie_watch_log`. never set these directly without also writing a watch log row, or the cache silently drifts.
- rating something that's unwatched auto-marks it watched. setting a rating to 0 deletes the rating, but does not un-watch it — those are deliberately separate actions.
- removing a title is a soft delete — the row and its full watch history stay, just hidden from the active library views. nothing is purged.
- specials (season 0) are excluded from all watch stats and sorted to the bottom of the season list.
- this runs on `localhost` only, no auth, no rbac — single-user, running on your own machine, no point building auth for an audience of one. don't deploy this publicly as-is.
- cors is locked to whatever `FRONTEND_URL` is set to (default `localhost:3000`) in `app/main.py`. running the frontend somewhere else is why nothing's loading.
- exports strip tmdb-derived fields (posters, overviews, etc.) to stay lean — re-importing needs a tmdb sync afterward to look right again.

## contributing
1. fork it
2. branch off `main` (`feat/whatever`)
3. commits follow `feat:` / `fix:` / `chore:` — keep them small and actually descriptive
4. open a pr

## what's not here yet
- server-side pagination — everything's fetched at once and filtered client-side, fine at personal scale, won't scale past a few thousand titles
- pgvector-based recommendations
- structured logging (currently just `print()`, no judgment)
- anything social — that data exists in the export but wasn't the point of rebuilding this

---
## acknowledgements
- [tmdb](https://www.themoviedb.org/) for the metadata api.

- [tvtime](https://www.tvtime.com/) for the original app, and for at least giving a gdpr export on the way out.