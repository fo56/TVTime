# tvtime

a personal media tracker with an append-only watch log, so "watched" is never just a checkbox lying to you. built after tvtime shut down and there was nowhere else for the data to go.


## contents
1. [what it does](#what-it-does)
2. [running it](#running-it)
3. [importing your own data](#importing-your-own-data)
4. [config](#config)
5. [docs](#docs)
6. [stack](#stack)
7. [architecture](#architecture)
8. [structure](#structure)
9. [things worth knowing before you touch the code](#things-worth-knowing-before-you-touch-the-code)
10. [contributing](#contributing)
11. [what's not here yet](#whats-not-here-yet)

---

## what it does
![Dashboard Preview](previews/dash.png)
![Watch Log](previews/movie.jpg)
![Show Details](previews/show.jpg)
![Lists](previews/list.jpg)

- imports shows/episodes/movies from a tvtime gdpr export (zip) or json backup, matches to tmdb for posters/overview/genres
- watch history is an append-only log — rewatch something 6 times, all 6 timestamps exist, nothing gets collapsed into a boolean
- rate episodes and movies (1-5), write reviews, both saved separately from watch status. reviewed posters get a folded corner
- ‹ › arrows (or ← →) in a title's details step through the grid or list you opened it from
- show status (watching / up to date / stopped / not started) auto-updates as you watch, or stop / resume a show yourself
- "next up" on every show: jumps to the next episode, and "up to here" marks everything before an episode watched in one go. unaired episodes show their air date instead
- custom lists carried over from tvtime, including things you added to a list but never tracked in your library (match them to a real title from the list, one click). rename, delete, reorder, remove with undo
- search shows your own library first (instantly), then tmdb results underneath. arrow keys + enter work, esc closes it
- dashboard with real stats on flip cards — counts by status on the front, watch time and rewatch time on the back — plus a two-row reel of what you watched recently
- recap page — how much you watched each year and month, a wall of posters of everything you watched each month, all from the watch log (so rewatches count) and bucketed in your own time zone
- export your whole library back out as json whenever you want (history, ratings, reviews, lists, genres), it's yours
- infinite-scroll grid, handles thousands of cards without the frontend choking
- shows / movies pages remember their filters in the url, so back and refresh keep your place
- dark / light / system theme, because obviously

the full tour, page by page, is in the [user guide](docs/user-guide.md).

## running it

**prerequisites**: [docker desktop](https://www.docker.com/products/docker-desktop/) and a [tmdb api key](https://www.themoviedb.org/settings/api) (free, instant — make a tmdb account, then settings → api, and copy the short **api key**, not the long read access token). that's it — no python, no node.

**get the code**
- no git: on the [repo page](https://github.com/fo56/TVTime) hit the green **code** button → **download zip**, then unzip it somewhere you'll keep it (your documents folder is fine, just not inside the zip itself or your downloads folder if you clean that out). on windows, right-click the zip → **extract all**.
- with git: `git clone https://github.com/fo56/TVTime.git`

**double-click to open**
- windows: `start.bat`
- mac: `start.command` (first time: right-click → open, because gatekeeper)
- linux: `./start.sh`

it starts docker if it isn't running, asks for your tmdb key and checks it with tmdb (saved to `.env`), builds + starts the db, api and frontend, waits, then opens `http://localhost:3000`. first run builds images so give it a few minutes; after that it's seconds. migrations run on their own every time the api starts.

typo'd the key, or skipped it? just run the launcher again — it notices the key doesn't work and asks for a new one. already running postgres or something else on 3000 / 8000 / 5432? the launcher spots that and moves tvtime to the next free port, then opens the right address (it'll tell you which).

**make it an actual app**: with tvtime open in chrome/edge, hit the install icon in the address bar (or ⋮ → "install tvtime"). now it has its own desktop/dock icon and opens in its own window like a real app.

**never think about it again**: the containers are `restart: unless-stopped`, so if docker desktop is set to start at login (settings → general), tvtime is just *there* every time you boot — click the installed app icon and go. no launcher needed.

**stopping**: `stop.bat` / `./stop.sh` (data stays in the docker volume). start it again with the launcher.

**pulled new code?** run the launcher again — it rebuilds whatever changed.

### working on the code
the docker setup is a production build. for hot reload, run the api and frontend by hand: [docs/development.md](docs/development.md) has the setup, the checks and recipes for the usual changes.

## importing your own data
open settings (gear icon, top right) and upload either your tvtime gdpr export (`.zip`) or a `.json` backup. the backend figures out which one it is, unzips if needed, maps legacy statuses, loads everything. you'll get a choice between merging into what's already there or wiping the db first.

a sync with tmdb starts on its own right after the import to pull posters/overviews/episode data. it's rate-limited on purpose and runs in the background, so it takes a few minutes depending on library size; settings shows how far along it is (x / y synced). you can run "sync library" from settings any time to do it again.

no export, no problem — search and add directly from tmdb using the search bar up top.

## config
everything's in `.env` (the launcher creates it on first run). `TMDB_API_KEY` is required for any metadata to load. `TVTIME_WEB_PORT` / `TVTIME_API_PORT` / `TVTIME_DB_PORT` are the ports on your computer; the launcher moves them for you if they're taken. `NEXT_PUBLIC_API_URL` is where the *browser* finds the api — it's baked into the frontend at build time, so change it and re-run the launcher. in dev mode the frontend reads it from `frontend/.env.local` instead.

## docs
| for | read |
|---|---|
| using the app, page by page | [docs/user-guide.md](docs/user-guide.md) |
| something's broken | [docs/troubleshooting.md](docs/troubleshooting.md) |
| working on the code | [docs/development.md](docs/development.md) |
| how it looks and why | [docs/design.md](docs/design.md) |
| every table, endpoint and data flow | [codebase-analysis-docs/CODEBASE_KNOWLEDGE.md](codebase-analysis-docs/CODEBASE_KNOWLEDGE.md) |
| ai agents | [AGENTS.md](AGENTS.md) (claude code reads it through `CLAUDE.md`) |
| open bugs and ideas | [docs/notes.md](docs/notes.md) |

## stack
- fastapi + postgresql + sqlalchemy + alembic on the backend
- next.js + react + typescript on the frontend
- tmdb for metadata
- docker for everything — db, api and frontend each get a container

## architecture
strictly decoupled, on purpose:
- **fastapi** is the api. ingestion, tmdb sync (queued as background tasks so a search-add doesn't hang the request), db operations. zero awareness of the frontend.
- **next.js** is a pure client. no business logic — it consumes the api, handles rendering and state, nothing else.
- **postgres**, the api and the frontend each run in their own docker container. the dashboard is server-rendered, so it reaches the api over the docker network (`API_INTERNAL_URL`) while the browser uses `localhost:8000` — see `frontend/src/utils/serverApiUrl.ts`. postgres schema changes go through alembic, never manual `alter table`.

frontend hooks (`useLibrary`, `useLists`) all listen for a `library-updated` window event and re-fetch whenever anything changes anywhere — watch a show, add something, import a backup, doesn't matter, everything stays in sync without prop-drilling.

## structure
```text
tvtime/
├── app/               # fastapi backend — routers, services, schemas, db models
├── alembic/           # migrations
├── frontend/          # next.js frontend
├── docs/              # user guide, dev guide, troubleshooting, design
├── scripts/check.sh   # every check in one go (ci runs it too)
├── docker-compose.yml # db + api + web containers
├── Dockerfile         # api image (frontend/Dockerfile for the web one)
├── start.* / stop.*   # double-click launchers
└── requirements.txt
```

## things worth knowing before you touch the code
- `watched_count` / `last_watched_at` / `is_watched` on episodes and movies are **cached fields**, not the source of truth — the real history lives in `episode_watch_log` / `movie_watch_log`. never set these directly without also writing a watch log row, or the cache silently drifts.
- rating something that's unwatched auto-marks it watched. setting a rating to 0 deletes the rating, but does not un-watch it — those are deliberately separate actions.
- removing a title is a soft delete — the row and its full watch history stay, just hidden from the active library views. nothing is purged.
- specials (season 0) are excluded from all watch stats and sorted to the bottom of the season list.
- this runs on `localhost` only, no auth, no rbac — single-user, running on your own machine, no point building auth for an audience of one. don't deploy this publicly as-is.
- cors is locked to whatever `FRONTEND_URL` is set to (default `localhost:3000`) in `app/main.py`. running the frontend somewhere else is why nothing's loading.
- exports strip tmdb-derived fields (posters, overviews, etc.) to stay lean — re-importing needs a tmdb sync afterward to look right again. the special-episode labels stay in, since tmdb can't give those back.

## contributing
1. fork it
2. branch off `main` (`feat/whatever`)
3. commits follow `feat:` / `fix:` / `chore:` — keep them small and actually descriptive
4. run `scripts/check.sh` (typecheck, lint, build, migration check — there's no test suite yet). lint is at zero errors and zero warnings and ci keeps it there, so fix what you add
5. open a pr

setup and recipes are in [docs/development.md](docs/development.md). using an ai agent? it reads `AGENTS.md` (claude code gets it through `CLAUDE.md`), which has the rules that are easy to break.

## what's not here yet
- server-side pagination — everything's fetched at once and filtered client-side, fine at personal scale, won't scale past a few thousand titles
- structured logging (currently just `print()`, no judgment)
- anything social — that data exists in the export but wasn't the point of rebuilding this

---
## acknowledgements
- [tmdb](https://www.themoviedb.org/) for the metadata api.

- [tvtime](https://www.tvtime.com/) for the original app, and for at least giving a gdpr export on the way out.