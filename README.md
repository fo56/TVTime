# tvtime

tvtime shut down and took my watch history with it. this is that data, self-hosted, running on my own postgres, enriched with tmdb since tvtime's api doesn't exist anymore.

not rebuilding the whole app. just: shows, episodes, movies, watch history that doesn't lie to you, and something i actually want to open.

---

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
![Dashboard Preview](previews/1.png)
![Show Details](previews/2.png)
![Watch Log](previews/3.png)
- imports shows/episodes/movies from a tvtime gdpr or list export, matches them to tmdb for posters/overview/genres
- watch history is an append-only log, not a checkbox — rewatch something 6 times, all 6 timestamps exist, nothing gets collapsed into a boolean
- remove a show, its history doesn't vanish — unless you never actually watched it, then it's just gone, correctly
- custom lists carried over from tvtime, including things you added to a list but never tracked in your library
- search + add new titles straight from tmdb going forward, no export needed for new stuff
- handles thousands of cards without the frontend choking

## stack
fastapi + postgresql + sqlalchemy + alembic on the backend. 
next.js + typescript on the frontend. 
tmdb for metadata. 
docker for the db.

## architecture
strictly decoupled, on purpose:
- **fastapi** is the api. ingestion, tmdb sync (queued as background tasks so a search-add doesn't hang the request), db operations.
- **next.js** is a pure client. no business logic — it consumes the api and handles rendering/state, nothing else.
- **postgres** runs in its own docker container, schema changes go through alembic, never manual `alter table`.

## structure
```text
tvtime/
├── app/               # fastapi backend — routers, schemas, services, db models
├── alembic/           # migrations
├── export/            # tvtime json/list exports go here (gitignored)
├── gdpr/              # tvtime gdpr csv exports go here (gitignored)
├── frontend/           # next.js frontend
├── scripts/            # one-off import/maintenance scripts
├── docker-compose.yml  # postgres container
└── requirements.txt
```

## running it

**prerequisites**: docker, python 3.12+, node 18+, a [tmdb api key](https://www.themoviedb.org/settings/api) (free, instant).

**1. env**
```bash
cp .env.example .env
# put your TMDB_API_KEY and DATABASE_URL in there
```

**2. database**
```bash
docker compose up -d
```

**3. backend**
```bash
python -m venv venv #mac : source venv/bin/activate
.\venv\Scripts\Activate.ps1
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
drop your tvtime gdpr export into `gdpr/` and/or your list export into `export/`, then:
```bash
python -m scripts.import_data
python -m app.services.tmdb_sync
```
the tmdb sync is rate-limited on purpose, it'll take a few minutes depending on library size. don't skip it or you'll have titles with no posters and no metadata.

no export, no problem — search and add directly from tmdb once the app's running.

## config
everything's in `.env`, copy from `.env.example`. `TMDB_API_KEY` is required for anything metadata-related to work.

## things worth knowing before you touch the code
- `watched_count` / `last_watched_at` / `is_watched` on episodes and movies are **cached fields**, not the source of truth — the real history lives in `episode_watch_log` / `movie_watch_log`. if these look wrong, run `scripts/recompute_caches.py`. don't hand-edit them.
- removing a title is conditional: never watched → hard delete. watched at least once → soft delete, comes back with full history if re-added. this logic lives in the delete endpoints, not the schema.
- this runs on `localhost` only, no auth, no rbac — it's single-user, running on your own machine, there was no point building auth for an audience of one. don't deploy this publicly as-is.
- cors is locked to `localhost:3000` in `app/main.py`. running the frontend somewhere else is why nothing's loading.

## contributing
1. fork it
2. branch off `main` (`feat/whatever`)
3. commits follow `feat:` / `fix:` / `chore:` — keep them small and actually descriptive
4. open a pr

## what's not here yet
- editable ratings/reviews from the ui (data model supports it, ui doesn't yet)
- pgvector-based recommendations
- anything social — that data exists in the export but wasn't the point of rebuilding this

---

built because a few years of watch history shouldn't disappear because a company turned its servers off.

[tmdb](https://www.themoviedb.org/) for the metadata api.

[tvtime](https://www.tvtime.com/) for the original app and for at least giving a gdpr export on the way out.
