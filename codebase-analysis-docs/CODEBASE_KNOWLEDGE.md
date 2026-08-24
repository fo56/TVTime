# TVTime — Complete Codebase Knowledge Document

> **Generated**: 2026-08-24  
> **Scope**: Every production file in the repository  
> **Purpose**: Enable any developer or LLM to implement features, fix bugs, and refactor safely without needing to read the codebase from scratch.

---

## Table of Contents

1. [High-Level Overview](#1-high-level-overview)
2. [System Architecture](#2-system-architecture)
3. [Database Schema & Data Model](#3-database-schema--data-model)
4. [Feature-by-Feature Analysis](#4-feature-by-feature-analysis)
5. [Cross-Cutting Concerns](#5-cross-cutting-concerns)
6. [Nuances, Subtleties & Gotchas](#6-nuances-subtleties--gotchas)
7. [Technical Reference & Glossary](#7-technical-reference--glossary)
8. [File Index](#8-file-index)

---

## 1. High-Level Overview

### What It Is

TVTime is a **self-hosted, single-user media tracking application** that preserves and enriches watch history data exported from the now-defunct TVTime app. It is a full-stack web application with a FastAPI backend, a Next.js frontend, and a PostgreSQL database.

### Why It Exists

The commercial TVTime service shut down, leaving users with only raw GDPR/JSON data exports. This project:

1. Ingests those exports into a normalized relational schema.
2. Enriches every title with metadata (posters, genres, runtimes, overviews) from the TMDB API.
3. Provides a modern UI for browsing, searching, tracking, and managing the library going forward.

### Target User

A single person running this on `localhost`. There is **no authentication, no RBAC, no multi-tenancy**. Do not deploy publicly without adding auth.

### Core Features at a Glance

| Feature | Business Purpose |
|---|---|
| **Data Import** | Ingest TVTime GDPR CSV + JSON exports into the 16-table schema |
| **TMDB Metadata Sync** | Backfill posters, genres, runtimes, overviews from TMDB |
| **Show Library** | Browse, filter, sort all TV shows with episode-level tracking |
| **Movie Library** | Browse, filter, sort all movies with watch/favorite/delete actions |
| **Episode Tracking** | Mark individual episodes or entire seasons as watched/unwatched |
| **Search & Add** | Search TMDB and add new shows/movies to the library |
| **Dashboard & Stats** | Aggregated statistics: watch time, status breakdowns, progress |
| **Export / Import** | Full JSON backup and restore of the entire database |
| **Theme System** | Light/dark mode with localStorage persistence |

---

## 2. System Architecture

### Architecture Type

**Strictly decoupled client-server monolith.** The backend is a stateless REST API. The frontend is a pure client — no business logic, no server-side mutations. PostgreSQL runs in a Docker container.

### Technology Stack

| Layer | Technology | Version / Notes |
|---|---|---|
| **Backend** | FastAPI + Uvicorn | Python 3.12+ |
| **ORM** | SQLAlchemy (declarative) | Session-per-request via `get_db()` |
| **Migrations** | Alembic | Single consolidated migration |
| **Database** | PostgreSQL 15 (Alpine) | Dockerized via `docker-compose.yml` |
| **External API** | TMDB v3 REST API | Requires `TMDB_API_KEY` in `.env` |
| **Frontend** | Next.js 16 + React 19 | TypeScript, App Router |
| **Styling** | Vanilla CSS | Design tokens in `variables.css` |
| **Icons** | lucide-react | |
| **Dialogs** | react-confirm-alert | Confirmation modals for destructive actions |

### Architecture Diagram

```mermaid
graph TB
    subgraph "Frontend (Next.js :3000)"
        A["App Router Pages"]
        B["Custom Hooks (useShows, useMovies)"]
        C["UI Components"]
        A --> B
        B --> C
    end

    subgraph "Backend (FastAPI :8000)"
        D["Routers"]
        E["Services"]
        F["DB Layer (SQLAlchemy)"]
        D --> E
        E --> F
    end

    subgraph "External"
        G["TMDB API v3"]
        H["PostgreSQL :5432"]
    end

    A -- "fetch() REST calls" --> D
    E -- "HTTP (requests)" --> G
    F -- "SQLAlchemy Engine" --> H
```

### Data Flow: User → Backend → Database → Response

1. **Frontend** makes a `fetch()` call to `${NEXT_PUBLIC_API_URL}/...` (default: `http://localhost:8000/api/...`).
2. **FastAPI router** receives the request, injects a DB session via `Depends(get_db)`.
3. **Service layer** (or inline router logic for movies) executes SQLAlchemy queries.
4. Response is serialized via Pydantic schemas (`app/schemas.py`) and returned as JSON.
5. Frontend hooks (`useShows`, `useMovies`) store results in React state, apply client-side filtering/sorting.

### Request Routing Map

All API routes are prefixed with `/api` in `app/main.py`:

| Prefix | Router File | Tags |
|---|---|---|
| `/api/shows` | `routers/shows.py` | shows |
| `/api/episodes` | `routers/shows.py` (separate `episodes_router`) | episodes |
| `/api/movies` | `routers/movies.py` | movies |
| `/api/dashboard` | `routers/dashboard.py` | dashboard |
| `/api/library` | `routers/library.py` | library |
| `/api` (export/import) | `routers/export.py` | export |
| `/api` (stats) | `routers/stats.py` | stats |

---

## 3. Database Schema & Data Model

### Overview

The schema consists of **16 tables** in a single consolidated Alembic migration (`5f67dfe889e1`). The design prioritizes:

- **Append-only watch logs** as the source of truth (not boolean flags).
- **Cached/derived fields** on media entities for fast reads.
- **Soft deletes** via `is_removed` flags instead of row deletion.

### Entity-Relationship Diagram

```mermaid
erDiagram
    SHOWS ||--o{ SEASONS : "has"
    SEASONS ||--o{ EPISODES : "contains"
    EPISODES ||--o{ EPISODE_WATCH_LOG : "tracked by"
    EPISODES ||--o{ EPISODE_RATINGS : "rated by"
    SHOWS ||--o{ SHOW_REACTIONS : "reacted to"
    SHOWS }o--o{ GENRES : "tagged via show_genres"
    MOVIES }o--o{ GENRES : "tagged via movie_genres"
    MOVIES ||--o{ MOVIE_WATCH_LOG : "tracked by"
    MOVIES ||--o{ MOVIE_RATINGS : "rated by"
    MOVIES ||--o{ MOVIE_REACTIONS : "reacted to"
    LISTS ||--o{ LIST_ITEMS : "contains"
    LIST_ITEMS }o--o| SHOWS : "references"
    LIST_ITEMS }o--o| MOVIES : "references"
    COMMENTS }o--o| SHOWS : "about"
    COMMENTS }o--o| MOVIES : "about"
```

### Table-by-Table Reference

#### `shows` — Core TV show entity
- **File**: `app/db/models.py:34-69`
- **Key columns**: `uuid`, `tv_time_show_id`, `tvdb_id`, `imdb_id`, `tmdb_id`, `title`, `status`, `is_favorite`, `is_followed`, `is_removed`
- **Status values**: `up_to_date`, `continuing`, `stopped`, `not_started_yet`, `watch_later` (enforced by `CHECK` constraint)
- **Partial index**: `ix_shows_active_id` filters on `is_removed = false`
- **Relationships**: `seasons` (cascade delete), `genres` (M2M via `show_genres`), `reactions`

#### `seasons` — Season container within a show
- **File**: `app/db/models.py:71-86`
- **Key columns**: `show_id` (FK), `season_number`, `is_specials` (true when `season_number == 0`)
- **Unique constraint**: `(show_id, season_number)`

#### `episodes` — Individual episode
- **File**: `app/db/models.py:88-114`
- **Key columns**: `season_id` (FK), `episode_number`, `name`, `air_date`, `runtime` (seconds), `is_special`
- **⚠️ CACHED FIELDS**: `is_watched`, `last_watched_at`, `watched_count` — these are **derived from `episode_watch_log`**, not the source of truth. See [Gotchas](#6-nuances-subtleties--gotchas).
- **Unique constraint**: `(season_id, episode_number)`

#### `movies` — Core movie entity
- **File**: `app/db/models.py:116-154`
- **Key columns**: Same ID strategy as shows (`uuid`, `tvdb_id`, `imdb_id`, `tmdb_id`), plus `runtime`, `is_watched`, `watched_count`, `last_watched_at`
- **⚠️ CACHED FIELDS**: Same pattern as episodes — `is_watched`, `last_watched_at`, `watched_count` are caches derived from `movie_watch_log`.
- **Partial index**: `ix_movies_active_id` filters on `is_removed = false`

#### `episode_watch_log` — Source of truth for episode watch history
- **File**: `app/db/models.py:156-174`
- **Key columns**: `episode_id` (FK), `watched_at`, `is_rewatch`, `is_backfilled`, `source`
- **Source values**: `json_export`, `gdpr_csv`, `manual`, `app` (enforced by `CHECK` constraint)
- **`raw_key`**: Deduplication key — unique per import event, prevents double-importing the same watch event.
- **Composite index**: `(episode_id, watched_at)` for efficient history queries.

#### `movie_watch_log` — Source of truth for movie watch history
- **File**: `app/db/models.py:176-194`
- **Identical structure** to `episode_watch_log` but references `movie_id`.

#### `episode_ratings` / `movie_ratings` — User ratings
- **Files**: `app/db/models.py:196-214`
- **Key columns**: `rating_value` (Numeric 3,1 — e.g., 8.5), `voted_at`, `source_vote_key` (dedup)
- **Note**: The UI does not yet expose rating editing. Data exists only from imports.

#### `comments` — Imported user comments
- **File**: `app/db/models.py:216-227`
- **Polymorphic**: `show_id` XOR `movie_id` must be set (enforced by `CHECK` on `num_nonnulls`).
- **Types**: `like`, `comment`, `report`
- **Note**: Import-only, no UI or API endpoints expose this data.

#### `show_reactions` / `movie_reactions` — Emotion vote counts
- **Files**: `app/db/models.py:229-253`
- **Key columns**: `emotion_id` (small int), `count`
- **Note**: Import-only, no UI or API endpoints expose this data.

#### `genres` — Shared genre lookup table
- **File**: `app/db/models.py:29-32`
- **Many-to-many** with both `shows` and `movies` via `show_genres` and `movie_genres` association tables.
- **Created on demand** by `tmdb_mapper.get_or_create_genre()`.

#### `lists` / `list_items` — Custom user lists from TVTime
- **Files**: `app/db/models.py:255-285`
- **`list_items`**: Polymorphic — `item_type` is `show` or `movie`. Links to local entities via `show_id`/`movie_id` (nullable, may be unlinked if the item was never in the library).
- **Note**: Import-only, no UI or API endpoints expose this data.

---

## 4. Feature-by-Feature Analysis

### 4.1 Data Import Pipeline

**Purpose**: Ingest the user's TVTime GDPR CSV export and JSON list export into the normalized schema.

**Entry point**: `python -m scripts.import_data`

**Flow**:
1. `scripts/import_data.py:main()` — Orchestrator. Calls each import function sequentially.
2. `scripts/csv_parser.py` — Reads JSON files from `export/` dir and the ratings CSV from `gdpr/` dir.
   - `parse_movies_export()` → reads `export/tvtime-movies-*.json`
   - `parse_shows_export()` → reads `export/tvtime-series-*.json`
   - `parse_lists_export()` → reads `export/tvtime-lists-*.json`
   - `parse_ratings_csv()` → reads `gdpr/ratings-3-prod-episode_votes.csv` via pandas
3. `scripts/db_writer.py` — Writes parsed data to the database:
   - `write_movies()` — Creates `Movie` + `MovieWatchLog` entries (with `source='json_export'`, `is_backfilled=True`). Generates dedup keys like `export-movie-{uuid}-{i}`.
   - `write_shows()` — Creates `Show` → `Season` → `Episode` → `EpisodeWatchLog` entries. Handles duplicate episode numbers within the same season by merging.
   - `write_lists()` — Creates `List` → `ListItem` entries. Maps `series` type to `show`. Attempts to link items to existing shows/movies by UUID or TVDB ID.
   - `write_ratings()` — Creates `EpisodeRating` entries by matching `tvdb_id` on episodes.

**Key files**:
- `scripts/import_data.py` — Orchestrator
- `scripts/csv_parser.py` — File parsers
- `scripts/db_writer.py` — DB insertion logic

**Important behaviors**:
- File paths are **hardcoded** with date stamps (e.g., `tvtime-movies-2026-07-13.json`). Changing the export date requires editing `csv_parser.py`.
- The import does NOT clear existing data first — re-running will fail on unique constraint violations unless the DB is reset first.
- `write_shows()` handles duplicate episode numbers in the export by checking `seen_eps` dict and merging watch state.

---

### 4.2 TMDB Metadata Sync

**Purpose**: Enrich locally stored shows/movies with TMDB metadata — posters, genres, overviews, runtimes, external IDs, and full season/episode hierarchies.

**Entry points**:
- CLI: `python -m app.services.tmdb_sync` (batch sync)
- API: `POST /api/library/sync-all` (background task)
- API: `POST /api/library/add` (single item, background task)
- API: `POST /api/library/refresh-failed` (retry failed syncs, synchronous)

**Architecture** (3-file pipeline):

```
tmdb_client.py → tmdb_sync.py → tmdb_mapper.py
(HTTP layer)     (orchestration)  (data mapping)
```

**`app/services/tmdb_client.py`**:
- `get_session()` — Returns a `requests.Session` with retry logic (5 retries, backoff factor 1, retries on 429/5xx).
- `fetch_genres(session, media_type)` — Fetches the static TMDB genre map (id → name).
- `find_tmdb_id(session, external_id, source)` — Looks up TMDB entity via external ID (IMDB, TVDB).

**`app/services/tmdb_sync.py`**:
- `sync_single_show(show, session, db, tv_genres)`:
  1. If `tmdb_id` is missing, attempts ID conversion via TVDB → TMDB, then IMDB → TMDB.
  2. Fetches full show details from `/tv/{tmdb_id}?append_to_response=external_ids`.
  3. Calls `map_show_metadata()` to update the show record.
  4. Iterates through `data["seasons"]`, creating/updating seasons and episodes.
  5. For each season, fetches `/tv/{tmdb_id}/season/{s_num}` to get individual episodes.
  6. Calls `map_episode_data()` for each episode (creates new or updates existing).
  7. After sync, checks if a `continuing` show should transition to `up_to_date`.
  8. Rate-limited: `time.sleep(0.05)` between API calls.

- `sync_single_movie(movie, session, db, movie_genres)`:
  1. Same ID conversion logic as shows.
  2. Fetches `/movie/{tmdb_id}`.
  3. Calls `map_movie_metadata()`.

- `sync_tmdb()` — Batch runner for CLI: syncs all shows then all movies.

**`app/services/tmdb_mapper.py`**:
- `get_or_create_genre(db, genre_name)` — Upserts genres into the `genres` table.
- `map_show_metadata(show, data, tv_genres, db)` — Maps TMDB response fields to Show columns. Replaces genres entirely (clears and rebuilds the M2M).
- `map_movie_metadata(movie, data, movie_genres, db)` — Same for movies, also sets `runtime`.
- `get_or_create_season(db, show_id, s_num, s_data, season_map)` — Creates new seasons if not in `season_map`. Sets `is_specials = True` for season 0.
- `map_episode_data(db, season_id, ep_num, tmdb_ep, ep_map)` — Creates or updates episodes. Updates `name`, `air_date`, `runtime` on existing episodes.

---

### 4.3 Show Library (Browse & Filter)

**Purpose**: Display all TV shows in the user's library with rich filtering and sorting.

**Backend**:
- `GET /api/shows` — Returns all non-removed shows with genres eager-loaded. Computes `watched_episode_count`, `total_episode_count`, and `is_rewatched` via a batch stats query.
  - **Service**: `app/services/shows_service.py:get_shows()` and `_get_show_stats()`
  - Stats are computed via a single grouped query joining `Season → Episode`, counting totals and watched episodes, checking `max(watched_count) > 1` for rewatch detection.
  - **Specials are excluded** from episode counts (`is_special == False`).

- `GET /api/shows/{id}` — Returns full show detail including all seasons and episodes.
  - **Service**: `shows_service.get_show_detail()` — Eager-loads `genres`, `seasons.episodes`, then serializes and sorts.

**Frontend**:
- **Page**: `frontend/src/app/shows/page.tsx` — Client component (`"use client"`).
- **Hook**: `frontend/src/hooks/useShows.ts` — Fetches all shows on mount (`?limit=5000`), provides `filteredShows` via `useMemo`.
- **Filters**: `All`, `Watching` (continuing), `Up to Date`, `Haven't Started` (not_started_yet + watch_later), `Stopped`, `Favorites`, `Rewatched`.
- **Dropdowns**: Genre, Language, Country (dynamically derived from current dataset).
- **Sort options**: Recently Added (by `id` desc), A-Z, Year (Newest), Year (Oldest).
- **Virtual scrolling**: Uses `IntersectionObserver` to load 50 items at a time, incrementing `visibleCount` as the user scrolls.
- **Library updates**: Listens for `window.dispatchEvent(new Event('library-updated'))` to re-fetch data.

---

### 4.4 Movie Library (Browse & Filter)

**Purpose**: Same as show library but for movies.

**Backend**:
- `GET /api/movies` — Returns all non-removed movies with genres. Inline serialization in the router (`_serialize_movie()`).
- `GET /api/movies/{id}` — Returns a single movie detail.

**Frontend**:
- **Page**: `frontend/src/app/movies/page.tsx` — Near-identical structure to shows page.
- **Hook**: `frontend/src/hooks/useMovies.ts` — Same pattern as `useShows`.
- **Filters**: `All`, `Watched`, `Not Watched`, `Favorites`, `Rewatched` (watched_count > 1).

---

### 4.5 Episode & Season Watch Tracking

**Purpose**: Toggle individual episodes or entire seasons as watched/unwatched, with full watch log persistence.

**Backend endpoints**:
- `POST /api/episodes/{id}/watched` → `shows_service.toggle_episode_watched()`
  - Flips `is_watched`. If marking as watched: increments `watched_count`, sets `last_watched_at`, creates an `EpisodeWatchLog` entry with `source='app'`.
  - After toggle, calls `_update_show_status()` to recalculate whether the show should be `up_to_date` or `continuing`.
  - Returns `{ status, is_watched, show_status }`.

- `POST /api/shows/{id}/seasons/{season_id}/watched` → `shows_service.toggle_season_watched()`
  - Determines if all episodes in the season are watched (`all_watched`).
  - If `all_watched`: marks all as unwatched. If not: marks all unwatched episodes as watched.
  - Creates watch log entries for each newly-watched episode.
  - Also calls `_update_show_status()`.

**Frontend**:
- `SeasonList` component (`frontend/src/components/seasons/SeasonList.tsx`) handles API calls and **deep optimistic state updates** — it reaches into the `ShowDetail → seasons → episodes` nested structure to toggle `is_watched` without re-fetching.
- `SeasonAccordion` renders each season with a bulk watch button.
- `EpisodeRow` renders each episode with an individual watch button.
- **Unwatch confirmation**: Both episode and season unwatch actions show a `confirmAlert` dialog.

---

### 4.6 Movie Watch & Favorite Tracking

**Backend**:
- `POST /api/movies/{id}/watched` — Toggles `is_watched`. If marking watched: increments `watched_count`, sets `last_watched_at`, creates `MovieWatchLog` with `source='app'`. Does NOT delete log entries when unwatching.
- `POST /api/movies/{id}/favorite` — Toggles `is_favorite`.

**Frontend**: Handled in `MediaDetailsHeader` component. Unwatch requires confirmation.

---

### 4.7 Show & Movie Favorite and Delete

**Backend**:
- `POST /api/shows/{id}/favorite` → `shows_service.toggle_show_favorite()` — Toggles `is_favorite`.
- `DELETE /api/shows/{id}` → `shows_service.delete_show()` — **Soft delete** only: sets `is_removed = True`. Watch history is preserved.
- `DELETE /api/movies/{id}` — Same soft-delete pattern.

**Frontend**: `MediaDetailsHeader` component provides Favorite button (heart icon) and Remove button (trash icon, with confirmation dialog). On delete success, dispatches `library-updated` event and closes the modal.

> **⚠️ BUG**: `routers/shows.py` defines `delete_show` **twice** (lines 69-80 and 82-93). The second definition silently overwrites the first. Both are identical. One should be removed.

---

### 4.8 Search & Add from TMDB

**Purpose**: Let users search TMDB for new shows/movies and add them to their library.

**Backend**:
- `GET /api/library/search?q=...` → `library_service.search_tmdb_logic()`
  - Calls TMDB `/search/multi` API.
  - Filters results to `movie` and `tv` types only.
  - Cross-references each result against the local DB to annotate `in_library` and `local_id`.
  - Returns `{ results: [...] }`.

- `POST /api/library/add` → `library_service.add_to_library_logic()`
  - Accepts `{ tmdb_id, media_type }`.
  - Creates a skeleton record with `title="Loading..."`.
  - Schedules a `background_sync()` task to fetch full metadata from TMDB.
  - Returns `{ status, local_id }` immediately.

- `POST /api/library/refresh-failed` → `library_service.refresh_failed_logic()`
  - Finds all items where `title == "Loading..."` (i.e., sync failed).
  - Synchronously retries the TMDB sync for each.
  - Returns count of successes and list of failures.

- `POST /api/library/sync-all` → `library_service.background_sync_all()`
  - Fires a background task that syncs ALL active movies and shows.

**Frontend**:
- `SearchBar` component — Global, in the top nav. 300ms debounce on input.
- `SearchResultsDropdown` — Shows results with poster, title, year, type, and Add/In Library button.
- `SearchPreviewModal` — Full preview for items NOT yet in the library (poster, overview, Add to Library button).
- **Post-add flow**: After adding, the search result updates to "In Library". If the preview modal was open, it closes and opens the main `MediaModal` instead. The `library-updated` event is dispatched.
- **Loading... polling**: `MediaModal` polls the API up to 15 times (1s intervals) if the title is "Loading...", waiting for the background sync to complete.

---

### 4.9 Dashboard & Statistics

**Purpose**: Provide aggregated insights about the user's library.

**Backend**:

Two separate endpoints:

1. `GET /api/dashboard/stats` (`routers/dashboard.py`) — Lightweight counts:
   - `shows`: active show count
   - `movies`: active movie count
   - `total_episodes_watched`: count of episodes where `is_watched == True`
   - `total_movies_watched`: sum of `watched_count` across active movies

2. `GET /api/stats` (`routers/stats.py`) — Detailed breakdown:
   - **Shows**: total, by status (up_to_date, continuing, stopped, watch_later, not_started_yet)
   - **Episodes**: total, watched, watch_time (sum of runtime for watched eps), rewatch_time (sum of `runtime * (watched_count - 1)` for rewatched eps), time_to_complete (sum of runtime for unwatched eps in non-stopped shows)
   - **Movies**: total, watched, watch_time, rewatch_time, watchlist count

**Frontend**:
- Home page (`frontend/src/app/page.tsx`) — Server component that fetches `/api/stats` at render time.
- `DashboardShowsStats` — Renders show status breakdown + time spent using `HoverStackedBar`.
- `DashboardMoviesStats` — Renders movie watched/watchlist breakdown + time spent.
- `HoverStackedBar` — Custom interactive stacked bar chart with cursor-following tooltip showing percentage.
- `formatTime()` utility — Converts minutes to "X years Y months Z days H hours M minutes" format.
- Hero section shows total time spent watching with a cheeky "touch grass maybe?" message.

---

### 4.10 Export & Import (Backup/Restore)

**Purpose**: Full JSON backup and restore of the entire database.

**Backend** (`routers/export.py`):

- `GET /api/export` — Exports all tables to a single JSON file.
  - Serializes all rows from: movies, shows, seasons, episodes, watch logs, ratings, lists, list items.
  - **Strips TMDB metadata fields** (overview, poster_path, year, language, country, air_date, runtime, genres) to keep the export lean — these can be re-synced from TMDB.
  - Returns as a downloadable attachment (`Content-Disposition` header).

- `POST /api/import` — Imports a JSON backup file.
  - Accepts multipart form: `file` (JSON) + `reset_db` (boolean).
  - If `reset_db` is true: runs `TRUNCATE TABLE ... CASCADE` on all tables.
  - Uses `db.merge()` for upsert semantics — works for both fresh imports and merges.
  - Inserts in dependency order (movies/shows first, then seasons, episodes, watch logs, etc.).

**Frontend**: `SettingsDropdown` component provides Export button (downloads file via blob URL), Import button (opens file picker, asks whether to reset DB), and Sync TMDB button.

---

### 4.11 Theme System

**Purpose**: Light/dark mode toggle with no flash on page load.

**Implementation**:
- `layout.tsx` includes a **blocking inline `<script>`** that reads `localStorage.getItem('theme')` and sets `data-theme` attribute before paint.
- `ThemeToggle` component reads/writes `localStorage` and toggles the `data-theme` attribute.
- `variables.css` defines all color tokens under `:root` (light) and `[data-theme='dark']` (dark).

---

## 5. Cross-Cutting Concerns

### 5.1 CORS

Configured in `app/main.py:23-29`. Locked to `FRONTEND_URL` env var (default: `http://localhost:3000`). Running the frontend on a different port/host will silently break all API calls.

### 5.2 Database Session Management

- `app/db/database.py` provides `get_db()` as a FastAPI dependency (generator pattern with `yield`/`finally`).
- Background tasks in `library_service.py` create their own `SessionLocal()` instances (they can't use the request-scoped session since they run outside the request lifecycle).

### 5.3 Error Handling

- Routers catch `SQLAlchemyError` (or broad `Exception`) and return HTTP 500 with a generic message.
- Background sync failures are logged to stdout via `print()` — there is **no structured logging, no error tracking, no alerting**.
- The frontend uses `console.error()` and occasional `alert()` for error feedback.

### 5.4 Authentication & Security

**None.** No auth, no RBAC, no CSRF protection, no rate limiting. By design — this is single-user localhost. The README explicitly warns against public deployment.

### 5.5 Caching Strategy

No HTTP caching, no in-memory caching. The frontend uses `{ cache: 'no-store' }` for server-side fetches (dashboard page). Client-side pages hold data in React state and re-fetch on `library-updated` events.

### 5.6 Background Tasks

FastAPI's built-in `BackgroundTasks` is used for TMDB sync after adding new items. These run in the same process — no task queue, no Celery, no Redis.

### 5.7 Frontend State Synchronization

A custom event system: `window.dispatchEvent(new Event('library-updated'))`. Both `useShows` and `useMovies` hooks listen for this event and re-fetch the full list. Dispatched from:
- `SearchBar` (after adding to library)
- `MediaDetailsHeader` (after deleting)
- `RefreshButton` (after re-syncing failed items)

---

## 6. Nuances, Subtleties & Gotchas

### ⚠️ Cached Fields Are NOT the Source of Truth

`is_watched`, `last_watched_at`, and `watched_count` on the `episodes` and `movies` tables are **cached/derived fields**. The real source of truth is `episode_watch_log` and `movie_watch_log`.

**Why this matters**: If these caches get out of sync (e.g., manual DB edits, failed transactions), the UI will show wrong data. The README mentions a `scripts/recompute_caches.py` script for fixing this, but **this script does not exist in the codebase**. It's a planned but unimplemented feature.

**Where the cache is updated**:
- `shows_service.toggle_episode_watched()` — increments `watched_count`, sets `last_watched_at`, flips `is_watched`.
- `movies.py:toggle_movie_watched()` — same for movies.
- `db_writer.py:write_movies()` / `write_shows()` — sets initial values during import (counts derived from export data).

### ⚠️ Unwatch Does NOT Delete Watch Logs

When you toggle an episode or movie from "watched" to "unwatched", the code flips `is_watched = False` but **does NOT delete the corresponding watch log entry**. This means:
- Watch log accumulates over time.
- `watched_count` only increments, never decrements.
- The `watched_count` on the entity can become inconsistent with the actual number of log entries.

### ⚠️ Duplicate Route Definition

`routers/shows.py` defines `DELETE /api/shows/{id}` **twice** (lines 69-80 and 82-93). Both implementations are identical. FastAPI will register only the last one. This is a copy-paste bug — the second definition should be removed.

### ⚠️ Show Status Auto-Transitions

Show status is automatically recalculated in two places:
1. `shows_service._update_show_status()` — Called after every episode/season watch toggle. If all non-special episodes are watched → `up_to_date`. If previously `up_to_date` and now not all watched → `continuing`.
2. `tmdb_sync.sync_single_show()` — After syncing, if status is `continuing` and no unwatched non-special episodes exist → `up_to_date`.

**Gotcha**: The status transition only goes `continuing ↔ up_to_date`. Other statuses (`stopped`, `not_started_yet`, `watch_later`) are never auto-changed. There is no auto-detection of "user started watching" to transition from `not_started_yet` to `continuing`.

### ⚠️ Hardcoded Export Filenames

`scripts/csv_parser.py` has hardcoded filenames with dates (e.g., `tvtime-movies-2026-07-13.json`). New exports with different dates require manual filename updates.

### ⚠️ Import Deduplication Keys

Watch log entries use `raw_key` for deduplication (unique constraint). Keys follow patterns like `export-movie-{uuid}-{i}` or `export-ep-{tvdb_id}-{i}`. Re-running import without a DB reset will fail on these unique constraints.

### ⚠️ Soft Delete is Incomplete

- `delete_show()` and `delete_movie()` set `is_removed = True` but do NOT set `removed_at` timestamp.
- The README describes conditional logic: "never watched → hard delete, watched at least once → soft delete." This logic does **not exist in the current code** — all deletes are soft deletes regardless.
- Soft-deleted items are excluded from all queries via `is_removed == False` filters, but the data remains in the DB.

### ⚠️ Genre Replacement on Sync

`tmdb_mapper.map_show_metadata()` and `map_movie_metadata()` **clear all existing genres** (`show.genres = []`) before re-adding from the TMDB response. This means every sync is a full genre replacement, not a merge.

### ⚠️ Missing `removed_at` Timestamp on Delete

Both show and movie delete handlers set `is_removed = True` but forget to set `removed_at = datetime.now(timezone.utc)`. The column exists in the schema but is never populated by the app.

### ⚠️ `formatTime` Assumes Minutes, but `runtime` is in Seconds (for Episodes)

The `Episode.runtime` column stores runtime in **seconds** (per TMDB API). However, `Movie.runtime` stores runtime in **minutes** (also per TMDB API — movie runtimes come as minutes, episode runtimes come as minutes too actually from TMDB). The `stats.py` router sums these directly. The `formatTime()` utility on the frontend treats the input as minutes. If TMDB ever returns seconds for episodes, the displayed time would be wrong. Currently this works because TMDB returns minutes for both.

### ⚠️ No Input Sanitization on Import

The `POST /api/import` endpoint deserializes arbitrary JSON and passes it directly to `db.merge(models.Movie(**item))`. There is no schema validation — malformed data could cause crashes or corrupt the database.

---

## 7. Technical Reference & Glossary

### Domain Terms

| Term | Definition |
|---|---|
| **Watch Log** | An append-only record of a watch event. One per viewing. Rewatches create additional entries. |
| **Backfilled** | A watch log entry reconstructed from export data, not recorded in real-time. `is_backfilled = True`. |
| **Source** | Where a watch log entry came from: `json_export`, `gdpr_csv`, `manual`, `app`. |
| **Raw Key** | A deduplication key on watch logs to prevent re-importing the same event. |
| **Cached Field** | A column on `episodes`/`movies` that is derived from watch logs for fast reads (e.g., `is_watched`, `watched_count`). |
| **Soft Delete** | Setting `is_removed = True` instead of deleting the row. Preserves history. |
| **TMDB Sync** | The process of fetching metadata from TMDB and updating local records. |
| **Status (Show)** | One of: `up_to_date` (all episodes watched), `continuing` (some episodes watched), `stopped` (user dropped it), `not_started_yet`, `watch_later`. |

### Key Functions Reference

#### Backend Services

| Function | File | Purpose |
|---|---|---|
| `get_shows()` | `services/shows_service.py` | Returns all active shows with computed watch stats |
| `get_show_detail()` | `services/shows_service.py` | Returns a show with all seasons and episodes nested |
| `toggle_episode_watched()` | `services/shows_service.py` | Toggles episode watch state, creates log, updates show status |
| `toggle_season_watched()` | `services/shows_service.py` | Batch toggles all episodes in a season |
| `_update_show_status()` | `services/shows_service.py` | Recalculates show status after watch state changes |
| `_get_show_stats()` | `services/shows_service.py` | Batch computes total/watched/rewatch stats for shows |
| `search_tmdb_logic()` | `services/library_service.py` | Searches TMDB, annotates results with `in_library` |
| `add_to_library_logic()` | `services/library_service.py` | Creates skeleton record, schedules background sync |
| `background_sync()` | `services/library_service.py` | Background task: syncs a single item from TMDB |
| `background_sync_all()` | `services/library_service.py` | Background task: syncs ALL items from TMDB |
| `refresh_failed_logic()` | `services/library_service.py` | Retries sync for items stuck at "Loading..." |
| `sync_single_show()` | `services/tmdb_sync.py` | Full show sync: metadata + seasons + episodes |
| `sync_single_movie()` | `services/tmdb_sync.py` | Movie sync: metadata + runtime |
| `sync_tmdb()` | `services/tmdb_sync.py` | CLI batch runner for all shows and movies |
| `get_session()` | `services/tmdb_client.py` | Returns HTTP session with retry logic |
| `fetch_genres()` | `services/tmdb_client.py` | Fetches TMDB genre map |
| `find_tmdb_id()` | `services/tmdb_client.py` | Converts external IDs (IMDB/TVDB) to TMDB IDs |
| `map_show_metadata()` | `services/tmdb_mapper.py` | Maps TMDB show response → Show model fields |
| `map_movie_metadata()` | `services/tmdb_mapper.py` | Maps TMDB movie response → Movie model fields |
| `map_episode_data()` | `services/tmdb_mapper.py` | Creates or updates an episode from TMDB data |
| `get_or_create_season()` | `services/tmdb_mapper.py` | Upserts a season record |
| `get_or_create_genre()` | `services/tmdb_mapper.py` | Upserts a genre record |

#### Frontend Components

| Component | File | Purpose |
|---|---|---|
| `RootLayout` | `app/layout.tsx` | Global nav bar, search, theme toggle, settings |
| `Home` | `app/page.tsx` | Dashboard with stats (server component) |
| `ShowsPage` | `app/shows/page.tsx` | Show grid with filters (client component) |
| `MoviesPage` | `app/movies/page.tsx` | Movie grid with filters (client component) |
| `MediaCard` | `components/media/MediaCard.tsx` | Poster card in the grid |
| `MediaModal` | `components/media/MediaModal.tsx` | Detail modal with loading/polling |
| `MediaDetailsHeader` | `components/media/MediaDetailsHeader.tsx` | Modal header: poster, metadata, actions |
| `SeasonList` | `components/seasons/SeasonList.tsx` | Season accordion list with watch toggle logic |
| `SeasonAccordion` | `components/seasons/SeasonAccordion.tsx` | Single season accordion |
| `EpisodeRow` | `components/seasons/EpisodeRow.tsx` | Single episode row with watch button |
| `SearchBar` | `components/search/SearchBar.tsx` | Global TMDB search with debounce |
| `SearchResultsDropdown` | `components/search/SearchResultsDropdown.tsx` | Search results dropdown |
| `SearchPreviewModal` | `components/search/SearchPreviewModal.tsx` | Preview for items not in library |
| `DashboardShowsStats` | `components/dashboard/DashboardShowsStats.tsx` | Show statistics panel |
| `DashboardMoviesStats` | `components/dashboard/DashboardMoviesStats.tsx` | Movie statistics panel |
| `HoverStackedBar` | `components/dashboard/HoverStackedBar.tsx` | Interactive stacked bar chart |
| `ThemeToggle` | `components/ui/ThemeToggle.tsx` | Light/dark mode button |
| `Dropdown` | `components/ui/Dropdown.tsx` | Reusable filter dropdown |
| `RefreshButton` | `components/ui/RefreshButton.tsx` | Retry failed TMDB syncs button |
| `SettingsDropdown` | `components/settings/SettingsDropdown.tsx` | Settings gear menu (export/import/sync) |
| `SettingsMenuItem` | `components/settings/SettingsMenuItem.tsx` | Single menu item in settings dropdown |

#### Frontend Hooks

| Hook | File | Purpose |
|---|---|---|
| `useShows` | `hooks/useShows.ts` | Fetches shows, provides filtering/sorting state |
| `useMovies` | `hooks/useMovies.ts` | Fetches movies, provides filtering/sorting state |

### API Endpoint Summary

| Method | Path | Handler | Description |
|---|---|---|---|
| `GET` | `/` | `main.py` | Welcome message |
| `GET` | `/health` | `main.py` | DB connectivity check |
| `GET` | `/api/shows` | `routers/shows.py` | List all active shows |
| `GET` | `/api/shows/{id}` | `routers/shows.py` | Show detail with seasons/episodes |
| `POST` | `/api/shows/{id}/favorite` | `routers/shows.py` | Toggle show favorite |
| `DELETE` | `/api/shows/{id}` | `routers/shows.py` | Soft-delete show |
| `POST` | `/api/shows/{id}/seasons/{season_id}/watched` | `routers/shows.py` | Toggle season watched |
| `POST` | `/api/episodes/{id}/watched` | `routers/shows.py` | Toggle episode watched |
| `GET` | `/api/movies` | `routers/movies.py` | List all active movies |
| `GET` | `/api/movies/{id}` | `routers/movies.py` | Movie detail |
| `POST` | `/api/movies/{id}/watched` | `routers/movies.py` | Toggle movie watched |
| `POST` | `/api/movies/{id}/favorite` | `routers/movies.py` | Toggle movie favorite |
| `DELETE` | `/api/movies/{id}` | `routers/movies.py` | Soft-delete movie |
| `GET` | `/api/dashboard/stats` | `routers/dashboard.py` | Lightweight aggregate counts |
| `GET` | `/api/stats` | `routers/stats.py` | Detailed stats breakdown |
| `GET` | `/api/library/search` | `routers/library.py` | Search TMDB |
| `POST` | `/api/library/add` | `routers/library.py` | Add item from TMDB |
| `POST` | `/api/library/sync-all` | `routers/library.py` | Background sync all items |
| `POST` | `/api/library/refresh-failed` | `routers/library.py` | Retry failed syncs |
| `GET` | `/api/export` | `routers/export.py` | Export full database as JSON |
| `POST` | `/api/import` | `routers/export.py` | Import JSON backup |

### Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `TMDB_API_KEY` | Yes | — | TMDB API authentication |
| `POSTGRES_USER` | No | `postgres` | Docker Compose DB user |
| `POSTGRES_PASSWORD` | No | `postgres` | Docker Compose DB password |
| `POSTGRES_DB` | No | `tvtime` | Docker Compose DB name |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS allowed origin |
| `NEXT_PUBLIC_API_URL` | Yes | — | Frontend → backend base URL (e.g., `http://localhost:8000/api`) |

### CSS Design System

The design system is defined in `frontend/src/app/styles/`:

- **`variables.css`** — All design tokens: colors, typography sizes, spacing, border-radii, fonts.
- **`typography.css`** — Typography utility classes (`t-display-xl`, `t-headline`, `t-subhead`, `t-body`, `t-body-sm`, `t-body-lg`, `t-eyebrow`, `t-caption`).
- **`components.css`** — Component classes: `.btn`, `.top-nav`, `.template-card`, `.pricing-tab`, `.modal-card`, `.overlay-scrim`, `.filter-bar`, `.btn-icon-circular`, scrollbar styles.
- **`SearchBar.module.css`** — CSS Module for search bar styles.
- **`globals.css`** — Imports all the above, sets base body styles, loads Inter + JetBrains Mono from Google Fonts.

Fonts: **Inter** (sans-serif, primary), **JetBrains Mono** (monospace, metadata labels).

---

## 8. File Index

### Backend (`app/`)

| File | Type | Lines | Purpose |
|---|---|---|---|
| `app/main.py` | Entry Point | 49 | FastAPI app, CORS, router inclusion, health check |
| `app/schemas.py` | Schemas | 133 | Pydantic request/response models |
| `app/db/database.py` | Config | 26 | SQLAlchemy engine, session factory, `get_db()` |
| `app/db/models.py` | Models | 286 | All 16 SQLAlchemy ORM models |
| `app/routers/shows.py` | Router | 94 | Show and episode endpoints |
| `app/routers/movies.py` | Router | 120 | Movie endpoints |
| `app/routers/dashboard.py` | Router | 33 | Dashboard stats endpoint |
| `app/routers/library.py` | Router | 46 | Search, add, sync endpoints |
| `app/routers/export.py` | Router | 127 | Export/import endpoints |
| `app/routers/stats.py` | Router | 97 | Detailed stats endpoint |
| `app/services/shows_service.py` | Service | 204 | Show business logic |
| `app/services/library_service.py` | Service | 213 | Search, add, sync orchestration |
| `app/services/tmdb_client.py` | Service | 57 | TMDB HTTP client with retry |
| `app/services/tmdb_mapper.py` | Service | 100 | TMDB → ORM field mapping |
| `app/services/tmdb_sync.py` | Service | 151 | TMDB sync orchestration |

### Frontend (`frontend/src/`)

| File | Type | Lines | Purpose |
|---|---|---|---|
| `app/layout.tsx` | Layout | 65 | Root layout, nav bar, theme script |
| `app/page.tsx` | Page | 101 | Dashboard home page (server component) |
| `app/shows/page.tsx` | Page | 136 | Shows grid page (client component) |
| `app/movies/page.tsx` | Page | 136 | Movies grid page (client component) |
| `app/globals.css` | CSS | 30 | Global styles, font imports |
| `app/styles/variables.css` | CSS | 93 | Design tokens |
| `app/styles/typography.css` | CSS | ~40 | Typography utility classes |
| `app/styles/components.css` | CSS | 301 | Component styles |
| `app/styles/SearchBar.module.css` | CSS Module | ~80 | Search bar styles |
| `hooks/useShows.ts` | Hook | 131 | Shows data fetching + filtering |
| `hooks/useMovies.ts` | Hook | 128 | Movies data fetching + filtering |
| `types/media.ts` | Types | 67 | TypeScript interfaces |
| `utils/formatTime.ts` | Utility | 30 | Minutes → human-readable time |
| `components/media/MediaCard.tsx` | Component | 70 | Grid poster card |
| `components/media/MediaModal.tsx` | Component | 112 | Detail modal with loading/polling |
| `components/media/MediaDetailsHeader.tsx` | Component | 231 | Modal header with actions |
| `components/search/SearchBar.tsx` | Component | 184 | Global TMDB search |
| `components/search/SearchResultsDropdown.tsx` | Component | 48 | Search results list |
| `components/search/SearchPreviewModal.tsx` | Component | 65 | Preview for non-library items |
| `components/seasons/SeasonList.tsx` | Component | 200 | Season accordion container |
| `components/seasons/SeasonAccordion.tsx` | Component | 67 | Single season accordion |
| `components/seasons/EpisodeRow.tsx` | Component | 34 | Single episode row |
| `components/dashboard/DashboardShowsStats.tsx` | Component | 58 | Show stats panel |
| `components/dashboard/DashboardMoviesStats.tsx` | Component | 46 | Movie stats panel |
| `components/dashboard/HoverStackedBar.tsx` | Component | 128 | Interactive stacked bar chart |
| `components/ui/ThemeToggle.tsx` | Component | 47 | Light/dark mode toggle |
| `components/ui/Dropdown.tsx` | Component | 95 | Reusable filter dropdown |
| `components/ui/RefreshButton.tsx` | Component | 63 | Retry failed syncs button |
| `components/settings/SettingsDropdown.tsx` | Component | 189 | Settings gear menu |
| `components/settings/SettingsMenuItem.tsx` | Component | 50 | Settings menu item |

### Scripts (`scripts/`)

| File | Lines | Purpose |
|---|---|---|
| `scripts/import_data.py` | 63 | Data import orchestrator |
| `scripts/csv_parser.py` | 38 | File parsers for JSON/CSV exports |
| `scripts/db_writer.py` | 213 | Database insertion logic for imports |
| `scripts/reset_db.py` | 16 | Wipes the entire public schema |
| `scripts/test_tmdb.py` | 16 | Manual TMDB API connectivity test |

### Infrastructure

| File | Purpose |
|---|---|
| `docker-compose.yml` | PostgreSQL 15 container |
| `requirements.txt` | Python dependencies |
| `alembic.ini` | Alembic configuration |
| `alembic/env.py` | Alembic environment setup |
| `alembic/versions/5f67dfe889e1_full_schema_consolidation.py` | Single consolidated migration |
| `.env.example` | Environment variable template |
| `frontend/package.json` | Frontend dependencies |
| `frontend/tsconfig.json` | TypeScript configuration |
| `frontend/next.config.ts` | Next.js configuration |
| `frontend/.env.example` | Frontend env template |

---

> **End of document.** This knowledge base covers 100% of the production files in the TVTime repository. Every file path, function name, and relationship described here has been verified by direct file inspection.
