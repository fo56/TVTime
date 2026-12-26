# TVTime: codebase knowledge

| | |
|---|---|
| **Commit** | `8d7ab487855daeba5569154eb23ee82f8f8a1117` (branch `claude/project-thread-9nruvp`: the backup, sync and watch fixes on top of `7acc6c7`, main as of PR #16) |
| **Branch** | `claude/project-thread-9nruvp` (6 fix commits ahead of `main` at `7acc6c7`; this doc lands in the commit after them, code unchanged) |
| **Working tree** | clean; this doc is the only file in `codebase-analysis-docs/` (the frontend notes and diagram sources were folded in). Line references were re-mapped after the dead-code removal (`bafcf64`), so they match the branch head, not the commit above. |
| **Written** | 2026-12-26 (full pass at `7acc6c7`, updated the same day for the fixes) |
| **Test run** | `scripts/check.sh` (all parts) ✅ against a throwaway Postgres 16 in a cloud container, not the live db. API exercised with curl on that db: season watch / rewatch, export, Replace with a new and an old-style backup, restore into an empty db then new rows, bad status, sync with TMDB unreachable. Genre fix checked with a mocked TMDB. ⏭️ Real TMDB calls and posters not tested (TMDB unreachable from there). |

Every `path:line` below is pinned to the commit above. *(inferred: …)* marks things not confirmed in code.

## Changes since last revision

**Fix update (2026-12-26, `8d7ab48`):** the bugs this pass found are fixed on `claude/project-thread-9nruvp`, and this doc follows the code there:

- Export carries reviews (`comments`) and genre names, as `format_version: 2`. Backup logic moved out of the router into `app/services/backup_service.py`.
- Export keeps the special flags (`episodes.is_special`, `seasons.is_specials`), as `format_version: 3`, so export, Replace, import gives back the same specials.
- "Replace library" keeps reviews and genres for titles the file brings back when the file has none of its own, truncates in the import's transaction, refuses (409) while a sync runs, and resets id sequences after a restore.
- Sync reads genre names from each title's detail payload and never empties genres; `sync_single_*` return a success flag, so the `failed` count is real.
- Season "watch" marks only aired, unwatched episodes; "rewatch" logs aired ones; the endpoint returns `episode_ids`.
- An unknown show status is a 400. `/api/stats` excludes specials. `useRecap` goes through `api()`.
- Still open: §14 lists what's left (merge import overwriting by id, the uncalled endpoints, and the rest).

**Full pass at `7acc6c7`** (line numbers in this list are from that commit):

The previous revision (dated 2026-08-25, partly re-checked 2026-12-16) recorded no commit, so every section was rechecked against the code at `7acc6c7`. What changed:

- **Restructured** into the standard 19-section layout (plus §20 for the frontend), with `path:line` citations. The page-by-page UI detail and component catalog from the old sections 6 and 10 moved, lightly corrected, to §20. Diagrams are inline Mermaid.
- **Fixed stale claims:** the season-unwatch "bug" (old §9.6) is gone, both unwatch paths now delete log rows (`app/services/shows_service.py:361-368`, `:391-398`). The `show-rating-updated` and `open-search` events no longer exist. Search debounce is 250 ms, not 300 (`frontend/src/components/search/SearchBar.tsx:36`). `GET /library/search/local` returns `{results: [...]}`, not a bare list. Full sync covers removed titles too, not only active ones. Model line numbers were off. Migration `b8f2d6e41a07` was missing from the history table.
- **New findings:** `/api/stats` counts specials (the README says they're excluded), the export leaves out reviews and genres while "Replace library" deletes reviews, a failed genre fetch during sync wipes genres, the sync `failed` counter almost never counts, an invalid show status gives a 500, `useRecap` skips `api()`, and three endpoints have no caller. All are in §14.
- **Kept:** every hand-written rule and rationale from the old doc that the code still bears out (cached watch fields, soft delete, specials, the "Loading..." sentinel, the GDPR rating scale, the font note, CORS).

---

## TL;DR

TVTime is a single-user, self-hosted TV and movie tracker: a FastAPI + SQLAlchemy API over Postgres, a Next.js 16 / React 19 frontend, and TMDB for metadata. It exists to keep a person's watch history after the TV Time app shut down, so it imports TV Time GDPR ZIPs and JSON backups, then fills in posters and episodes from TMDB in background tasks. Watch history is an append-only log (`episode_watch_log`, `movie_watch_log`). **The most important thing to know before changing code:** `is_watched`, `watched_count` and `last_watched_at` on `episodes`/`movies` are caches of that log, so every write to them must also write or delete log rows, in the same commit (`app/db/models.py:100-106`). There's no auth anywhere, no unit tests, and the only gate is `scripts/check.sh` (compile/import, `alembic check`, typecheck, lint at zero warnings, build).

## 1. What this system is

- A personal media tracker that runs on `localhost`, one user, no accounts (`docker-compose.yml:9-10` binds every port to 127.0.0.1 because there's no auth).
- **Backend:** FastAPI app in `app/main.py:22`, routers under `/api`, business logic in `app/services/`, models in `app/db/models.py`, migrations in `alembic/versions/`.
- **Frontend:** Next.js App Router in `frontend/src/app/`. The dashboard is server-rendered (`frontend/src/app/page.tsx:58-60`). Everything else is client components that call the API through `api()` (`frontend/src/utils/api.ts:52-78`).
- **Not:** a social app, a streaming app, a recommender ("recommendations are off the table", `docs/notes.md`), or deployable publicly as-is (README "things worth knowing").

## 2. Features

| Feature | Business purpose | Entry point | Main modules | Depends on |
|---|---|---|---|---|
| Show library | Track shows down to the episode, with status | `GET /api/shows` `app/routers/shows.py:38-44`; page `frontend/src/app/shows/page.tsx` | `shows_service.py`, `LibraryPage.tsx`, `useLibrary.ts` | watch log, TMDB sync for episodes |
| Movie library | Track movies, watched / watchlist | `GET /api/movies` `app/routers/movies.py:25-31` | `movies_service.py`, `useLibrary.ts` | watch log |
| Watch tracking | Append-only history, rewatches kept | `POST /api/episodes/{id}/watched` `shows.py:54-63`, season `:76-87`, up-to-here `:91-96`, movie `movies.py:42-51` | `shows_service.py:255-429`, `movies_service.py:79-131`, `useEpisodeActions.ts` | show status |
| Show status | Watching / up to date / stopped / not started, derived from history | `POST /api/shows/{id}/status` `shows.py:26-34` | `shows_service.py:89-145`, `:471-499` | stats per show |
| Ratings and reviews | 1-5 stars, free-text review, "dogear" on reviewed posters | `shows.py:65-73`, `:18-23`; `movies.py:54-62`, `:16-21` | `rate_*`, `add_*_comment`, `services/reviews.py` | watch tracking (rating marks watched) |
| Search and add | Find titles in your library, then on TMDB, add with one click | `app/routers/library.py:29-45` | `library_service.py:113-263`, `SearchBar.tsx` | TMDB |
| TMDB sync | Posters, overviews, genres, seasons, episodes, runtimes | `POST /api/library/sync-all` `library.py:15-21`; after add, restore, import | `library_service.py:11-110`, `tmdb_sync.py`, `tmdb_mapper.py`, `tmdb_client.py` | TMDB key + network |
| Import | Bring in TV Time GDPR ZIP, legacy JSON, or a native backup | `POST /api/import` `app/routers/export.py:38-109` | `import_service.py`, `backup_service.py`, `SettingsDropdown.tsx` | then full TMDB sync |
| Export | Whole library as one JSON, reviews and genres included | `GET /api/export` `export.py:21-36` | `export_library`, `serialize_row` `app/services/backup_service.py:83-105`, `:60-73` | none |
| Lists | Custom lists from TV Time plus new ones; match unmatched entries | `app/routers/lists.py:31-307` | `useLists.ts`, `ListModal.tsx`, `MatchPicker.tsx` | search and add |
| Dashboard | All-time stats on flip cards, recently watched reel | `frontend/src/app/page.tsx`; `GET /api/stats` `app/routers/stats.py:29-122`, `GET /api/dashboard/recent` `app/routers/dashboard.py:14-19` | `dashboard_service.py`, `components/dashboard/*` | runtimes from TMDB |
| Recap | Per-year and per-month totals and poster wall, in the browser's time zone | `app/routers/recap.py:22-41`; page `frontend/src/app/recap/page.tsx` | `recap_service.py`, `useRecap.ts` | watch log, runtimes |
| Theme | Light / dark / system | `frontend/src/app/layout.tsx:44-57`, `components/ui/ThemeToggle.tsx` | `app/styles/variables.css` | none |

## 3. Tech stack

| Layer | What | Evidence |
|---|---|---|
| API | Python 3.12, FastAPI, uvicorn, Pydantic | `Dockerfile:4`, `requirements.txt` |
| DB | PostgreSQL 15 (alpine), SQLAlchemy ORM, psycopg2, Alembic | `docker-compose.yml:16`, `app/db/database.py:38-39` |
| HTTP to TMDB | `httpx` only (async client for sync, sync client for search) | `app/services/tmdb_client.py:27-51` |
| Import parsing | stdlib `csv`, `zipfile`, `python-dateutil` | `app/services/import_service.py:249-257`, `:21-25` |
| Frontend | Next.js 16.5.3, React 19.3.1, TypeScript 5, `output: "standalone"` | `frontend/package.json`, `frontend/next.config.ts` |
| UI libs | `lucide-react` icons, `react-hot-toast`, `@dnd-kit/*` (list reorder) | `frontend/package.json` |
| Styling | Plain CSS with tokens in `frontend/src/app/styles/variables.css`; fonts via `next/font/google` | `frontend/src/app/layout.tsx:22-26` |
| Infra | Docker Compose (db, api, web), Node 22 alpine, GitHub Actions | `docker-compose.yml`, `frontend/Dockerfile:5`, `.github/workflows/checks.yml` |

Only `python-multipart` is pinned in `requirements.txt`; everything else floats (see §14).

## 4. Architecture

```mermaid
flowchart LR
    browser["Browser (client components)"]
    next["Next.js server (dashboard SSR)"]
    apiTs["frontend/src/utils/api.ts"]
    main["app/main.py (FastAPI + CORS)"]
    routers["app/routers/*"]
    services["app/services/*"]
    bg["BackgroundTasks (background_sync*)"]
    tmdbc["tmdb_client / tmdb_sync / tmdb_mapper"]
    db[("PostgreSQL 15")]
    tmdb["api.themoviedb.org"]
    img["image.tmdb.org (posters)"]
    alembic["alembic upgrade head (api container start)"]

    browser --> apiTs
    apiTs -->|"HTTP JSON :8000/api"| main
    next -->|"SERVER_API_URL"| main
    main --> routers
    routers --> services
    routers --> bg
    bg --> tmdbc
    services --> tmdbc
    services -->|"SQLAlchemy"| db
    tmdbc -->|"httpx ?api_key="| tmdb
    browser -->|"img src"| img
    alembic --> db
```

- **Layering:** routers are thin and call services (`app/routers/shows.py:18-23` is typical). Exceptions that hold logic in the router: `stats.py` (all queries inline) and `lists.py` (whole feature). `export.py` now only picks the import path; backup logic is in `backup_service.py`.
- **Two API URLs:** the browser uses `NEXT_PUBLIC_API_URL` (`frontend/src/utils/api.ts:13`, defaults to `http://localhost:8000/api`). The Next server uses `SERVER_API_URL` = `API_INTERNAL_URL || NEXT_PUBLIC_API_URL` (`frontend/src/utils/serverApiUrl.ts:14-15`), because inside docker "localhost" is the web container (`docker-compose.yml:84`).
- **Background work** is FastAPI `BackgroundTasks` running after the response, each task opening its own `SessionLocal()` (`app/services/library_service.py:16-17`, `:69-70`). There's no queue, no worker, no scheduler.
- **Frontend data refresh** is a window event: any mutation calls `notifyLibraryUpdated()` (`frontend/src/utils/api.ts:93-95`), and `useLibrary`, `useLists`, `useRecap`, `ListModal` and the dashboard's `WatchShelf` (`router.refresh()`, `components/dashboard/WatchShelf.tsx:35-37`) re-fetch.

## 5. Repository map

| Path | Purpose |
|---|---|
| `app/main.py` | FastAPI app, CORS, router registration, `/` and `/health` |
| `app/db/database.py` | `get_database_url()`, engine, `SessionLocal`, `get_db` |
| `app/db/models.py` | The schema: 12 tables + 2 genre join tables (its header still says "16-table") |
| `app/schemas.py` | Pydantic request/response models |
| `app/routers/` | HTTP layer: `shows.py` (+ `episodes_router`), `movies.py`, `library.py`, `lists.py`, `export.py` (export + import), `stats.py`, `dashboard.py`, `recap.py` |
| `app/services/` | Logic: `shows_service.py` (biggest, 665 lines), `movies_service.py`, `library_service.py`, `import_service.py`, `backup_service.py` (native backup export / restore, Replace safeguards), `recap_service.py`, `dashboard_service.py`, `activity.py`, `reviews.py`, and the TMDB trio `tmdb_client.py` / `tmdb_sync.py` / `tmdb_mapper.py` |
| `alembic/` | `env.py` (uses `get_database_url`), 7 revisions in `versions/` |
| `frontend/src/app/` | Pages: `/` dashboard, `shows`, `movies`, `lists`, `recap`; `layout.tsx`, `loading.tsx`, `error.tsx`, `template.tsx`, `manifest.ts`; `styles/` |
| `frontend/src/components/` | UI by feature: `media`, `seasons`, `library`, `search`, `lists`, `dashboard`, `recap`, `settings`, `nav`, `skeletons`, `ui` |
| `frontend/src/hooks/` | `useLibrary`, `useEpisodeActions`, `useLists`, `useRecap`, `useSyncStatus`, plus small UI hooks |
| `frontend/src/utils/` | `api.ts`, `serverApiUrl.ts`, `labels.ts` (every user-facing state name), `dates.ts`, `formatTime.ts`, `formatRelativeTime.ts` |
| `frontend/src/types/` | `media.ts`, `recap.ts`: TS mirrors of API shapes, kept by hand |
| `docs/` | `development.md`, `design.md`, `user-guide.md`, `troubleshooting.md`, `notes.md` |
| `scripts/check.sh` | The only check gate (CI runs it) |
| `start.*`, `stop.*` | Launchers: start docker, `compose up --build`, open the browser |
| `scripts/launch-setup.sh` / `.ps1` | Launcher prep run by `start.sh` / `start.bat`: create `.env`, check `TMDB_API_KEY` against TMDB `/3/configuration` (200 ok, 401/404 bad and asks again, anything else carries on), move web/api/db to the next free port when another program holds it (a port tvtime's own container publishes counts as free) |
| `previews/` | README screenshots |
| `gdpr/`, `export/`, `app.db` | Local, untracked (`.gitignore:8-9`); not part of the code |

No generated code and no vendored code in the repo.

## 6. Entry points

| Kind | Where |
|---|---|
| API process | `uvicorn app.main:app` (`Dockerfile:21`, after `alembic upgrade head`) |
| Routers | Registered at `app/main.py:33-41`; all under `/api`, library under `/api/library` |
| Health | `GET /health` `app/main.py:46-52` (always HTTP 200; body `status` is `ok` or `error`, which the compose healthcheck reads, `docker-compose.yml:61`) |
| Background tasks | `background_sync` `library_service.py:11-34`, `background_sync_all` `:58-110`, queued from `library.py:20`, `export.py:97`, `shows.py:128`, `movies.py:97`, `library_service.py:227,234,250,257` |
| Migrations | `alembic/env.py:31-35`; head is `b8f2d6e41a07` |
| Pages (file-based routing) | `frontend/src/app/page.tsx`, `shows/page.tsx`, `movies/page.tsx`, `lists/page.tsx`, `recap/page.tsx` |
| CI | `.github/workflows/checks.yml:48` runs `scripts/check.sh` on every push and PR |

**API surface** (all paths prefixed `/api`):

| Method | Path | Handler | Notes |
|---|---|---|---|
| GET | `/shows` | `shows.py:38-44` | `limit` ≤ 5000, default 1000; heals statuses on read |
| GET | `/shows/{id}` | `shows.py:47-52` | seasons → episodes, `is_aired`, `next_episode_id`, `lists`, review |
| POST | `/shows/{id}/comment`, `/status`, `/favorite`, `/restore` | `shows.py:18,26,99,118` | restore also queues a TMDB sync; unknown status → 400 |
| DELETE | `/shows/{id}` | `shows.py:107-115` | soft delete |
| POST | `/shows/{id}/seasons/{sid}/watched` | `shows.py:76-87` | body `{action?}`; returns `episode_ids` it changed |
| POST | `/shows/{id}/episodes/{eid}/watch-up-to` | `shows.py:91-96` | |
| POST | `/episodes/{id}/watched`, `/episodes/{id}/rating` | `shows.py:54-73` | |
| GET | `/movies`, `/movies/{id}` | `movies.py:25-39` | |
| POST | `/movies/{id}/watched`, `/rating`, `/comment`, `/favorite`, `/restore` | `movies.py:16-99` | |
| DELETE | `/movies/{id}` | `movies.py:76-84` | soft delete |
| GET | `/library/search/local?q=`, `/library/search/tmdb?q=` | `library.py:29-36` | `{results}` / `{results, tmdb_available}` |
| POST | `/library/add` | `library.py:39-45` | `{tmdb_id, media_type: "movie"\|"tv"}` → `{status, local_id}` |
| POST | `/library/sync-all` · GET `/library/sync-status` | `library.py:15-26` | progress kept in process memory |
| GET/POST/PATCH/DELETE | `/lists`, `/lists/{id}`, `/lists/reorder`, `/lists/{id}/items[...]`, `/match`, `/items/reorder` | `lists.py:31-307` | |
| GET | `/export` · POST `/import` | `export.py:22,39` | multipart `file` + `reset_db`; Replace during a sync → 409; Replace answers with `kept: {reviews, genres}` |
| GET | `/stats` | `stats.py:29-122` | dashboard flip cards; specials excluded |
| GET | `/dashboard/recent?limit=` | `dashboard.py:14-19` | 1-50, default 12 |
| GET | `/recap/years`, `/recap/{year}`, `/recap/{year}/{month}` | `recap.py:22-41` | `?tz=` IANA name |

## 7. Key flows

### 7.1 Watch an episode (the core flow)

```mermaid
sequenceDiagram
    participant UI as useEpisodeActions.ts
    participant API as routers/shows.py
    participant SVC as services/shows_service.py
    participant DB as PostgreSQL
    UI->>UI: already watched? ask Unwatch / Log rewatch (chooseAction)
    UI->>API: POST /api/episodes/{id}/watched {action}
    API->>SVC: toggle_episode_watched(db, id, action)
    alt action == unwatch
        SVC->>DB: DELETE episode_watch_log rows, reset cache fields
    else watch / rewatch
        SVC->>DB: watched_count += 1, INSERT episode_watch_log (source=app)
    end
    SVC->>DB: COMMIT
    SVC->>SVC: _update_show_status (derive from aired regular episodes)
    SVC->>DB: UPDATE shows.status, COMMIT
    SVC-->>API: {status, is_watched, show_status}
    API-->>UI: 200 JSON
    UI->>UI: patch open show in place, notifyLibraryUpdated()
    UI->>API: GET /api/shows/{id} (refresh next_episode_id)
```

1. The episode row calls `toggleEpisode`; if it's already watched, `askUnwatchOrRewatch` asks first (`frontend/src/hooks/useEpisodeActions.ts:58-67`, `:81-82`).
2. `api('/episodes/{id}/watched', {json: {action}})` (`useEpisodeActions.ts:85`). `api()` throws on network error, non-2xx, or a `{status:"error"}` body (`frontend/src/utils/api.ts:52-78`).
3. Router reads `payload.action` (optional body) and calls the service (`app/routers/shows.py:54-63`). The action is a free string (`app/schemas.py:18-19`).
4. `toggle_episode_watched` (`app/services/shows_service.py:302-350`): `unwatch` deletes **every** log row for the episode and zeroes the cache (`:310-314`); `watch` on an episode that's already watched does nothing (`:321-323`); `rewatch`, or `watch` / `None` on an unwatched episode, increments `watched_count`, sets `last_watched_at`, adds an `EpisodeWatchLog(source='app', is_rewatch=count>1)` (`:324-334`); `None` on a watched episode is the "legacy toggle off" (`:335-340`). One `commit()` (`:342`). DB errors roll back and re-raise, so FastAPI returns 500 (`:348-350`).
5. `_update_show_status` recomputes via `_get_show_stats` + `_derive_status` and commits again (`shows_service.py:105-121`, `:92-102`). It overrides `stopped`: watching a stopped show resumes it.
6. The hook patches the open show in place (recounting watched non-special episodes), fires `notifyLibraryUpdated()`, and re-fetches the detail only for `next_episode_id` (`useEpisodeActions.ts:42-55`, `:86-88`, `:71-78`).

Variants: season toggle `toggle_season_watched` (`shows_service.py:363-429`: `watch` marks aired, unwatched episodes only, `rewatch` logs every aired episode again, `unwatch` clears the whole season; a season with nothing aired acts on every episode, `_season_watch_targets` `:352-360`; returns the changed `episode_ids`, which the UI patches, `useEpisodeActions.ts:99-101`), "up to here" `watch_up_to_episode` (`:255-299`, skips already-watched and unaired episodes but always marks the chosen one, `:281-284`), movies `toggle_movie_watched` (`app/services/movies_service.py:79-131`, no status step).

### 7.2 Search and add a title

```mermaid
sequenceDiagram
    participant SB as SearchBar.tsx
    participant LIB as routers/library.py
    participant LS as services/library_service.py
    participant DB as PostgreSQL
    participant SYNC as services/tmdb_sync.py
    participant TMDB as api.themoviedb.org
    SB->>LIB: GET /search/local + /search/tmdb (parallel, debounced)
    LIB->>LS: search_tmdb_logic -> search_multi (sync httpx)
    LS->>TMDB: GET /3/search/multi
    SB->>LIB: POST /api/library/add {tmdb_id, media_type}
    LIB->>LS: add_to_library_logic
    LS->>DB: INSERT stub (title "Loading..."), COMMIT
    LS-->>SB: {status, local_id}
    LS->>SYNC: BackgroundTasks: background_sync(media_type, id)
    SYNC->>TMDB: GET /3/tv/{id} then /season/{n} per season
    SYNC->>DB: map metadata, seasons, episodes, COMMIT per step
    SB->>LIB: MediaModal polls GET /api/{type}s/{id} every 1s, up to 15 times
```

1. `SearchBar` waits 250 ms, aborts the previous query, then calls `/library/search/local` and `/library/search/tmdb` in parallel (`frontend/src/components/search/SearchBar.tsx:36`, `:76-92`).
2. Local search: `ILIKE %q%` on non-removed titles, prefix matches first, max 8; titles with no TMDB id get a negative `tmdb_id` (`app/services/library_service.py:116-148`).
3. TMDB search: returns `tmdb_available: false` with no key or on any error (`library_service.py:168-174`); otherwise `search_multi` (sync httpx, 5 s timeout, 1 retry, `app/services/tmdb_client.py:19-24`, `:36-51`) runs in FastAPI's threadpool because the route is a plain `def` (`app/routers/library.py:34-36`). Results are de-duplicated and tagged `in_library` (`library_service.py:176-208`).
4. Add: `POST /library/add` (`SearchBar.tsx:117`) → `add_to_library_logic` creates a stub with `title="Loading..."` and a fresh UUID, commits, queues `background_sync`, returns `local_id` (`library_service.py:211-263`). An existing removed title is un-removed and re-synced instead (`:231-235`). Every exception, including its own 400 for a bad `media_type`, is turned into a 500 (`:260-263`).
5. `background_sync` opens its own session and async client and calls `sync_single_show` / `sync_single_movie`, logging whether each worked; errors are printed, never raised (`library_service.py:11-34`).
6. `sync_single_show` (`app/services/tmdb_sync.py:15-100`) returns `True` only when the show and every season came back: resolves a missing `tmdb_id` via TVDB id → IMDb id → title search (`:29-43`), `False` if still none (`:45-47`); fetches `/tv/{id}?append_to_response=external_ids`, `False` on non-200 (`:49-54`), maps metadata, commits (`:57-58`); returns early for removed shows (`:60-61`); creates/updates each season and its episodes from `/tv/{id}/season/{n}` with a 50 ms sleep between calls, any failed season makes the result `False` (`:68-91`); re-derives status (`:95`). Existing episodes keep their watch state; only name, air date and runtime are updated (`app/services/tmdb_mapper.py:106-109`).
7. The detail modal polls every 1 s while `title === "Loading..."`, up to 15 times, then shows an error that points at Sync library (`frontend/src/components/media/MediaModal.tsx:40-42`, `:112-140`). `useLibrary` also polls every 2 s while any grid item is still "Loading..." (`frontend/src/hooks/useLibrary.ts:118-122`).

### 7.3 Import, then full sync

1. Settings asks Merge or "Replace library…", and Replace asks a second time; the second dialog says reviews and genres are kept when the file has none (`frontend/src/components/settings/SettingsDropdown.tsx:34-53`). It posts multipart `file` + `reset_db` (`:59-62`), then reloads the page (`:65`).
2. `import_data` accepts only `.json` / `.zip` by filename (`app/routers/export.py:54-55`), and refuses Replace with a 409 while a full sync runs, because the sync's open transaction would make the truncate wait for it (`:57-60`). With `reset_db` it first snapshots every review and genre by title uuid (`backup_service.snapshot_extras`, `app/services/backup_service.py:191-212`), then runs one `TRUNCATE ... CASCADE` that names `comments` too, without committing (`export.py:66-72`, `backup_service.py:53-57`).
3. ZIP → `handle_tvtime_zip_import` picks JSON files by name (`movies` / `series` / `lists`) and two rating CSVs, then runs the importers in order (`app/services/import_service.py:326-363`).
4. Legacy JSON list → importer chosen by filename (`export.py:77-88`). Legacy shows: status map (`watch_later` → `not_started_yet`), merge by uuid, seasons by number, episodes by number with a guard for duplicate numbers, and `watched_count` backfilled log rows with `raw_key = export-ep-{show uuid}-s{n}e{m}-{i}` (`import_service.py:74-177`). Legacy lists create hidden (`is_removed=True`) stub titles for entries not in the library (`:208-216`, `:226-235`).
5. Ratings CSV: the vote_key suffix is a TV Time wording id, mapped by `TVTIME_VOTE_STARS = {1:1, 27:2, 28:3, 29:4, 3:5}`; other ids are skipped; upsert by `source_vote_key` (`import_service.py:263-324`). `emotions-*-votes.csv` hold emoji reactions and must never be imported as ratings (`:307-308`).
6. Native backup (a dict) → `restore_native_backup` (`backup_service.py:156-188`): `db.merge(Model(**row))` per table keeping ids, rating values 6-10 halved, others outside 0-5 dropped, a flush before `comments` (they have no ORM relationship to order them after titles), then genre links from `show_genres` / `movie_genres`. Then, after a Replace, `restore_extras` puts snapshot reviews and genres back on titles that came back, matched by uuid, for whatever the file didn't carry (`:215-251`); `reset_sequences` moves every id sequence past the highest id (`:254-265`); one commit (`export.py:93-96`). The legacy importers commit on their own, so a failure partway through a ZIP or legacy import can't roll the truncate back; a native backup restore can.
7. Every success queues `background_sync_all` (`export.py:97`). It holds a non-blocking lock, loads **all** movies and shows (removed too), fetches genre lists once, syncs one title at a time, counts a title as failed when `sync_single_*` returns `False` or raises, and updates `_sync_progress` (`library_service.py:58-110`). The finish toast says how many failed (`frontend/src/hooks/useSyncStatus.ts:49`). The UI polls `/library/sync-status` every 2 s (`frontend/src/hooks/useSyncStatus.ts:20`).

### 7.4 Dashboard render

1. `Home` (server component) fetches `/stats` and `/dashboard/recent?limit=30` in parallel with `cache: 'no-store'`; either failing throws to `error.tsx` (`frontend/src/app/page.tsx:41-60`).
2. `/stats` is plain aggregate SQL over the cached fields, excluding removed shows/movies and, for every episode number, specials (`_counted_episodes`, `app/routers/stats.py:15-26`, used at `:37-91`); `first_watched_at` is the earliest log row (`:95-97`).
3. `/dashboard/recent` uses a `row_number()` window per show to keep each show's latest episode, merges with movies' latest watch, sorts, trims (`app/services/dashboard_service.py:19-85`).
4. The hero time adds watch and rewatch minutes, rounded to whole days (`page.tsx:62-66`).

## 8. How features interact

- **Rating → watching:** a non-zero rating on an unwatched episode or movie writes a log row and sets the cache (`shows_service.py:524-534`, `movies_service.py:204-214`); 0 deletes the rating only (`shows_service.py:509-511`). `rate_episode` does **not** call `_update_show_status`, so the status catches up on the next read via `refresh_show_statuses`, except that a `stopped` show stays stopped.
- **Watching → status → dashboard/grids:** watch endpoints return `show_status`; `get_shows`, `get_show_detail` and TMDB sync all call `refresh_show_statuses`, which heals statuses that drift as episodes air (`shows_service.py:124-145`, `:159`, `:192`, `tmdb_sync.py:95`). Reads can therefore commit.
- **Sync → status:** new episodes from TMDB can move a show from up to date back to watching (`tmdb_sync.py:93-95`).
- **Sync → Replace:** a running full sync blocks "Replace library" (409), see §7.3.
- **Import → sync:** imports don't carry TMDB ids, air dates or runtimes, so stats and recaps show 0 minutes until the queued sync lands (`recap_service.py:9-12` documents `missing_runtime`).
- **Lists ↔ library:** list entries point at `shows`/`movies` by id; removing a title doesn't remove list entries; matching an entry to a title already in the list deletes the duplicate entry (`app/routers/lists.py:262-268`).
- **Reviews ↔ cards:** `has_review` comes from `reviewed_ids` (newest `comment` row has text, `app/services/reviews.py:20-38`), one query per page, used by shows, movies and lists.
- **Last activity sort:** `latest_activity(created_at, last watch from log)` (`app/services/activity.py:15-18`), deliberately not `updated_at`, which sync bumps.

## 9. Cross-cutting concerns

| Concern | How it's done | Where |
|---|---|---|
| Auth / permissions | None. Every route is open. Safety is the 127.0.0.1 port binding only | `docker-compose.yml:9-13,27,56,86` |
| CORS | One origin, `FRONTEND_URL` (default `http://localhost:3000`), credentials allowed | `app/main.py:25-31` |
| Validation | Pydantic request bodies; ratings `0 ≤ r ≤ 5` (422 otherwise); `limit ≤ 5000`; recap year 1900-2999, month 1-12, `tz` ≤ 64 chars and checked against `pg_timezone_names` | `app/schemas.py:21-24`, `shows.py:41`, `recap.py:17-18`, `recap_service.py:60-74` |
| Not validated | watch `action`, list `item_type`, `media_type`: free strings; bad values reach DB CHECK constraints (500) or fall through to defaults. Show `status` is checked in the service against `SHOW_STATUSES` (400) | `schemas.py:11-19`, `:168-179`, `shows_service.py:471-485` |
| Errors | Services return `None` → router 404; `ValueError` → 400 where the router catches it (`shows.py:33-34`); `SQLAlchemyError` → rollback + re-raise → 500; import wraps everything as 500 except its own 400s and 409 | `shows.py:21-22`, `shows_service.py:348-350`, `export.py:102-109` |
| Frontend errors | `api()` throws `ApiError`; callers toast `errorMessage(err)` | `frontend/src/utils/api.ts:15-22`, `:81-85` |
| Transactions | Session per request (`get_db`), explicit `commit()` inside services, often more than one per request (watch commit, then status commit) | `app/db/database.py:52-57`, `shows_service.py:342-345` |
| Logging | `print()` only (unbuffered in docker) | `Dockerfile:7-8` |
| Caching | No app cache. Derived DB fields only (watch caches, `shows.status`). Dashboard fetches use `no-store` | `models.py:100-106`, `page.tsx:42` |
| Rate limiting | Sequential sync with `asyncio.sleep(0.05)`; httpx transport retries cover connection errors only, not 429/5xx | `tmdb_sync.py:43,91`, `tmdb_client.py:15-18` |
| Concurrency | `threading.Lock` stops overlapping full syncs; progress dict is process-global; Replace refuses while a sync runs | `library_service.py:39-50`, `:65-67`, `export.py:57-60` |
| Time zones | DB stores `timestamptz`; recap converts with `timezone(tz, col)`; "aired" uses the server's `date.today()` | `recap_service.py:77-79`, `shows_service.py:35` |
| Design tokens | Black and white base, pastel accents only, tokens in `variables.css`; rules in `docs/design.md` | `frontend/src/app/styles/variables.css` |

## 10. Data model

```mermaid
erDiagram
    shows ||--o{ seasons : has
    seasons ||--o{ episodes : contains
    episodes ||--o{ episode_watch_log : "logged in"
    episodes ||--o{ episode_ratings : "rated in"
    shows }o--o{ genres : "show_genres"
    movies ||--o{ movie_watch_log : "logged in"
    movies ||--o{ movie_ratings : "rated in"
    movies }o--o{ genres : "movie_genres"
    shows ||--o{ comments : reviews
    movies ||--o{ comments : reviews
    lists ||--o{ list_items : contains
    shows |o--o{ list_items : "matched by"
    movies |o--o{ list_items : "matched by"
```

| Table | Model | Key facts |
|---|---|---|
| `shows` | `Show` `models.py:34-69` | `uuid` required; `tv_time_show_id`, `tvdb_id`, `imdb_id`, `tmdb_id` all unique and nullable; `status` CHECK in (`up_to_date`, `continuing`, `stopped`, `not_started_yet`) `:48-53`; `is_removed` soft delete; partial index `ix_shows_active_id` `:67-69` |
| `seasons` | `Season` `:71-86` | unique (`show_id`, `season_number`); `is_specials` set when number is 0 |
| `episodes` | `Episode` `:88-114` | unique (`season_id`, `episode_number`); **cache fields** `is_watched`, `last_watched_at`, `watched_count` `:100-106`; `runtime` in minutes; `tmdb_id` never written by sync |
| `movies` | `Movie` `:116-154` | same id columns plus `tv_time_movie_id`; same cache fields `:134-140`; `runtime` |
| `episode_watch_log` / `movie_watch_log` | `:156-194` | **source of truth**; `source` CHECK in (`json_export`, `gdpr_csv`, `manual`, `app`); `raw_key` unique (import dedup); index (`*_id`, `watched_at`) |
| `episode_ratings` / `movie_ratings` | `:196-214` | `Numeric(3,1)`, `source_vote_key` unique (GDPR dedup). Several rows per title are possible; readers take the newest by `voted_at` |
| `comments` | `Comment` `:216-227` | `comment_type` CHECK; exactly one of `show_id`/`movie_id` (`num_nonnulls = 1`); reviews are type `comment`, appended, never updated; exported since backup format 2 |
| `genres`, `show_genres`, `movie_genres` | `:14-32` | join tables cascade on delete; exported as `{show_id\|movie_id, name}` rows; sync only replaces a title's genres when TMDB names some |
| `lists` / `list_items` | `:229-260` | `lists.custom_order`; item CHECKs keep `show_id`/`movie_id` consistent with `item_type`; unique (`list_id`, `tv_time_uuid`) |

**Backup format** (`backup_service.py:33`): `format_version` 2 adds `comments`, `show_genres`, `movie_genres`. Files without it are version 1 (pre-December 2026) and carry neither; a Replace from one keeps the current reviews and genres by uuid. Version 3 keeps `episodes.is_special` and `seasons.is_specials`: the sync only sets `is_specials` on seasons it creates and never sets `is_special`, so without them a restore counts specials as regular episodes. Older files restore those flags as false.

**Migrations** (`alembic/versions/`), in order (none added by the fixes):

| Revision | What |
|---|---|
| `5f67dfe889e1` | Initial full schema (then 16 tables, including two reactions tables) |
| `c79c14d48efb` | Drops `watch_later` from the show status CHECK |
| `19a5b443eadb` | Adds `updated_at` to shows/movies and named CHECK constraints |
| `a3d9e1f40b7c` | Adds `lists.custom_order` and FK indexes, idempotent (`IF NOT EXISTS`) |
| `e4b7c2a9d1f3` | Merge of the two branches above, no schema change |
| `aeb8fc61a669` | Drops `show_reactions` / `movie_reactions` |
| `b8f2d6e41a07` (head) | Data only: re-derives GDPR rating stars from vote keys, halves unkeyed 6-10 values, deletes unreadable keyed rows; downgrade is a no-op |

## 11. External services and APIs

| Service | Used for | Where | Failure behaviour |
|---|---|---|---|
| TMDB v3 REST `https://api.themoviedb.org/3` | `/search/multi`, `/search/{tv\|movie}`, `/find/{id}`, `/genre/{type}/list`, `/tv/{id}`, `/tv/{id}/season/{n}`, `/movie/{id}` | `tmdb_client.py:13`, `:36-101`; `tmdb_sync.py:49,75,135` (hardcoded URLs there, not `TMDB_BASE_URL`) | Search degrades to `tmdb_available:false`; sync prints, counts the title as failed and moves on; failed adds stay "Loading..."; a failed genre list no longer touches genres |
| TMDB images `https://image.tmdb.org/t/p/` | Posters, loaded by the browser at a chosen width | `frontend/src/components/media/Poster.tsx:15` | Fallback tile |
| Google Fonts | Fetched once at **build** time by `next/font` | `frontend/src/app/layout.tsx:10,24-26` | Build needs network |

Auth to TMDB is the v3 key as a `?api_key=` query param (`tmdb_client.py:46`). No email, payments, queues or webhooks exist.

## 12. Configuration

| Name | Read in | Purpose | Default | Required |
|---|---|---|---|---|
| `DATABASE_URL` | `app/db/database.py:33` (also alembic via `get_database_url`, `alembic/env.py:31-35`) | Postgres URL; bare `postgresql://` is rewritten to `postgresql+psycopg2://` | none, raises `RuntimeError` | yes |
| `DATABASE_HOST` / `DATABASE_PORT` | `database.py:41-43` | Override host/port; set by compose to `db:5432` | unset / `5432` | no (docker only) |
| `TMDB_API_KEY` | `app/services/tmdb_client.py:12` | TMDB v3 key | none; search reports TMDB unavailable, sync calls fail | for any TMDB feature |
| `FRONTEND_URL` | `app/main.py:27` | The only CORS origin | `http://localhost:3000` | no |
| `NEXT_PUBLIC_API_URL` | `frontend/src/utils/api.ts:13`, `serverApiUrl.ts:15`, `frontend/Dockerfile:17-18` | API base for the browser; inlined at build | `http://localhost:8000/api` in `api.ts`; none in `serverApiUrl.ts` | effectively yes for SSR outside docker |
| `API_INTERNAL_URL` | `frontend/src/utils/serverApiUrl.ts:15` | API base for server components in docker | unset | docker only (`docker-compose.yml:84`) |
| `POSTGRES_USER` / `_PASSWORD` / `_DB` | `docker-compose.yml:22-24,32` | Create the db volume (first run only) | `postgres` / `postgres` / `tvtime` | no |
| `TVTIME_WEB_PORT` / `_API_PORT` / `_DB_PORT` | `docker-compose.yml:27,56,86` | Host side of each published port; `scripts/launch-setup.*` moves one when taken and rewrites `FRONTEND_URL`, `NEXT_PUBLIC_API_URL` or the `DATABASE_URL` port to match | `3000` / `8000` / `5432` | no |

`.env` exists locally and is gitignored (`.gitignore:18-19`); only its key names were considered, no values were read. `.env.example` sets the same names as the table except `DATABASE_HOST`, `DATABASE_PORT` and `API_INTERNAL_URL`, which compose provides. No secrets are committed in tracked files.

## 13. Build, run and test

| Task | Command | Source |
|---|---|---|
| Everything in docker | `docker compose up -d --build` (what `start.*` run) | `docker-compose.yml:1-3` |
| Stop | `stop.sh` / `stop.bat` | repo root |
| API image start | `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000` | `Dockerfile:21` |
| Dev API | `uvicorn app.main:app --reload` | `AGENTS.md` Setup, `docs/development.md` |
| Dev frontend | `npm run dev` in `frontend/` (needs `frontend/.env.local` with `NEXT_PUBLIC_API_URL`) | `frontend/package.json`, `AGENTS.md` |
| All checks | `scripts/check.sh` or `scripts/check.sh backend\|db\|frontend` | `scripts/check.sh:73-79` |
| Frontend only | `npm run typecheck`, `npm run lint` (check.sh adds `--max-warnings 0`), `npm run build` | `frontend/package.json`, `scripts/check.sh:62-71` |
| New migration | `alembic revision --autogenerate -m "..."`, then read and trim it | `AGENTS.md` |
| CI | Postgres 15 service, Python 3.12, Node 22, `pip install -r requirements.txt`, `npm ci`, `scripts/check.sh` | `.github/workflows/checks.yml` |

What `check.sh` actually does: `backend` byte-compiles `app` and `alembic` and imports `app.main` with a placeholder `DATABASE_URL` (`scripts/check.sh:31-37`); `db` runs **`alembic upgrade head`** and then `alembic check` if a db answers (`:39-55`), so running it locally migrates your real database; `frontend` typechecks, lints with zero warnings allowed and builds (`:57-72`). There are no unit or E2E tests.

**This pass:** `scripts/check.sh` passed in full against a throwaway Postgres (so the migrating db step was safe), and the fixed endpoints were exercised with curl on it (see the header). **Real TMDB calls and posters are untested**; the genre change was checked against a mocked TMDB only.

## 14. Things you must know before changing code

**Invariants (from the code and the authors):**
1. Watch caches (`is_watched`, `watched_count`, `last_watched_at`) must move with log rows. Writers today: `toggle_episode_watched`, `toggle_season_watched`, `watch_up_to_episode`, `rate_episode` (`shows_service.py`), `toggle_movie_watched`, `rate_movie` (`movies_service.py`), the importers. Reads of "how many / when" should use the logs, as recap and recent do.
2. Specials (season 0, `is_specials`, `is_special`) never count toward progress, status, next up, dashboard stats or recaps (`shows_service.py:36-42`, `:235-237`, `stats.py:15-26`, `recap_service.py:94-96`).
3. Removing a title is a soft delete (`shows_service.py:445-456`, `movies_service.py:149-163`). Lists and detail endpoints still return removed titles (the detail view offers "Add back").
4. `title == "Loading..."` is a sentinel for "added, sync pending" in four places: `library_service.py:219,243,267-268`, `useLibrary.ts:22`, `MediaModal.tsx:42`.
5. "Aired" means `air_date` is null or ≤ the **server's** today; undated episodes count as aired (`shows_service.py:36`, `:208`, `:352-360`). Backups strip `air_date`, so right after a restore every episode counts as aired until the sync runs.
6. A backup must hold all user data. A new table or column with user data goes into `export_library` (`backup_service.py:83-105`); a TMDB-derived one goes into `TMDB_METADATA_FIELDS` (`:41-44`), but only if the sync sets it again on existing rows.

**Doc and code mismatches:**
- *Fixed:* `/api/stats` now excludes specials, matching the README, `AGENTS.md` and the recap.
- *Fixed:* the export now holds reviews and genres, and Replace keeps them for titles in the file (§7.3). Backups made before the fix still lack them, so restoring one into an **empty** database (not a Replace) brings back no reviews.
- *Fixed:* `docs/notes.md` no longer describes dashboard tabs. `/api/shows/dashboard`, which fed them, is removed.
- Stale code comments: `routers/shows.py:106` and `routers/movies.py:75` say "hard-deletes if unwatched" (it never does); `movies.py:53` says "1-10 rating"; `models.py:2` says "16-table"; `layout.tsx:5` says the theme script is in `<head>` (it's in `<body>`, `:44`); `useLibrary.ts:5` mentions a title filter that doesn't exist; `background_sync_all` docstring says "every movie and show" while older docs said "active" (the code means all, removed included, `library_service.py:72-73`).

**Bugs and fragile spots (confirmed in code unless marked):**
- *Fixed:* **genres wiped by a sync.** `fetch_genres_async` still returns `{}` on error (`tmdb_client.py:61-63`), but `_apply_genres` takes names from the detail payload, uses the list only as a fallback, and leaves genres alone when it finds none (`tmdb_mapper.py:18-40`). Trade-off: a genre TMDB drops from a title entirely is never removed here.
- *Fixed:* **sync `failed` count.** `sync_single_*` return `False` on no match, non-200, network error or a failed season (`tmdb_sync.py:45-100`, `:131-148`); `background_sync_all` counts those (`library_service.py:82-100`).
- *Fixed:* **season watch added rewatches.** `watch` now skips watched and unaired episodes (`shows_service.py:363-429`). The season header counts a season as watched when every aired episode is (`frontend/src/components/seasons/SeasonAccordion.tsx:49-54`), the same set the API acts on.
- *Fixed:* **invalid show status → 500.** The service raises `ValueError` for anything outside `SHOW_STATUSES` (`shows_service.py:471-485`), which the router turns into a 400 (`shows.py:33-34`).
- **Add-to-library errors are always 500,** including its own "Invalid media type" 400 (`library_service.py:254-257`).
- *Fixed:* **restore into a fresh database broke later inserts.** Confirmed: merged explicit ids don't advance sequences. `reset_sequences` runs after every import (`backup_service.py:254-265`); a watch and a review added after restoring into an empty db now save.
- **Merge import overwrites by id.** A native backup merged (not Replace) into a library that already has rows replaces any row sharing an id with the file, even if it's a different title *(confirmed from the code shape: `db.merge` keys on the primary key, `backup_service.py:156-188`; not run against a mixed library)*. Open; the owner hasn't decided on a fix.
- **Legacy / ZIP Replace isn't atomic.** The TV Time importers commit as they go (`import_service.py:72,177,247,299,324`), so a failure partway through leaves the truncate committed and the library half-imported; the review snapshot is lost with it.
- **Title-only TMDB matching** takes the first search result when there's no TVDB/IMDb id (`tmdb_client.py:76-101`, `tmdb_sync.py:33-34`, `:104-105`), so an imported title can silently match the wrong show or movie.
- **Background sync runs blocking DB calls on the event loop** *(inferred: `background_sync*` are `async def` and use the sync SQLAlchemy session)*, so a long full sync can slow other requests.
- *Fixed:* **`useRecap` bypassed `api()`.** It now calls `api()` (`frontend/src/hooks/useRecap.ts:18-21`). The export download in `SettingsDropdown.tsx:77` still uses `fetch` directly, on purpose: it needs the raw blob and headers.
- `/health` returns the raw exception text on db failure (`app/main.py:51-52`); fine on localhost.
- `AUTO_STATUSES` and the frontend filter both still accept `'not_started'`, which the CHECK constraint forbids (`shows_service.py:89`, `useLibrary.ts:32`). Harmless leftovers.
- Review saves always add a row (`shows_service.py:552-567`), so `comments` grows with every save; readers take the newest.
- The importer's episode loop sits outside the per-show `try` (`import_service.py:109-176`), so one bad episode (for example a watched episode with no `watched_at`, which the NOT NULL `watched_at` rejects) aborts the whole import with a 500 *(inferred from the code shape; not run)*.

**Dead or unused:** the uncalled `GET /api/shows/dashboard`, `GET /api/dashboard/stats` and `POST /api/library/refresh-failed` were removed (Dec 2026), with their services, schemas and a few unused helpers and CSS classes. `Episode.tmdb_id` is never written. `List.is_public` is stored but unused by the UI *(inferred: no `is_public` in the list components read)*.

**Missing tests:** none exist. The riskiest untested logic is `_get_show_stats` / `_derive_status`, the importers, the backup restore (`backup_service.py`) and the recap's time-zone bucketing.

**Repo text aimed at AI agents:** `AGENTS.md` (imported by `CLAUDE.md`) and `frontend/AGENTS.md` are written for coding agents. They're the project's own contributor rules, not injected instructions, and this doc treats them as intent like any other doc.

## 15. Change recipes

**Add an API endpoint** (model: `watch-up-to`, `shows.py:91-96` + `shows_service.py:255-299`):
1. Request/response model in `app/schemas.py` if it takes a body (e.g. `AddListItemRequest`, `schemas.py:168-175`).
2. Logic in a service function that returns `None` for not-found, commits inside, rolls back and re-raises on `SQLAlchemyError`, and gets a docstring with the return shape and "commits inside".
3. Thin route in the router; map `None` to `HTTPException(404)`. New router file? Register it in `app/main.py:33-41`.
4. Frontend: call it with `api()` and then `notifyLibraryUpdated()` (`useEpisodeActions.ts:113-116`). Add the response type to `frontend/src/types/`.
5. Update this doc's §6 table and `docs/user-guide.md` if users see it.

**Change the schema** (model: `a3d9e1f40b7c_add_lists_custom_order_and_fk_indexes.py`):
1. Edit `app/db/models.py`.
2. `alembic revision --autogenerate -m "..."`, read and trim; backfill in the same migration when a NOT NULL column lands on existing rows (that one uses `server_default='0'` then an `UPDATE`).
3. Never edit an applied migration; data fixes go in a new revision (`b8f2d6e41a07` is the example).
4. If the column is TMDB-derived, add it to `TMDB_METADATA_FIELDS` (`backup_service.py:41-44`) only if the sync sets it again on existing rows; if it's user data, make sure `export_library` and `restore_native_backup` include its table, bump `BACKUP_FORMAT_VERSION`, and add a new sequenced table to `SEQUENCED_TABLES` (`:47-51`).
5. `scripts/check.sh db` runs `alembic check` (it also upgrades the db it points at).

**Add a page** (model: `frontend/src/app/recap/`):
1. `frontend/src/app/<name>/page.tsx`; give it metadata via a `layout.tsx` when the page is a client component (as `recap/layout.tsx` and `lists/layout.tsx` do).
2. Data in a hook under `hooks/` that listens for `library-updated` (`useRecap.ts:34-38`).
3. Link it in `components/nav/NavLinks.tsx`.
4. Logic for the numbers goes in an `app/services/*` module, not the page.
5. Check light, dark, ~390 px wide, and an empty library.

**Add a design token:** add it to `frontend/src/app/styles/variables.css` with a dark-mode value; never hardcode colours in components (`docs/design.md`).

**Add an env var:** read it in code, add it to `.env.example`, and to §12 here.

## 16. Key modules and functions

| Function | Where | What it returns / does |
|---|---|---|
| `get_database_url()` | `app/db/database.py:17-44` | URL with psycopg2 pin and docker host override; raises if unset |
| `_get_show_stats(db, ids)` | `app/services/shows_service.py:11-71` | per show: `total`, `watched`, `aired_total`, `aired_watched`, `is_rewatched`, `full_watches` (min `watched_count` over aired regular episodes, the ×N badge), `user_rating` (separate avg query) |
| `_derive_status(stats)` | `shows_service.py:92-102` | `up_to_date` / `continuing` / `not_started_yet` |
| `refresh_show_statuses` | `shows_service.py:124-145` | heals stored statuses on read; skips `stopped`; commits if changed |
| `get_show_detail` | `shows_service.py:180-233` | nested seasons/episodes, `is_aired`, newest rating per episode, `next_episode_id`, lists, review |
| `toggle_episode_watched` / `toggle_season_watched` / `watch_up_to_episode` | `shows_service.py:302-350`, `:363-429`, `:255-299` | watch writes; return `{status, is_watched, show_status}` (+ `episode_ids` for season and up-to-here) |
| `rate_episode` / `rate_movie` | `shows_service.py:501-550`, `movies_service.py:181-220` | upsert newest rating; 0 deletes; non-zero on unwatched marks watched |
| `search_local_logic` / `search_tmdb_logic` | `library_service.py:116-148`, `:160-208` | search payloads |
| `add_to_library_logic` | `library_service.py:211-263` | stub + background sync |
| `background_sync` / `background_sync_all` / `get_sync_status` | `library_service.py:11-34`, `:58-110`, `:53-55` | TMDB sync jobs and progress (failed = titles whose sync returned `False`) |
| `sync_single_show` / `sync_single_movie` | `app/services/tmdb_sync.py:15-100`, `:103-148` | id resolution, metadata, seasons/episodes; return `True` on success |
| `map_show_metadata` / `map_episode_data` / `_apply_genres` | `app/services/tmdb_mapper.py:43-61`, `:98-120`, `:32-40` | TMDB JSON → model fields; genres only replaced when the payload names some |
| `handle_tvtime_zip_import`, `import_shows`, `import_movies`, `import_lists`, `import_*ratings_csv` | `app/services/import_service.py:326-363`, `:74-177`, `:31-72`, `:179-247`, `:283-324` | importers |
| `export_library` / `restore_native_backup` / `serialize_row` | `app/services/backup_service.py:83-105`, `:156-188`, `:60-73` | backup dict (format 3) / merge it back / row → JSON, TMDB fields stripped except the special flags |
| `snapshot_extras` / `restore_extras` / `reset_sequences` | `backup_service.py:191-212`, `:215-251`, `:254-265` | Replace safeguards: keep reviews and genres by uuid; fix sequences after explicit ids |
| `get_years` / `get_year_recap` / `get_month_recap` | `app/services/recap_service.py:211-262` | recap payloads from the logs |
| `get_recently_watched` | `app/services/dashboard_service.py:75-85` | one entry per title, newest first |
| `reviewed_ids` | `app/services/reviews.py:20-38` | ids whose newest review has text |
| `api()` / `notifyLibraryUpdated()` | `frontend/src/utils/api.ts:52-78`, `:93-95` | the only browser fetch path; refresh signal |
| `useLibrary(kind)` | `frontend/src/hooks/useLibrary.ts:70-147` | items, URL-backed filters (`FILTER_RULES` `:28-38`, `SORTS` `:40-49`) |
| `useEpisodeActions` | `frontend/src/hooks/useEpisodeActions.ts:69-159` | watch/rate actions with in-place patching and undo |

Components and the other hooks are catalogued in §20.

## 17. Glossary

| Term | Meaning here |
|---|---|
| TV Time | The tracker app that shut down; source of the GDPR export and legacy JSON |
| GDPR export | ZIP of JSON (`movies`, `series`, `lists`) and CSV files from TV Time |
| Watch log | `episode_watch_log` / `movie_watch_log`, one row per sitting, the source of truth |
| Cache fields | `is_watched`, `watched_count`, `last_watched_at` on episodes/movies |
| Backfilled | Log rows created by an import (`is_backfilled=True`, `source='json_export'`) |
| `raw_key` / `source_vote_key` | Dedup keys so re-imports don't duplicate log rows / ratings |
| Specials | Season 0 or `is_special` episodes, excluded from progress |
| Aired | `air_date` null or ≤ today (server date) |
| Status | `up_to_date` (UI "Up to date"), `continuing` ("Watching"), `stopped`, `not_started_yet` ("Not started"); names in `frontend/src/utils/labels.ts` |
| Full watches | Times the whole show was watched: min `watched_count` over aired regular episodes (the ×N badge) |
| Stub / "Loading..." | A just-added title waiting for its TMDB sync |
| Soft delete | `is_removed=True`; row and history kept |
| Unmatched list entry | A list item with only `external_title`, linked later via `/match` |
| Dogear | The folded corner on a poster card when the title has a written review |

## 18. Assumptions and open questions

| # | Item | Status |
|---|---|---|
| 1 | Does a native-backup restore into a brand-new database break later inserts (sequences not advanced)? | Confirmed and fixed (`reset_sequences`) |
| 2 | Should `/api/stats` exclude specials, as the README and recap docstring say? | Done: excluded |
| 3 | Should export include `comments` and genres, so Replace + import is lossless? | Done: backup format 2 |
| 4 | Should season "watch" skip already-watched and unaired episodes, like `watch-up-to` does? | Done |
| 5 | Are `/shows/dashboard`, `/dashboard/stats` and `/library/refresh-failed` kept on purpose? | Done: no caller, removed |
| 8 | Should a merge import stop overwriting rows that share an id with the file? | Open; owner decision |
| 6 | `List.is_public` and `Show.is_followed` / `followed_at` carry TV Time data the UI doesn't use | Inferred from component greps |
| 7 | Page-level UI behaviour in §20 is carried from the previous revision; items not re-read are marked there | Partly verified |

## 19. Where to start

1. `AGENTS.md`: the project's own rules (palette, migrations, check gate, PR rules).
2. `app/db/models.py`: the whole schema in 260 lines, including the cache-field warnings.
3. `app/services/shows_service.py`: stats, status rules, every watch write. Most bugs and features touch it.
4. `app/services/library_service.py` + `app/services/tmdb_sync.py`: add, search, sync, and how background tasks are wired.
5. `frontend/src/utils/api.ts` + `frontend/src/hooks/useEpisodeActions.ts`: how the browser calls the API and refreshes.
6. `app/services/backup_service.py` + `app/services/import_service.py`: before touching anything that changes what a backup holds.
7. `scripts/check.sh`: what has to pass, and that its `db` step migrates the database it points at.

## 20. Frontend by page

Page-by-page UI notes, window events, and the component and hook catalog, kept from the previous revision's old sections 6 and 10. Frontend paths are relative to `frontend/src/`; `app/routers/...`, `docs/...` and `AGENTS.md` are from the repo root. Items re-read in this pass carry a `path:line`. Items marked *(carried over)* matched the file names and comments seen, but their exact behaviour wasn't re-traced.

### Shell (`frontend/src/app/layout.tsx`)

- Server component. Nav: logo, `SearchBar` (centre), `NavLinks`, `ThemeToggle`, `SettingsDropdown` (`layout.tsx:77-93`); `ConfirmHost` after the page (`:95`).
- Theme script runs before paint: `localStorage.theme` if `light`/`dark`, else `prefers-color-scheme`, sets `data-theme` on `<html>` (`layout.tsx:44-57`). It sits in `<body>`, despite the file header.
- `react-hot-toast` `Toaster` at bottom-centre, styled with tokens (`layout.tsx:58-73`).
- Fonts: Inter and JetBrains Mono from `next/font/google`, downloaded at build time and served by the app; Inter preloaded, mono not (`layout.tsx:22-26`). They set `--font-inter` / `--font-jetbrains-mono`, which `--font-sans` / `--font-mono` in `variables.css` use. NOTE (from the authors): don't go back to a Google Fonts `@import` in CSS; it was a render-blocking request to another host and delayed first paint by ~130-250 ms in their measurements (commit `225c6f9`).
- `template.tsx` re-mounts per navigation so the page-enter animation plays; `loading.tsx` is the skeleton; `error.tsx` the error boundary; `manifest.ts` makes it installable *(carried over)*.

### Dashboard (`frontend/src/app/page.tsx`)

- Server component; fetches `/stats` and `/dashboard/recent?limit=30` in parallel, `no-store` (`page.tsx:41-60`).
- Left column (`FitHeight`): `DashboardShowsStats`, `DashboardMoviesStats`, each a `FlipCard`. Front: total and a `HoverStackedBar` of statuses. Back: `TimeSpent`. The hidden face is `inert`; idle wobble every 6 s that stops on hover, focus, flip and reduced motion. From 960 px the page fits the viewport and `FitHeight` scales the column on short screens *(carried over)*.
- Right column: greeting with total time (watch + rewatch, rounded to days, `page.tsx:62-66`; asks you to sync when there are watches but no runtimes, `:81-82`), then `WatchShelf` → `RecentReel`: small posters on one loop over two rows, moved by a requestAnimationFrame loop, a plain grid under reduced motion *(carried over)*.
- `WatchShelf` calls `router.refresh()` on `library-updated` (`components/dashboard/WatchShelf.tsx:35-37`).
- `/api/shows/dashboard` (watching / upcoming) is gone; it had no caller and was removed.

### Shows and Movies (`app/shows/page.tsx`, `app/movies/page.tsx` → `components/library/LibraryPage.tsx`)

- Server shells around the shared client `LibraryPage` with `useLibrary('show' | 'movie')`.
- `useLibrary` loads `/{kind}s?limit=5000` once, re-fetches on `library-updated`, polls every 2 s while a title is "Loading..." (`hooks/useLibrary.ts:94-122`).
- Status tabs (`utils/labels.ts:47-48`) and their rules (`useLibrary.ts:28-38`). Shows: All, Watching (`continuing`), Up to date, Not started, Stopped, Favorites, Rewatched (`is_rewatched`). Movies: All, Watched, Watchlist, Favorites, Rewatched (`watched_count > 1`).
- Facets: genre, language, country, built from the loaded items (`useLibrary.ts:124-126`).
- Sorts: Recent activity (default, `last_activity_at` from the API), A–Z, Newest first, Oldest first (`useLibrary.ts:40-49`).
- Filters and sort live in the URL (`?status=&genre=&lang=&country=&sort=`) via `history.replaceState` (`useLibrary.ts:63-68`), so refresh and Back keep them. No title filter on purpose: the nav search covers it. The open title is `?open=<id>` as a pushed history entry, so Back closes the modal (`LibraryPage.tsx:36`).
- Infinite scroll: 50 cards at a time via `IntersectionObserver` (`LibraryPage.tsx:24`, `:85-86`).
- Empty result shows what's filtered with a Clear filters button; the header shows "x of y" *(carried over)*.

### Title details (`components/media/MediaModal.tsx`)

- Fetches `/{type}s/{id}`; while the title is "Loading..." polls every 1 s, 15 tries, then shows an error pointing at Sync library (`MediaModal.tsx:40-42`, `:112-140`).
- Left panel `MediaDetailsHeader`: poster (from 1024 px; smaller screens get a mini poster in the heading), `RatingCard` (movies: stars with a word from `RATING_WORDS`, `utils/labels.ts:30`; shows: average with a 1-5 histogram of episode ratings), actions (Next up, Mark watched / Watched ×N, Favorite, Add to list, a status pill that toggles Stopped, Remove with confirm then Undo), fact chips, overview, "View on TMDB", review box (Escape cancels) *(carried over)*.
- A removed title opens a short view with Add back to library, which calls `/restore` (`MediaModal.tsx:152`).
- Right panel (shows): `SeasonList` → `SeasonAccordion` → `EpisodeRow`.
- Back / forward: optional `sequence: TitleRef[]` and `onNavigate` (`MediaModal.tsx:35-36`, `:50-55`, `:79-80`). ‹ › sit outside the card (under it below 600 px) and ← → step, except in fields, ratings, menus and listboxes (`KEEP_ARROWS`, `:48`). Unsaved review text asks first. Callers: `LibraryPage` (filtered grid), Lists page and `ListModal`, `WatchShelf`, `PosterWall`. Search opens titles without a sequence *(callers carried over)*.

### Seasons and episodes (`components/seasons/*`, `hooks/useEpisodeActions.ts`)

- Specials season sorts to the bottom. Headers show watched/total and a bulk toggle; a season with no episodes reads "Not aired yet"; a thin bar shows the watched share (blue watching, green done, red stopped) *(carried over)*.
- Watched episode or fully watched season → `chooseAction` Unwatch / Log rewatch (`useEpisodeActions.ts:58-67`). "Fully watched" means every aired episode is watched, or every episode when none has aired (`SeasonAccordion.tsx:49-54`). A partly watched season sends `watch`, which marks only its aired, unwatched episodes; the API returns the `episode_ids` it changed and only those are patched (`useEpisodeActions.ts:97-107`).
- "Up to here" calls `watch-up-to`; the toast says how many were marked (`useEpisodeActions.ts:110-121`).
- Rating an unwatched episode marks it watched and offers Undo, which restores the old rating and unwatches (`useEpisodeActions.ts:127-156`).
- After each action the open show is patched in place and `next_episode_id` re-fetched (`useEpisodeActions.ts:71-78`).
- Unaired episodes are dimmed, read "Airs Jan 7" and can't be marked watched from the row *(carried over)*.

### Search (`components/search/*`)

- 250 ms debounce; local and TMDB searches in parallel, the previous query aborted (`SearchBar.tsx:36`, `:76-92`). Library matches under "In your library", TMDB under "From TMDB", a note when TMDB is unavailable.
- ARIA combobox: arrows move, Enter opens, Escape closes or clears *(carried over)*.
- In library → `MediaModal`; not in library → `SearchPreviewModal` with Add, which posts `/library/add` (`SearchBar.tsx:117`) and then opens the full modal.

### Lists (`app/lists/page.tsx`, `components/lists/*`, `hooks/useLists.ts`)

- Each list is a `ListRow` preview (the API returns the first 10 items plus `total_items`, `app/routers/lists.py:44`, `:83-92`). The name opens `ListModal`.
- `ListModal`: browse, reorder (drag, `@dnd-kit`, `/lists/{id}/items/reorder`) and edit ("Remove titles": confirm, remove, Undo restores at the same `custom_order`). Rename and Delete live in its ⋯ menu; the page owns `ListFormDialog` and the delete confirm *(carried over)*. List order uses `/lists/reorder` (`useLists.ts:111-112`).
- Unmatched entries open `MatchPicker`: search TMDB, add the pick to the library, then `PATCH .../match`.
- `AddToListMenu` in the title modal and search preview; adding a title that isn't in the library adds it there too (`docs/notes.md` "decided").

### Recap (`app/recap/page.tsx`, `components/recap/*`, `hooks/useRecap.ts`)

- Sends the browser's IANA zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`, `useRecap.ts:15`) as `?tz=`; refetches on `library-updated` (`useRecap.ts:34-38`). Requests go through `api()` (`useRecap.ts:18-21`).
- `RecapStatTiles` (hours, episodes, shows, movies, rewatches), `MonthlyChart` (pick a month), `MonthTable` (same data as a table), `PosterWall` (titles by month).

### Settings (`components/settings/SettingsDropdown.tsx`)

- Export: `GET /api/export` downloaded through a temporary link *(carried over)*.
- Import: `.json` / `.zip`, then Merge or Replace library… (second confirm for Replace, which says reviews and genres are kept when the file has none), posts `file` + `reset_db`, reloads (`SettingsDropdown.tsx:34-65`). Replace while a sync runs gets a 409, shown as the error toast.
- Sync library: `POST /library/sync-all`; the menu shows "x / y synced" from `useSyncStatus` (2 s poll, `hooks/useSyncStatus.ts:20`) and a toast at the end.

### Theme (`components/ui/ThemeToggle.tsx`, `app/styles/variables.css`)

Light / Dark / System. Light and Dark persist in `localStorage.theme`; System removes it and follows `prefers-color-scheme`. All colours are tokens that switch on `data-theme`. Black and white is the base palette; pastels are for small accents only (`AGENTS.md`, `docs/design.md`).

### Window events

| Event | Fired by | Listened by |
|---|---|---|
| `library-updated` | `notifyLibraryUpdated()` after any mutation (`utils/api.ts:93-95`) | `useLibrary.ts:110`, `useLists.ts:83`, `useRecap.ts:36`, `ListModal.tsx:99`, `WatchShelf.tsx:36` |

The `show-rating-updated` and `open-search` events in the previous revision no longer exist (grep of `frontend/src`).

### Component catalog

| Component | File | Purpose |
|---|---|---|
| `MediaCard` | `components/media/MediaCard.tsx` | Poster card: status badge, favorite, ×N, review dogear |
| `Poster`, `FadeImage`, `PosterTile` | `components/media/` | TMDB poster at a width with a fallback tile (`Poster.tsx:15`); fade-in image; compact poster + caption |
| `StatusBadge` / `BadgeLegend` | `components/media/StatusBadge.tsx` | Card status icons and their legend |
| `MediaModal`, `MediaDetailsHeader`, `RatingCard`, `RatingStars`, `TmdbLink` | `components/media/` | Detail view pieces |
| `SeasonList`, `SeasonAccordion`, `EpisodeRow`, `WatchToggle` | `components/seasons/` | Season and episode UI |
| `LibraryPage` | `components/library/LibraryPage.tsx` | Shared Shows / Movies page |
| `SearchBar`, `SearchResultsDropdown`, `SearchPreviewModal` | `components/search/` | Global search |
| `ListRow`, `ListModal`, `ListFormDialog`, `MatchPicker`, `AddToListMenu` | `components/lists/` | Lists |
| `WatchShelf`, `RecentReel`, `FlipCard`, `TimeSpent`, `FitHeight`, `DashboardShowsStats`, `DashboardMoviesStats`, `HoverStackedBar` | `components/dashboard/` | Dashboard |
| `RecapStatTiles`, `MonthlyChart`, `MonthTable`, `PosterWall` | `components/recap/` | Recap |
| `SettingsDropdown`, `SettingsMenuItem` | `components/settings/` | Settings menu |
| `NavLinks`, `RouteProgress` | `components/nav/` | Nav links with sliding pill; progress bar between pages |
| `Skeletons` | `components/skeletons/Skeletons.tsx` | Loading placeholders |
| `Dialog` | `components/ui/Dialog.tsx` | Base of every modal: portal, Escape stack, focus trap, scroll lock, return focus, `outside` slot |
| `ConfirmHost` / `confirmAction` / `chooseAction` | `components/ui/ConfirmDialog.tsx` | Promise-based confirm and pick-one dialogs |
| `undoToast` | `components/ui/undoToast.tsx` | Toast with Undo |
| `MenuButton`, `Dropdown` | `components/ui/` | Popover menu with keys; value picker on top of it |
| `FitRow` | `components/ui/FitRow.tsx` | Row that fits its children to the width *(inferred from name; not in the previous revision)* |
| `ThemeToggle` | `components/ui/ThemeToggle.tsx` | Light / Dark / System |

### Hooks

| Hook | File | Returns / does |
|---|---|---|
| `useLibrary(kind)` | `hooks/useLibrary.ts:70-147` | `{loading, error, total, filtered, filters, setFilter, clearFilters, isFiltered, statusTabs, allGenres, allLanguages, allCountries}` |
| `useEpisodeActions(showId, setDetails)` | `hooks/useEpisodeActions.ts:69-159` | `{toggleEpisode, toggleSeason, watchUpTo, rateEpisode}` |
| `useLists()` | `hooks/useLists.ts` | list data and every list mutation (create, rename, delete, reorder, add, remove, restore, match) |
| `useRecap()` | `hooks/useRecap.ts` | years, year and month fetches with the browser zone |
| `useSyncStatus()` | `hooks/useSyncStatus.ts` | sync progress polling, start, toast at the end |
| `useMenuKeys`, `useModalTarget`, `usePresence`, `useReducedMotion` | `hooks/` | menu keys; keep modal content while it animates out; delay unmount for exit animations; live reduced-motion flag |
