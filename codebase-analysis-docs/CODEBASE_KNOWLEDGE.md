# TVTime — Codebase Knowledge Document

> **Generated:** 2026-08-25, file map and migrations re-checked against the code 2026-12-16  
> **Scope:** Complete brain dump — architecture, features, data flow, gotchas, and full technical reference.  
> **Audience:** Any LLM or developer implementing features, fixing bugs, or refactoring safely.

---

## Table of Contents

1. [High-Level Overview](#1-high-level-overview)
2. [System Architecture](#2-system-architecture)
3. [Directory Structure & File Map](#3-directory-structure--file-map)
4. [Database Schema](#4-database-schema)
5. [Backend — Feature-by-Feature](#5-backend--feature-by-feature)
6. [Frontend — Feature-by-Feature](#6-frontend--feature-by-feature)
7. [Cross-Cutting Concerns](#7-cross-cutting-concerns)
8. [Feature Interaction Map](#8-feature-interaction-map)
9. [Things You Must Know Before Changing Code](#9-things-you-must-know-before-changing-code)
10. [Technical Reference & Glossary](#10-technical-reference--glossary)
11. [API Reference](#11-api-reference)

---

## 1. High-Level Overview

### What It Is

TVTime is a **self-hosted, single-user TV show and movie tracking application**. It was built to rescue personal watch history after the TVTime app shut down and deleted user data. It imports data from TVTime's GDPR export and JSON backups, enriches it with metadata from TMDB (The Movie Database), and serves it through a modern web interface.

### What It Does

| Feature | Business Purpose |
|---|---|
| **Show Library** | Browse, filter, and manage all tracked TV shows with full season/episode hierarchies |
| **Movie Library** | Browse, filter, and manage all tracked movies |
| **Watch History (Append-Only Log)** | Immutable log of every watch event — rewatches are separate entries, never collapsed |
| **TMDB Search & Add** | Search TMDB directly and add new titles going forward, no export needed |
| **TMDB Metadata Sync** | Backfill posters, overviews, genres, runtimes, and episode data from TMDB |
| **Data Import** | Ingest TVTime GDPR ZIP, legacy JSON exports, or native backup files |
| **Data Export** | Export entire library as a single JSON backup for portability |
| **Custom Lists** | View and manage curated lists migrated from TVTime |
| **Ratings & Reviews** | Rate episodes (1–5) and movies (1–5), write text reviews |
| **Dashboard & Statistics** | Aggregate watch stats: total time, shows by status, episodes watched, time to complete |
| **Dark/Light Theme** | Full dual-theme support via CSS variables and `data-theme` attribute |

### What It Is NOT

- **Not a social platform** — single-user, localhost only, no auth, no RBAC
- **Not a streaming service** — metadata only, no video playback
- **Not a recommendation engine** — and none is planned
- **Not a mobile app** — web-only, responsive but not a PWA

### Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Python 3.12+, FastAPI, SQLAlchemy ORM, Alembic |
| **Database** | PostgreSQL 15 (Docker), schema managed via Alembic migrations |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript |
| **Metadata API** | TMDB v3 REST API |
| **Styling** | Vanilla CSS with design tokens (CSS custom properties) |
| **Icons** | lucide-react |
| **Notifications** | react-hot-toast |
| **Dialogs** | own `Dialog` / `ConfirmDialog` (`components/ui/`), no dialog library |
| **HTTP Client (backend)** | `httpx` only — async client for sync/add, sync client for search; transport retries on connection errors |
| **Infrastructure** | Docker Compose runs db + api + web (`Dockerfile`, `frontend/Dockerfile`); `start.*` launchers wrap it. Manual uvicorn / `npm run dev` for development |

---

## 2. System Architecture

### Architecture Pattern

**Strictly decoupled client-server architecture:**

- **FastAPI** is a pure REST API server. It handles data ingestion, TMDB synchronization (via background tasks), and all database operations. It has zero awareness of the frontend.
- **Next.js** is a pure client. It renders UI and manages state but contains **no business logic**. All data mutations go through API calls.
- **PostgreSQL**, the API and the frontend each run in their own Docker container (ports bound to 127.0.0.1). The API container runs `alembic upgrade head` on every start. Schema changes go exclusively through Alembic — never manual DDL.

### Data Flow

```mermaid
graph LR
    subgraph "Frontend (Next.js)"
        UI["React Components"]
        Hooks["Custom Hooks<br/>(useLibrary, useLists)"]
        UI --> Hooks
    end

    subgraph "Backend (FastAPI)"
        Routers["Routers<br/>(shows, movies, library, export, stats, dashboard, lists)"]
        Services["Services<br/>(shows_service, movies_service, library_service, import_service)"]
        TMDB["TMDB Layer<br/>(tmdb_client, tmdb_mapper, tmdb_sync)"]
        Routers --> Services
        Services --> TMDB
    end

    subgraph "External"
        TMDBAPI["TMDB API v3"]
    end

    subgraph "Data"
        DB["PostgreSQL 15"]
    end

    Hooks -->|"HTTP REST"| Routers
    Services -->|"SQLAlchemy ORM"| DB
    TMDB -->|"HTTPS + Retry"| TMDBAPI
```

### Request Lifecycle

1. **User interacts** with the frontend (clicks a button, applies a filter, searches)
2. **React hook** dispatches a `fetch()` call to `NEXT_PUBLIC_API_URL` (default: `http://localhost:8000/api`)
3. **FastAPI router** receives the request, validates via Pydantic schemas, delegates to a service function
4. **Service function** performs business logic: queries/mutates the database via SQLAlchemy, optionally triggers TMDB sync
5. **Response** flows back as JSON through the Pydantic response model
6. **Frontend** updates local state (often optimistically) and dispatches a `library-updated` custom event to refresh other hooks

### Background Tasks

FastAPI's `BackgroundTasks` is used for:
- **TMDB sync after adding a new item** — `library_service.background_sync(media_type, item_id)` runs after the HTTP response is sent
- **Full library sync** — `library_service.background_sync_all()` iterates over every active show and movie

These tasks create their own `SessionLocal()` database sessions (they run outside the request lifecycle).

---

## 3. Directory Structure & File Map

```text
tvtime/
├── app/                           # FastAPI backend
│   ├── __init__.py                # Package marker
│   ├── main.py                    # Application entry point, CORS, router registration, health check
│   ├── schemas.py                 # Pydantic request/response models
│   ├── db/
│   │   ├── database.py            # Engine, SessionLocal, get_db dependency
│   │   └── models.py             # 12 tables + 2 genre association tables
│   ├── routers/
│   │   ├── shows.py              # /api/shows endpoints + /api/episodes endpoints
│   │   ├── movies.py             # /api/movies endpoints
│   │   ├── dashboard.py          # /api/dashboard/stats, /api/dashboard/recent
│   │   ├── library.py            # /api/library (search/local, search/tmdb, add, sync-all, sync-status, refresh-failed)
│   │   ├── export.py             # /api/export + /api/import
│   │   ├── stats.py              # /api/stats (detailed statistics)
│   │   ├── lists.py              # /api/lists endpoints
│   │   └── recap.py              # /api/recap/years, /{year}, /{year}/{month}
│   └── services/
│       ├── shows_service.py      # Show CRUD, episode/season watch toggling, status auto-update
│       ├── movies_service.py     # Movie CRUD, watch toggling, favorites
│       ├── library_service.py    # TMDB search, add-to-library, background sync orchestration
│       ├── dashboard_service.py  # Dashboard stats and recently watched
│       ├── recap_service.py      # Yearly / monthly recap from the watch logs, in the browser's time zone
│       ├── activity.py           # last_activity_at (later of added / last watched) for "Recent activity" sort
│       ├── import_service.py     # TVTime JSON/ZIP/CSV import pipeline
│       ├── tmdb_client.py        # httpx client factory + TMDB endpoint wrappers (genres, /find, search)
│       ├── tmdb_mapper.py        # Maps TMDB API JSON → SQLAlchemy model fields
│       └── tmdb_sync.py          # Orchestrates per-show/per-movie sync from TMDB
│
├── alembic/                       # Database migrations
│   ├── env.py                    # Alembic environment (loads .env, sets target_metadata)
│   └── versions/
│       └── *.py                  # 6 revisions, see "Migration History" below
│
├── frontend/                      # Next.js 16 frontend
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx        # Root layout: nav bar, search, theme toggle, settings
│   │   │   ├── page.tsx          # Dashboard (server component, fetches /api/stats)
│   │   │   ├── globals.css       # Base CSS reset and global imports
│   │   │   ├── shows/page.tsx    # Shows library (server shell around LibraryPage)
│   │   │   ├── movies/page.tsx   # Movies library (server shell around LibraryPage)
│   │   │   ├── lists/page.tsx    # Lists view (client component)
│   │   │   ├── recap/page.tsx    # Recap: year picker, monthly chart + table, poster wall by month
│   │   │   ├── loading.tsx       # Skeleton shown while a page loads
│   │   │   ├── template.tsx      # Re-created per navigation so the page-enter animation plays
│   │   │   ├── error.tsx         # Error boundary page
│   │   │   ├── manifest.ts       # PWA manifest (installable app)
│   │   │   └── styles/
│   │   │       ├── variables.css         # Design tokens (colors, spacing, typography, radii)
│   │   │       ├── typography.css        # Typography utility classes
│   │   │       ├── components.css        # Reusable component styles
│   │   │       └── SearchBar.module.css  # Scoped search bar styles
│   │   ├── components/
│   │   │   ├── media/
│   │   │   │   ├── MediaCard.tsx          # Poster card for grid views
│   │   │   │   ├── Poster.tsx             # TMDB poster with srcSet and a fallback tile
│   │   │   │   ├── PosterTile.tsx         # Compact poster + caption (dashboard, recap)
│   │   │   │   ├── StatusBadge.tsx        # Status icon on cards + BadgeLegend
│   │   │   │   ├── TmdbLink.tsx           # "View on TMDB" line
│   │   │   │   ├── MediaModal.tsx         # Detail modal (fetches full show/movie data)
│   │   │   │   ├── MediaDetailsHeader.tsx # Left panel: poster, rating, actions, overview, review
│   │   │   │   ├── RatingCard.tsx         # "Your rating" card: movie stars with a word, show average + episode-rating histogram
│   │   │   │   └── RatingStars.tsx        # Interactive 5-star rating component
│   │   │   ├── seasons/
│   │   │   │   ├── SeasonList.tsx         # Season accordion container with watch toggling
│   │   │   │   ├── SeasonAccordion.tsx    # Single season header with toggle
│   │   │   │   ├── EpisodeRow.tsx         # Single episode row with watch/rate/"up to here" actions
│   │   │   │   └── WatchToggle.tsx        # Round watched check used by seasons and episodes
│   │   │   ├── library/
│   │   │   │   └── LibraryPage.tsx        # Shared Shows/Movies page: filters, tabs, grid, paging
│   │   │   ├── search/
│   │   │   │   ├── SearchBar.tsx          # Global TMDB search with debounce
│   │   │   │   ├── SearchResultsDropdown.tsx  # Dropdown list of search results
│   │   │   │   └── SearchPreviewModal.tsx     # Preview modal for items not yet in library
│   │   │   ├── nav/
│   │   │   │   ├── NavLinks.tsx           # Page links with the sliding indicator
│   │   │   │   └── RouteProgress.tsx      # Thin progress bar while the next page loads
│   │   │   ├── skeletons/
│   │   │   │   └── Skeletons.tsx          # Skeleton blocks and poster grid placeholders
│   │   │   ├── recap/
│   │   │   │   ├── RecapStatTiles.tsx     # Year headline: hours, episodes, shows, movies, rewatches
│   │   │   │   ├── MonthlyChart.tsx       # Bars per month (pick a month)
│   │   │   │   ├── MonthTable.tsx         # Same data as a table
│   │   │   │   └── PosterWall.tsx         # Posters of everything watched, grouped by month
│   │   │   ├── dashboard/
│   │   │   │   ├── WatchShelf.tsx             # Recently watched panel (wraps RecentReel)
│   │   │   │   ├── RecentReel.tsx             # Recently watched tab: two-row looping reel
│   │   │   │   ├── FlipCard.tsx               # Two-sided flip card for the stats column
│   │   │   │   ├── TimeSpent.tsx              # Watch time block (hint to sync when runtimes are missing)
│   │   │   │   ├── FitHeight.tsx              # Scales the stats column so the page never scrolls
│   │   │   │   ├── DashboardShowsStats.tsx    # Shows statistics card
│   │   │   │   ├── DashboardMoviesStats.tsx   # Movies statistics card
│   │   │   │   └── HoverStackedBar.tsx        # Interactive stacked bar chart
│   │   │   ├── lists/
│   │   │   │   ├── ListRow.tsx               # Horizontal list preview row
│   │   │   │   ├── ListModal.tsx             # Full list modal: browse / reorder / edit
│   │   │   │   ├── ListFormDialog.tsx        # Create / rename form
│   │   │   │   ├── MatchPicker.tsx           # Match an unmatched entry to a TMDB title
│   │   │   │   └── AddToListMenu.tsx         # "Add to list" menu (title modal, search preview)
│   │   │   ├── settings/
│   │   │   │   ├── SettingsDropdown.tsx       # Settings gear menu (import/export/sync)
│   │   │   │   └── SettingsMenuItem.tsx       # Reusable menu item component
│   │   │   └── ui/
│   │   │       ├── Dialog.tsx                # Every modal: portal, Escape stack, focus trap, scroll lock
│   │   │       ├── ConfirmDialog.tsx         # confirmAction / chooseAction promises + ConfirmHost
│   │   │       ├── undoToast.tsx             # Toast with an Undo button
│   │   │       ├── MenuButton.tsx            # Popover menu with keyboard support
│   │   │       ├── Dropdown.tsx              # Value picker built on MenuButton
│   │   │       └── ThemeToggle.tsx            # Light / Dark / System menu
│   │   ├── hooks/
│   │   │   ├── useLibrary.ts     # Shows/movies fetch, filters + sort kept in the URL
│   │   │   ├── useEpisodeActions.ts # Watch / unwatch / rewatch / up-to-here / rate for an open show
│   │   │   ├── useSyncStatus.ts  # Polls /library/sync-status while a sync runs
│   │   │   ├── useLists.ts       # List data fetching and mutations (with undo restore)
│   │   │   ├── useRecap.ts       # Recap years / year / month fetches
│   │   │   ├── useMenuKeys.ts    # Arrow / Enter / Escape keys for popover menus
│   │   │   ├── useModalTarget.ts # Keeps a modal's content while it animates out
│   │   │   ├── useReducedMotion.ts # Live prefers-reduced-motion flag
│   │   │   └── usePresence.ts    # Delays unmount for exit animations
│   │   ├── types/
│   │   │   ├── media.ts          # TypeScript interfaces (Show, Movie, Episode, Season, etc.)
│   │   │   └── recap.ts          # Recap API response types
│   │   └── utils/
│   │       ├── api.ts            # api() fetch helper, ApiError, notifyLibraryUpdated()
│   │       ├── labels.ts         # The one name for every status, filter and action
│   │       ├── dates.ts          # Date-only parsing (no off-by-one day)
│   │       ├── formatTime.ts     # Converts minutes → human-readable duration strings
│   │       ├── formatRelativeTime.ts # "2 days ago"
│   │       └── serverApiUrl.ts   # API URL for server components (docker network vs localhost)
│   ├── package.json
│   └── next.config.ts
│
├── gdpr/                          # (gitignored, local only) raw TVTime GDPR export CSVs
├── export/                        # (gitignored, local only) exported JSON backups
├── docs/
│   ├── design.md                 # Design tokens, palette rule, consistency rules
│   ├── development.md            # Dev setup, env vars, checks, recipes
│   ├── troubleshooting.md        # Common failures and fixes
│   ├── user-guide.md             # Every page, for people using the app
│   └── notes.md                  # Open bugs, ideas, pre-commit checklist
├── scripts/check.sh               # Every check: backend import, alembic check, typecheck, lint, build
├── scripts/launch-setup.sh / .ps1 # Launcher prep: create .env, check TMDB key (re-ask if bad), move to free ports
├── .github/workflows/checks.yml   # CI: runs scripts/check.sh on every push and PR
├── AGENTS.md / CLAUDE.md          # Guide for AI coding agents (CLAUDE.md imports AGENTS.md)
├── previews/                      # Screenshot images for README
│
├── docker-compose.yml             # db + api + web containers
├── Dockerfile                     # API image (runs migrations, then uvicorn)
├── start.sh / start.command / start.bat  # One-click launchers (start docker, compose up, open browser)
├── stop.sh / stop.bat             # docker compose stop
├── requirements.txt               # Python dependencies
├── alembic.ini                    # Alembic configuration
├── .env.example                   # Environment variable template
└── README.md                     # Project documentation
```

---

## 4. Database Schema

### Entity-Relationship Diagram

```mermaid
erDiagram
    shows ||--o{ seasons : "has"
    seasons ||--o{ episodes : "contains"
    episodes ||--o{ episode_watch_log : "logged in"
    episodes ||--o{ episode_ratings : "rated in"
    shows }o--o{ genres : "tagged via show_genres"
    
    movies ||--o{ movie_watch_log : "logged in"
    movies ||--o{ movie_ratings : "rated in"
    movies }o--o{ genres : "tagged via movie_genres"
    
    comments }o--o| shows : "about"
    comments }o--o| movies : "about"
    
    lists ||--o{ list_items : "contains"
    list_items }o--o| shows : "references"
    list_items }o--o| movies : "references"
```

### Table Definitions

**File:** `app/db/models.py` (12 tables + 2 genre association tables)

#### Core Content Tables

| Table | Purpose | Key Columns | Key Constraints |
|---|---|---|---|
| `shows` | TV show metadata and tracking state | `uuid`, `tv_time_show_id`, `tvdb_id`, `imdb_id`, `tmdb_id`, `title`, `status`, `is_favorite`, `is_followed`, `is_removed` | `status` CHECK: `up_to_date`, `continuing`, `stopped`, `not_started_yet`; partial index on `is_removed=false` |
| `seasons` | Season grouping for shows | `show_id` FK, `season_number`, `is_specials` | UNIQUE(`show_id`, `season_number`) |
| `episodes` | Individual episodes with cached watch state | `season_id` FK, `tvdb_id`, `tmdb_id`, `episode_number`, `is_watched`⚠️, `watched_count`⚠️, `last_watched_at`⚠️ | UNIQUE(`season_id`, `episode_number`) |
| `movies` | Movie metadata and tracking state | Same ID columns as shows + `is_watched`⚠️, `watched_count`⚠️, `last_watched_at`⚠️, `runtime` | Partial index on `is_removed=false` |
| `genres` | Normalized genre names | `name` UNIQUE | — |
| `show_genres` / `movie_genres` | M2M association tables | Composite PK | CASCADE DELETE |

> ⚠️ **CACHED FIELDS**: `is_watched`, `watched_count`, `last_watched_at` on `episodes` and `movies` are **derived caches**, NOT the source of truth. The real data lives in the watch log tables. See [Section 9 — Gotchas](#9-things-you-must-know-before-changing-code).

#### Watch Log Tables (Source of Truth)

| Table | Purpose | Key Columns |
|---|---|---|
| `episode_watch_log` | Append-only event log for episode watches | `episode_id` FK, `watched_at`, `is_rewatch`, `is_backfilled`, `source` CHECK: `json_export`/`gdpr_csv`/`manual`/`app`, `raw_key` UNIQUE |
| `movie_watch_log` | Append-only event log for movie watches | `movie_id` FK, same columns as above |

#### User Interaction Tables

| Table | Purpose | Key Columns |
|---|---|---|
| `episode_ratings` | Episode ratings (1–5, Decimal(3,1)) | `episode_id` FK, `rating_value`, `voted_at`, `source_vote_key` UNIQUE |
| `movie_ratings` | Movie ratings (same schema) | `movie_id` FK, same columns |
| `comments` | User reviews/comments (polymorphic) | `comment_type` CHECK: `like`/`comment`/`report`, `show_id`/`movie_id` (exactly one must be non-null via `num_nonnulls=1` check) |

#### Lists Tables

| Table | Purpose | Key Columns |
|---|---|---|
| `lists` | Custom curated lists | `tv_time_list_id` UUID UNIQUE, `name`, `is_public` |
| `list_items` | Items within a list | `list_id` FK CASCADE, `item_type` CHECK: `show`/`movie`, `tv_time_uuid`, `external_title`, `show_id`/`movie_id` FK (nullable), `custom_order` |

### Index Strategy

| Index | Table | Columns | Notes |
|---|---|---|---|
| `ix_shows_active_id` | `shows` | `id` | **Partial index** WHERE `is_removed = false` |
| `ix_movies_active_id` | `movies` | `id` | **Partial index** WHERE `is_removed = false` |
| `ix_episode_watch_log_episode_watched_at` | `episode_watch_log` | `episode_id`, `watched_at` | Composite for time-range queries |
| `ix_movie_watch_log_movie_watched_at` | `movie_watch_log` | `movie_id`, `watched_at` | Composite for time-range queries |
| `ix_list_items_show_id` / `ix_list_items_movie_id` | `list_items` | `show_id` / `movie_id` | JOIN acceleration |

### Migration History

| Revision | Description |
|---|---|
| `5f67dfe889e1` (initial) | Full schema consolidation (16 tables at the time; the reactions tables were dropped later) — creates all tables, indexes, and constraints |
| `c79c14d48efb` | Removes `watch_later` from the show status CHECK constraint |
| `19a5b443eadb` | Adds `updated_at` to `shows`/`movies` and the named CHECK constraints on comments, watch logs and list items |
| `a3d9e1f40b7c` | Adds `lists.custom_order` (backfilled by id) and the missing FK indexes declared with `index=True` in models. Idempotent — skips anything that already exists |
| `e4b7c2a9d1f3` | Merge point joining `19a5b443eadb` and `a3d9e1f40b7c` (written in parallel off `c79c14d48efb`). No schema changes |
| `aeb8fc61a669` | Drops the unused `show_reactions` / `movie_reactions` tables (downgrade recreates them empty) |

---

## 5. Backend — Feature-by-Feature

### 5.1 Show Library

**Router:** `app/routers/shows.py`  
**Service:** `app/services/shows_service.py`

#### Endpoints

| Method | Path | Function | Description |
|---|---|---|---|
| GET | `/api/shows` | `get_shows` | Lists all non-removed shows with computed stats (watched/total eps, rewatch status, avg rating) |
| GET | `/api/shows/dashboard` | `get_dashboard_shows` | Dashboard split. **currently_watching**: continuing shows with aired unwatched episodes, most recently watched first. **upcoming**: continuing/up-to-date shows with every aired episode watched but future or undated-announced episodes left. Specials and stopped shows ignored; shows with no air dates at all (never synced) are judged on status alone and are never "upcoming" |
| GET | `/api/shows/{id}` | `get_show_detail` | Returns full show with nested seasons → episodes, user comment, ratings. Each episode has `is_aired` (no air date counts as aired); the show has `next_episode_id`: the first aired, unwatched, non-special episode, or null |
| POST | `/api/shows/{id}/episodes/{episode_id}/watch-up-to` | `watch_up_to_episode` | Marks that episode and every aired, unwatched, non-special episode before it watched (one log row each), updates the show status. Returns `{status, show_status, episode_ids}`; 404 if the episode isn't in the show |
| POST | `/api/shows/{id}/comment` | `add_show_comment` | Saves a text review as a `Comment` row. List endpoints (`/api/shows`, `/api/movies`, lists) and details return derived `has_review`: the newest review has text (`services/reviews.py`, one query per page); cards show a dogear (`.card-dogear`) for it |
| POST | `/api/shows/{id}/status` | `set_show_status` | Manually sets show status (`continuing`, `stopped`, etc.) |
| POST | `/api/shows/{id}/favorite` | `toggle_show_favorite` | Toggles `is_favorite` boolean |
| DELETE | `/api/shows/{id}` | `delete_show` | Soft-deletes by setting `is_removed=True` |
| POST | `/api/shows/{id}/seasons/{season_id}/watched` | `toggle_season_watched` | Batch-toggles all episodes in a season |
| POST | `/api/episodes/{id}/watched` | `toggle_episode_watched` | Toggles single episode, supports `watch`/`unwatch`/`rewatch` actions |
| POST | `/api/episodes/{id}/rating` | `rate_episode` | Submits 1–5 rating; auto-marks unwatched episodes as watched |

#### Key Business Logic

**`_get_show_stats(db, show_ids)`** — Batch-computes episode statistics for a list of shows with grouped queries. Excludes specials (season 0, `is_specials` or `is_special`; the same rule as `_is_counted_season`). Returns per-show: `total`, `watched`, `aired_total`, `aired_watched` (aired = dated today or earlier, or undated), `is_rewatched` (any regular episode watched more than once; drives the Rewatched filter), `full_watches` (lowest `watched_count` across aired regular episodes, i.e. complete watch-throughs; sent as `watched_count` and drives the xN poster badge), `user_rating` (average of episode ratings, from a separate query so an episode isn't counted once per rating row).

**`_derive_status(stats)`** — The status watch history implies: every *aired* regular episode watched → `up_to_date` (announced episodes don't hold it back); some watched → `continuing`; none → `not_started_yet`.

**`_update_show_status(show_id, db)`** — Applies `_derive_status` after watch events and commits. Overrides `stopped` too: watching a stopped show resumes it.

**`refresh_show_statuses(db, shows, stats_map)`** — Heals the cached `status` column on read (`get_shows`, `get_show_detail`, `get_dashboard_shows`) and after a TMDB sync, because "aired" moves with the calendar and older rows were saved under rules that counted specials. Leaves `stopped` alone; commits only when something changed.

**`toggle_episode_watched()`** — The `action` parameter drives three paths:
- `action="unwatch"`: Deletes ALL watch log entries, resets cached fields to zero
- `action="watch"` or `action=None` (toggle on): Increments `watched_count`, creates `EpisodeWatchLog` entry, sets `is_rewatch` flag
- `action=None` (toggle off, legacy): Same as "unwatch" — full reset

**`toggle_season_watched()`** — Checks if ALL episodes are currently watched:
- If all watched → marks all as unwatched (but only deletes logs for newly-toggled ones, note: doesn't delete logs — see gotcha in Section 9)
- If not all watched → marks unwatched ones as watched

**`rate_episode()`** — Has a side effect: if the episode is unrated AND unwatched, rating it auto-marks it as watched (creates a watch log entry).

### 5.2 Movie Library

**Router:** `app/routers/movies.py`  
**Service:** `app/services/movies_service.py`

#### Endpoints

| Method | Path | Function | Description |
|---|---|---|---|
| GET | `/api/movies` | `get_movies` | Lists all non-removed movies with genres and latest rating |
| GET | `/api/movies/{id}` | `get_movie_detail` | Returns movie detail with user comment |
| POST | `/api/movies/{id}/watched` | `toggle_movie_watched` | Supports `watch`/`unwatch`/`rewatch` actions |
| POST | `/api/movies/{id}/rating` | `rate_movie` | 1–5 rating; auto-marks as watched if unwatched |
| POST | `/api/movies/{id}/comment` | `add_movie_comment` | Saves text review |
| POST | `/api/movies/{id}/favorite` | `toggle_movie_favorite` | Toggles favorite |
| DELETE | `/api/movies/{id}` | `delete_movie` | Soft-delete only (always sets `is_removed=True`) |

#### Key Differences From Shows

- Movies have **no hierarchical structure** (no seasons/episodes)
- Watch state is simpler: `is_watched`, `watched_count`, `last_watched_at` directly on the `Movie` model
- The `toggle_movie_watched` action with `unwatch` deletes **all** `MovieWatchLog` entries for the movie
- `rate_movie()` has the same auto-watch side effect as episodes

### 5.3 TMDB Search & Add

**Router:** `app/routers/library.py`  
**Service:** `app/services/library_service.py`

#### Endpoints

| Method | Path | Function | Description |
|---|---|---|---|
| GET | `/api/library/search/local?q=` | `search_local_logic` | Searches your own (non-removed) library by title, prefix matches first, 8 max. No TMDB call, so it's instant |
| GET | `/api/library/search/tmdb?q=` | `search_tmdb_logic` | TMDB multi-search, results annotated with `in_library`. Returns `{results, tmdb_available}`; `tmdb_available` is false when TMDB can't be reached |
| POST | `/api/library/add` | `add_to_library_logic` | Creates a stub record (`title="Loading..."`) and triggers background TMDB sync |
| POST | `/api/library/sync-all` | `background_sync_all` | Triggers background sync for ALL active shows and movies |
| GET | `/api/library/sync-status` | `get_sync_status` | Progress of the running sync: `{running, done, total, failed, started_at, finished_at}`. Kept in memory, so it resets when the api restarts |
| POST | `/api/library/refresh-failed` | `refresh_failed_logic` | Retries sync for items stuck in "Loading..." state |

#### How "Add to Library" Works

1. User searches TMDB via the search bar
2. Frontend calls `POST /api/library/add` with `{tmdb_id, media_type}`
3. Backend creates a **stub record** with `title="Loading..."` and assigns a UUID
4. Backend returns immediately with the local ID
5. A **FastAPI BackgroundTask** runs `background_sync()` which:
   - Creates its own `SessionLocal()` DB session
   - Calls `sync_single_show()` or `sync_single_movie()` to fetch full metadata
   - Restoring a removed title (`POST /{shows|movies}/{id}/restore`) uses the same `background_sync()`
6. Frontend polls the detail endpoint with up to 15 retries (1s intervals) until `title !== "Loading..."`

### 5.4 TMDB Synchronization

**Files:**
- `app/services/tmdb_client.py` — httpx clients (5 transport retries on connection errors) and TMDB endpoint wrappers
- `app/services/tmdb_mapper.py` — Maps TMDB JSON response fields to SQLAlchemy model attributes
- `app/services/tmdb_sync.py` — Orchestrates the full sync for a show or movie

#### Show Sync Flow (`sync_single_show`)

1. If `tmdb_id` is missing, attempt to resolve via `tvdb_id` → TMDB `/find` or `imdb_id` → TMDB `/find`
2. Fetch full show details from `GET /3/tv/{tmdb_id}?append_to_response=external_ids`
3. Map metadata: title, overview, poster, year, language, country, genres (via `get_or_create_genre`)
4. Iterate over seasons in the API response:
   - Create or update `Season` records
   - Fetch full season details from `GET /3/tv/{tmdb_id}/season/{number}`
   - For each episode: create or update `Episode` record (name, air_date, runtime)
   - Crucially: **preserves existing `is_watched` state** — only creates new episodes as `is_watched=False`
5. `refresh_show_statuses()` re-derives the status (stopped shows are left alone)
6. Rate-limited with `asyncio.sleep(0.05)` between API calls

#### Movie Sync Flow (`sync_single_movie`)

Same ID resolution strategy, then:
1. Fetch `GET /3/movie/{tmdb_id}`
2. Map metadata including `runtime`
3. Commit

### 5.5 Data Import Pipeline

**Router:** `app/routers/export.py` (import endpoint)  
**Service:** `app/services/import_service.py`

#### Import Formats

| Format | Detection | Handler |
|---|---|---|
| `.zip` (GDPR archive) | File extension | `handle_tvtime_zip_import()` |
| `.json` (legacy TVTime array) | `isinstance(data, list)` + filename contains `movies`/`series`/`lists` | `import_movies()`, `import_shows()`, `import_lists()` |
| `.json` (native backup) | `isinstance(data, dict)` with known keys | Direct `db.merge()` per table |
| `.csv` (GDPR episode ratings) | Inside ZIP, filename `ratings-3-prod-episode_votes.csv`, matched by episode TVDB id | `import_ratings_csv()` |
| `.csv` (GDPR movie ratings) | Inside ZIP, filename `ratings-live-votes.csv`, matched by movie `uuid` | `import_movie_ratings_csv()` |

**GDPR rating scale:** `vote_key` ends in the id of one of TV Time's five rating wordings, not a score: `1` bad → 1★, `27` ok → 2★, `28` good → 3★, `29` great → 4★, `3` wow → 5★ (`TVTIME_VOTE_STARS`). Other ids are skipped. Ratings upsert by `source_vote_key`, so re-importing is safe. `emotions-*-votes.csv` look the same but hold emoji reactions: never import them as ratings. Migration `b8f2d6e41a07` re-derived stars for rows imported under the old reading (which took the id as the score).

#### Import Shows Pipeline (`import_shows`)

1. Parse each show object from the TVTime JSON format
2. **Status mapping** — legacy statuses are converted:
   - `watch_later` → `not_started_yet`
   - All others map directly
3. Create `Show` record (merge by UUID to handle re-imports)
4. For each season → create `Season` record (merge by `show_id` + `season_number`)
5. For each episode → create `Episode` record with `is_watched`, `watched_count`
6. For watched episodes → create `EpisodeWatchLog` entries:
   - `source="json_export"`
   - `raw_key=f"export-ep-{tvdb_id}-{i}"` for deduplication
   - `is_backfilled=True`
7. Handles **duplicate episode numbers** within a season (seen_eps dict prevents overwrites)

#### Database Reset

The import endpoint accepts `reset_db=True` which issues:
```sql
TRUNCATE TABLE list_items, lists, episode_ratings, movie_ratings, 
  episode_watch_log, movie_watch_log, episodes, seasons, shows, 
  movies, show_genres, movie_genres, genres CASCADE;
```

### 5.6 Data Export

**Endpoint:** `GET /api/export`

Serializes ALL tables into a single JSON file. Strips TMDB-derived metadata fields (overview, poster_path, year, language, etc.) to keep the export lean — these are re-fetched on import via TMDB sync. Returns as a downloadable attachment with `Content-Disposition` header.

### 5.7 Dashboard & Statistics

**Router:** `app/routers/dashboard.py` — `/api/dashboard/stats` (lightweight counts)  
**Router:** `app/routers/stats.py` — `/api/stats` (detailed breakdown)

#### Dashboard Stats (`/api/dashboard/stats`)
Simple counts: show_count, movie_count, total episodes watched (from cached `is_watched`), total movie watches.

#### Full Stats (`/api/stats`)
Detailed breakdown used by the dashboard page:

| Category | Metrics |
|---|---|
| **Shows** | total, up_to_date, continuing, stopped, not_started |
| **Episodes** | total, watched, watch_time (sum of runtime), rewatch_time, time_to_complete (unwatched eps in non-stopped shows) |
| **Movies** | total, watched, watch_time, rewatch_time, watchlist (unwatched count) |
| **first_watched_at** | earliest `watched_at` across the episode and movie watch logs (ISO string, or null), so the dashboard can put the totals in context |

All times are in **minutes** (raw runtime values from TMDB). The dashboard shows them with `formatDuration()` (one unit: "88 days") and `formatHours()` ("2,116h"), plus a daily average and a share of all time since `first_watched_at`.

### 5.8 Lists

**Router:** `app/routers/lists.py`

| Method | Path | Description |
|---|---|---|
| GET | `/api/lists` | Returns all lists with items, eager-loaded show/movie relations |
| POST | `/api/lists` | Creates a list. A blank name is rejected with 400 "Give the list a name" |
| PATCH | `/api/lists/{id}` | Updates list name/description (same blank-name rule) |
| POST | `/api/lists/{id}/items` | Adds an entry: `{item_type, local_id}` for a library title, or `{item_type, external_title, custom_order}` to put back an unmatched entry (used by Undo) |
| PATCH | `/api/lists/{id}/items/{item_id}/match` | Links an unmatched entry to a library title `{item_type, local_id}`. If the list already holds that title, the entry is dropped as a duplicate |
| DELETE | `/api/lists/{id}/items?item_type&local_id` | Removes an entry by its library show/movie id (used from the media detail view) |
| DELETE | `/api/lists/{id}/items/{item_id}` | Removes an entry by list item id. Also works for entries that were never matched to a library title (`external_title` only) |

The GET endpoint is complex: it joins through `ListItem` → `Show`/`Movie`, then batch-fetches show stats via `_get_show_stats()`, and manually serializes the result (not using Pydantic's `from_attributes` due to the computed fields).

---

## 6. Frontend — Feature-by-Feature

### 6.1 Application Shell

**File:** `frontend/src/app/layout.tsx` (Server Component)

The root layout provides:
- **Top navigation bar** with: Logo link, SearchBar (center), nav links (Movies, Shows, Lists), ThemeToggle, SettingsDropdown
- **Theme initialization script** — A blocking `<script>` runs before paint to read `localStorage.theme` or `prefers-color-scheme` and set `data-theme` attribute. This prevents flash-of-wrong-theme (FOWT).
- **Toast provider** — `react-hot-toast` `<Toaster>` positioned at bottom-center, styled with CSS variables
- **Fonts** — Inter and JetBrains Mono come from `next/font/google`: downloaded at build time (so `npm run build` / the docker build need network once) and served by the app itself, with Inter preloaded. They set `--font-inter` / `--font-jetbrains-mono` on `<html>`, which `--font-sans` / `--font-mono` in `variables.css` use. NOTE: don't go back to a Google Fonts `@import` in CSS: it's a render-blocking request to another host and delayed the first paint by ~130–250ms in measurements.

### 6.2 Dashboard (Home Page)

**File:** `frontend/src/app/page.tsx` (Server Component)

This is a **Next.js Server Component** — it fetches `/api/stats` server-side with `cache: 'no-store'` (always fresh).

Layout: Two-column grid:
- **Left column:** `DashboardShowsStats` and `DashboardMoviesStats`, each a `FlipCard` (collectible-card style, 3D flip on click or via its flip button; idle wobble every 6s that stops on hover/focus/flip and under reduced motion). Front: the total and a `HoverStackedBar` of statuses. Back: the `TimeSpent` block. The hidden face is `inert`. On screens 960px and wider the dashboard fits the viewport: the page and this column never scroll (`FitHeight` scales the column slightly on short screens), and only the Recently Watched grid scrolls inside its panel
- **Right column:** Hero section with total watch time (if watches exist but no runtimes yet, it says to sync instead of "0 minutes"), then `WatchShelf`, which is only **Recently watched** (last 30 titles, `/api/dashboard/recent?limit=30`, logic in `app/services/dashboard_service.py`), shown as `RecentReel`: small posters on one loop over two rows (top runs left, bottom runs right, the turns happen off-screen), so a title is never on screen twice; moved by a requestAnimationFrame loop that sets transforms directly; plain grid under reduced motion. `/api/shows/dashboard` (watching / upcoming) is no longer used by the dashboard. Times on the stat cards and in the greeting use `formatDaysHours` (days and hours only). Stats and recent are fetched on the server in parallel. It calls `router.refresh()` on `library-updated` so the server-rendered data stays current

### 6.3 Shows Page

**Files:** `frontend/src/app/shows/page.tsx` (server shell with metadata + Suspense) → `components/library/LibraryPage.tsx` (client, shared with Movies)

Uses `useLibrary('show')` which:
1. Fetches all shows from `/api/shows?limit=5000` on mount
2. Listens for `library-updated` window events to refresh
3. Provides memoized filter/sort pipelines:
   - **Status filters:** All, Watching (`continuing`), Up to date, Not started, Stopped, Favorites, Rewatched (names from `utils/labels.ts`)
   - **Facet filters:** Genre, Language, Country (dynamically derived from current dataset)
   - **Sort options:** Recent Activity (default: `last_activity_at` desc, the later of date added and last watch, computed by the list endpoints from the watch logs via `app/services/activity.py`; deliberately *not* `updated_at`, which a TMDB sync also bumps), A–Z, Newest first, Oldest first
4. Keeps every filter and the sort in the URL (`?status=&genre=&lang=&country=&sort=`, via `history.replaceState`) so refresh and Back keep your place. There's no title filter here on purpose: the nav search already finds titles in your library (`/api/library/search/local`). The open title is `?open=<id>` (pushState), so Back closes the modal

An empty result shows what's filtered with a **Clear filters** button; the header shows "x of y".

**Virtualization:** Uses `IntersectionObserver` to progressively render 50 items at a time (infinite scroll).

Grid: CSS Grid with `repeat(auto-fill, minmax(200px, 1fr))` — typically 5-6 columns.

### 6.4 Movies Page

**File:** `frontend/src/app/movies/page.tsx` (Client Component)

Same `LibraryPage`, with `useLibrary('movie')`. Filter options differ:
- **Status filters:** All, Watched, Watchlist, Favorites, Rewatched
- Same facet filters and sort options

### 6.5 Lists Page

**File:** `frontend/src/app/lists/page.tsx` (Client Component)

Uses `useLists()` hook. Displays each list as a `ListRow` with horizontal scroll of items. The list name is a button that opens `ListModal`. Rename and Delete live only inside `ListModal`, in its ⋯ `MenuButton` (`onRename` / `onDelete` call back to the page, which owns `ListFormDialog` and the `confirmAction` for delete). `ListModal` has three modes: browse, reorder (drag) and edit ("Remove titles": × asks with `confirmAction`, removes the entry, then offers an Undo toast that restores it). Its header actions are all `btn btn-outline btn-sm`; Done in reorder/edit mode is `btn-primary`. Unmatched entries (only an `external_title`) open `MatchPicker`, which searches TMDB, adds the pick to the library and links the entry. Clicking a matched item opens `MediaModal`.

### 6.6 Media Detail Modal

**File:** `frontend/src/components/media/MediaModal.tsx`

The universal detail view. When opened:
1. Fetches `/api/shows/{id}` or `/api/movies/{id}`
2. If the response has `title === "Loading..."` (newly added, sync in progress), it retries every 1s up to 15 times
3. Layout: Horizontal split
   - **Left panel** (`MediaDetailsHeader`): Poster (from 1024px up; smaller screens get a mini poster in the heading and the panel stacks above the seasons), `RatingCard` (movies: stars plus the word for the rating, Bad/Okay/Good/Great/Wow from `RATING_WORDS`; shows: big average with its word and a 1–5 histogram of your episode ratings), actions (**Next up** for shows, **Mark watched** / **Watched ×N** for movies, Favorite, Add to list, a status pill that toggles Stopped on one click and resumes on the next (its tooltip explains the status, from `SHOW_STATUS_HINT`), Remove: asks with `confirmAction`, then offers Undo), fact chips, overview, "View on TMDB" on its own line, editable review box (Escape cancels)
   - A removed title opens a short view with **Add back to library**
   - **Right panel** (shows only): `SeasonList` accordion with episode rows
4. **Back / forward arrows:** optional `sequence: TitleRef[]` (`{id, type, title?}`, `types/media.ts`) and `onNavigate`. When the open title is in `sequence`, ‹ › buttons sit on the scrim outside the card, left and right of it (passed to `Dialog` as `outside`, which keeps Tab cycling through them; under 600px they sit under the card, prev left and next right) and ← → step too, except when focus is in a field, star rating, menu, or a dialog stacked on top. Stepping keeps the shown title up, dimmed and `inert` (`is-switching`), until the next one loads, instead of the skeleton; content is keyed by title so edit state never carries over. If the review textarea has unsaved text (`data-unsaved`) it asks with `confirmAction` first. Callers: `LibraryPage` (the filtered, sorted grid; replaces `?open=` with a fresh history state, since Next won't sync `useSearchParams` for a state carrying its own keys), Lists page (the preview row's or `ListModal`'s matched entries, `itemTitleRefs` in `useLists.ts`), `WatchShelf` (the reel), `PosterWall` (the wall, each title once). Search opens titles without a sequence, so no arrows.

### 6.7 Season/Episode Hierarchy

**Files:** `SeasonList.tsx` → `SeasonAccordion.tsx` → `EpisodeRow.tsx`

- Seasons are sorted with specials (season 0) pushed to the bottom
- Each season header shows watched/total count and a bulk toggle button. A season with no episodes yet reads "Not aired yet" and doesn't open; one whose episodes all air later reads "8 episodes · airs Jan 7, 2027". Neither has the toggle until something in it is watched. A thin bar on each header's bottom edge shows the watched share: blue while watching, green when the season is done, red while the show is stopped
- Episode rows show: number, name, air date, runtime, watch status circle, rating stars
- **Optimistic updates:** When toggling watch status, the local state is updated immediately, then the API call fires. If the API returns success with a `show_status`, the show's status badge updates without a full re-fetch.
- **Unwatch or rewatch:** clicking a watched episode/season asks with `chooseAction` (Unwatch / Rewatch / Cancel)
- **Next up and "up to here":** the season holding `next_episode_id` opens first and scrolls to it. "Up to here" (after the first unwatched episode) calls `watch-up-to`
- **Unaired episodes** are dimmed and read "Airs Jan 7"; they can't be marked watched
- Season headers are real buttons (`aria-expanded`), so the keyboard works
- Logic lives in `hooks/useEpisodeActions.ts`

### 6.8 Search

**Files:** `SearchBar.tsx` → `SearchResultsDropdown.tsx` → `SearchPreviewModal.tsx`

- **Debounced search** — 300ms debounce, then `/api/library/search/local` and `/api/library/search/tmdb` run in parallel (older requests are aborted). Library matches show first under "In your library", TMDB results under "From TMDB" when they land; if TMDB is down a note says so
- ARIA combobox: arrow keys move, Enter opens, Escape closes the list (or clears the box when it's already closed)
- Results show poster, title, year, media type, and `in_library` badge
- **Click behavior:**
  - Item already in library → opens `MediaModal` with `local_id`
  - Item NOT in library → opens `SearchPreviewModal` with "Add to Library" button
- **Add flow:** Calls `POST /api/library/add`, shows loading toast, then:
  - If in preview → closes preview, opens full `MediaModal`
  - Dispatches `library-updated` event to refresh all hooks

### 6.9 Settings

**File:** `SettingsDropdown.tsx`

Gear icon dropdown with three actions:
- **Export** — `GET /api/export`, downloads JSON file via programmatic `<a>` click
- **Import** — Opens native file picker (`.json` or `.zip`), then asks Merge or "Replace library…" (`chooseAction`); replacing asks a second time. The import queues a full TMDB sync on its own (`sync_started: true` in the response)
- **Sync library** — `POST /api/library/sync-all`; the menu then shows "x / y synced" from `useSyncStatus` (polls `/library/sync-status` every 2s) and a "Library synced" toast at the end

### 6.10 Theme System

**File:** `ThemeToggle.tsx` + `variables.css`

A Light / Dark / System menu. Sets `data-theme` on `<html>`; Light and Dark persist in `localStorage`, System removes the key and follows `prefers-color-scheme`. All colors are CSS custom properties that swap values based on the `data-theme` attribute.

### 6.11 Custom Event Bus

The frontend uses `window.dispatchEvent` / `window.addEventListener` for cross-component communication:

| Event Name | Dispatched By | Listened By | Purpose |
|---|---|---|---|
| `library-updated` | Any mutation (watch, favorite, add, import, delete) | `useLibrary`, `useLists` hooks, the list modal, the dashboard (`router.refresh()`) | Triggers full data re-fetch. Send it with `notifyLibraryUpdated()` from `utils/api.ts` |
| `show-rating-updated` | `SeasonList` (after episode rating) | `MediaDetailsHeader` | Updates show-level aggregate rating |
| `open-search` | (Not currently dispatched) | `SearchBar` | Programmatically opens search with a query |

---

## 7. Cross-Cutting Concerns

### 7.1 CORS

**File:** `app/main.py` (lines 24-30)

```python
CORSMiddleware(
    allow_origins=[os.getenv("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

Locked to `localhost:3000` by default. If the frontend runs on a different port/host, CORS will block all requests.

### 7.2 Authentication & Security

**There is none.** This is a single-user, localhost-only application. No auth, no RBAC, no session management. The README explicitly states: "don't deploy this publicly as-is."

### 7.3 Database Session Management

**File:** `app/db/database.py`

Standard SQLAlchemy pattern:
- `SessionLocal` factory bound to `engine`
- `get_db()` generator used as a FastAPI `Depends()` dependency — yields a session, closes in `finally`
- Background tasks create their own sessions via `SessionLocal()` directly (not via `get_db()`)

### 7.4 Error Handling

- **Routers** wrap service calls in `try/except`, returning HTTP 404 for not-found and 500 for database errors
- **Services** catch `SQLAlchemyError`, rollback, and re-raise
- **TMDB calls** silently catch exceptions and print to stdout — failed syncs leave items in "Loading..." state
- **Import** catches all exceptions per-item and continues (`print(f"Skipping ...")`)

### 7.5 Logging

**Currently:** Only `print()` statements. No structured logging framework. Log output goes to uvicorn's stdout.

### 7.6 Caching

**No application-level caching.** The only "caching" is the derived fields on `episodes` and `movies` (`is_watched`, `watched_count`, `last_watched_at`) which are maintained as computed denormalizations of the watch log tables.

### 7.7 Rate Limiting

**TMDB API rate limiting** is handled by:
1. Sequential sync with an explicit `asyncio.sleep(0.05)` between API calls — keeps bulk sync well under TMDB's limit. NOTE: httpx transport retries only cover connection errors, not 429/5xx responses
2. Genre lists fetched once per sync-all instead of once per title
3. The sync being a background task (doesn't block the user)

**No rate limiting on the application's own API** — unnecessary for single-user localhost usage.

---

## 8. Feature Interaction Map

```mermaid
graph TB
    subgraph "Data Ingestion"
        IMP["Import (JSON/ZIP)"]
        SEARCH["TMDB Search & Add"]
    end

    subgraph "Core Library"
        SHOWS["Show Library"]
        MOVIES["Movie Library"]
        LISTS["Lists"]
    end

    subgraph "Metadata"
        SYNC["TMDB Sync"]
        GENRES["Genre System"]
    end

    subgraph "User Interactions"
        WATCH["Watch Tracking"]
        FAV["Favorites"]
        RATE["Ratings"]
        REVIEW["Reviews/Comments"]
        STATUS["Show Status"]
    end

    subgraph "Analytics"
        DASH["Dashboard Stats"]
        STATS["Full Statistics"]
    end

    subgraph "Data Management"
        EXP["Export"]
    end

    IMP -->|"Creates shows, movies,<br/>episodes, watch logs"| SHOWS
    IMP -->|"Creates movies,<br/>watch logs"| MOVIES
    IMP -->|"Creates lists,<br/>list items"| LISTS

    SEARCH -->|"Creates stub record"| SHOWS
    SEARCH -->|"Creates stub record"| MOVIES
    SEARCH -->|"Triggers background"| SYNC

    SYNC -->|"Updates metadata"| SHOWS
    SYNC -->|"Updates metadata"| MOVIES
    SYNC -->|"Creates/updates"| GENRES

    WATCH -->|"Updates cached fields"| SHOWS
    WATCH -->|"Updates cached fields"| MOVIES
    WATCH -->|"Creates log entries"| WATCH
    WATCH -->|"Auto-updates"| STATUS

    RATE -->|"Auto-marks watched"| WATCH
    STATUS -->|"Depends on"| WATCH

    SHOWS -->|"Contributes to"| DASH
    MOVIES -->|"Contributes to"| DASH
    SHOWS -->|"Contributes to"| STATS
    MOVIES -->|"Contributes to"| STATS

    SHOWS -->|"Serialized into"| EXP
    MOVIES -->|"Serialized into"| EXP
    LISTS -->|"Serialized into"| EXP
```

### Critical Interaction: Watch → Status → Stats

1. User marks episode as watched → `EpisodeWatchLog` entry created
2. Episode's cached fields updated (`is_watched=True`, `watched_count++`)
3. `_update_show_status()` runs → may transition show to `up_to_date` or `continuing`
4. Dashboard/stats queries read from cached fields and show status
5. Frontend dispatches `library-updated` → all hooks re-fetch from API

### Critical Interaction: Import → Sync → Display

1. Import creates shows/movies with `tvdb_id`/`imdb_id` but NO `tmdb_id`
2. User triggers "Sync TMDB" from settings
3. Sync resolves `tvdb_id` → `tmdb_id` via TMDB `/find` endpoint
4. Sync fetches full metadata (poster, overview, episodes, etc.)
5. Shows now display with full TMDB enrichment

---

## 9. Things You Must Know Before Changing Code

### 9.1 Cached Fields Are Not The Source of Truth

**The single most critical invariant in this codebase.**

The fields `is_watched`, `watched_count`, and `last_watched_at` on `episodes` and `movies` are **caches** derived from the `episode_watch_log` and `movie_watch_log` tables. The watch log is the append-only, immutable event source.

**Rules:**
- Never write to cached fields without also creating/deleting the corresponding watch log entry
- If you need to know "has this been watched?", the cached field is fine for reads
- If you need to know "how many times?" or "when exactly?", query the watch log

**Where this is enforced:** `shows_service.toggle_episode_watched()`, `movies_service.toggle_movie_watched()`, `shows_service.rate_episode()`, `movies_service.rate_movie()`

**Where this could break:** Any new code that sets `episode.is_watched = True` without creating an `EpisodeWatchLog` entry.

### 9.2 Soft Delete vs Hard Delete

**Current behavior (shows):** `delete_show()` always sets `is_removed=True` regardless of watch history. The README says "never watched → hard delete, watched at least once → soft delete" but the **code** (`shows_service.delete_show()`) always soft-deletes.

**Current behavior (movies):** `delete_movie()` also always soft-deletes.

**Implication:** Deleted items remain in the database indefinitely. The partial indexes (`ix_shows_active_id`, `ix_movies_active_id`) optimize queries to skip removed items.

### 9.3 Show Status Auto-Transitions

The function `_update_show_status()` in `shows_service.py` automatically changes show status based on watch progress. This runs after:
- Toggling an episode watched
- Toggling a season watched
- TMDB sync and reads of the show (via `refresh_show_statuses`, which skips `stopped`)

**The transition rules (`_derive_status`):**
- Every aired, non-special episode watched → `up_to_date`
- Some watched → `continuing`
- Zero watched → `not_started_yet`

**Gotcha:** If a user manually sets status to `stopped`, watching any episode will auto-transition it to `continuing`. This is intentional but may surprise users.

### 9.4 The "Loading..." Sentinel Value

When a new item is added via TMDB search, it's created with `title="Loading..."`. This acts as a sentinel:
- The frontend detects this and retries up to 15 times
- The `refresh_failed_logic()` function finds items with this title
- If TMDB sync fails, the item remains stuck in this state forever until manually refreshed

### 9.5 TMDB ID Resolution Chain

Items imported from TVTime have `tvdb_id` and/or `imdb_id` but NOT `tmdb_id`. The sync resolves these:
1. Try `tvdb_id` → TMDB `/find/{tvdb_id}?external_source=tvdb_id`
2. If no result, try `imdb_id` → TMDB `/find/{imdb_id}?external_source=imdb_id`
3. If still no result, the item can never be synced

### 9.6 Season Toggle Bug (Partial)

In `toggle_season_watched()`, when unwatching a season (all currently watched), the code toggles `is_watched` on episodes but **does not delete the watch log entries** for those episodes. This creates drift between the cached fields and the watch log.

Compare with `toggle_episode_watched(action="unwatch")` which **does** delete watch log entries.

### 9.7 Comments Are Not Upserted

`add_show_comment()` and `add_movie_comment()` always create a **new** `Comment` row. Repeated reviews create multiple rows. The detail view reads only the **latest** (ordered by `created_at desc`). Old comments are orphaned but still in the database.

### 9.8 Specials Handling

- Episodes with `is_special=True` are excluded from all watch statistics (`_get_show_stats`)
- Season 0 is always marked as `is_specials=True`
- In the frontend, specials seasons are sorted to the bottom of the season list

### 9.9 Export Strips TMDB Metadata

The export endpoint (`serialize_row`) deliberately removes TMDB-derived fields: `overview`, `poster_path`, `year`, `language`, `country`, `air_date`, `is_special`, `is_specials`, `runtime`, `genres`. This means re-importing requires a TMDB sync to restore posters and metadata.

### 9.10 Rating Side Effects

Both `rate_episode()` and `rate_movie()` have a **side effect**: if the item is currently unwatched and a non-zero rating is submitted, the item is automatically marked as watched (with a new watch log entry). Setting rating to 0 deletes the rating but does NOT un-watch the item.

### 9.11 No Pagination for Library Views

The frontend fetches ALL shows/movies in a single request (`?limit=5000`). Filtering and sorting happen entirely client-side. This works because it's single-user with a bounded dataset, but would not scale to thousands of titles without server-side pagination.

### 9.12 Custom Event Bus Coupling

All data hooks (`useLibrary`, `useLists`) listen for the `library-updated` window event and do a **full re-fetch** when it fires. Any mutation that dispatches this event causes a separate API call per mounted hook. This is simple but not efficient.

---

## 10. Technical Reference & Glossary

### Domain Terms

| Term | Definition |
|---|---|
| **TVTime** | The original TV show tracking mobile app that shut down. The source of the user's legacy data. |
| **TMDB** | The Movie Database — the external API used for all metadata enrichment |
| **GDPR Export** | A ZIP archive that TVTime provided to comply with EU GDPR data portability requirements. Contains JSON and CSV files. |
| **Watch Log** | The append-only event table that records each individual watch event with timestamp |
| **Cached Field** | A denormalized field on `episodes`/`movies` that mirrors data from the watch log for fast reads |
| **Soft Delete** | Setting `is_removed=True` without deleting the database row |
| **Backfilled** | Watch log entries created from imported data (not real-time user actions). Marked with `is_backfilled=True`. |
| **Specials** | Special episodes (Season 0). Excluded from all statistics. |
| **Status** | A show's tracking state: `up_to_date`, `continuing`, `stopped`, `not_started_yet` |
| **Raw Key** | A deduplication key on watch log entries (`raw_key` column) to prevent duplicate imports |
| **Stub Record** | A record created with `title="Loading..."` while waiting for TMDB background sync |

### Key Classes & Functions

#### Backend — Models (`app/db/models.py`)

| Class | Table | Lines | Notes |
|---|---|---|---|
| `Show` | `shows` | 34-69 | Core show entity with partial index |
| `Season` | `seasons` | 71-86 | Unique on (`show_id`, `season_number`) |
| `Episode` | `episodes` | 88-114 | Contains cached watch fields |
| `Movie` | `movies` | 116-154 | Contains cached watch fields + runtime |
| `EpisodeWatchLog` | `episode_watch_log` | 156-174 | Source of truth for episode watches |
| `MovieWatchLog` | `movie_watch_log` | 176-194 | Source of truth for movie watches |
| `EpisodeRating` | `episode_ratings` | 196-204 | Numeric(3,1) precision |
| `MovieRating` | `movie_ratings` | 206-214 | Same schema as episode ratings |
| `Comment` | `comments` | 216-227 | Polymorphic (exactly one of show_id/movie_id) |
| `List` | `lists` | 255-264 | Custom curated lists |
| `ListItem` | `list_items` | 266-286 | Items within lists, optionally linked to show/movie |

#### Backend — Services

| Function | File | Purpose |
|---|---|---|
| `_get_show_stats(db, show_ids)` | `shows_service.py` | Batch episode stat computation |
| `_serialize_show(show, stats_map)` | `shows_service.py` | ORM → dict conversion |
| `_update_show_status(show_id, db)` | `shows_service.py` | Auto-transitions show status |
| `toggle_episode_watched(db, ep_id, action)` | `shows_service.py` | Episode watch/unwatch/rewatch |
| `toggle_season_watched(db, show_id, season_id)` | `shows_service.py` | Batch season watch toggle |
| `_serialize_movie(movie)` | `movies_service.py` | ORM → dict conversion |
| `toggle_movie_watched(db, movie_id, action)` | `movies_service.py` | Movie watch/unwatch/rewatch |
| `search_tmdb_logic(q, db)` | `library_service.py` | TMDB multi-search with library annotation |
| `add_to_library_logic(req, bg, db)` | `library_service.py` | Create stub + trigger background sync |
| `background_sync(media_type, item_id)` | `library_service.py` | Background TMDB sync for single item |
| `background_sync_all()` | `library_service.py` | Background TMDB sync for entire library |
| `import_shows(db, data)` | `import_service.py` | TVTime JSON → Shows/Seasons/Episodes/WatchLogs |
| `import_movies(db, data)` | `import_service.py` | TVTime JSON → Movies/WatchLogs |
| `import_lists(db, data)` | `import_service.py` | TVTime JSON → Lists/ListItems |
| `handle_tvtime_zip_import(db, bytes)` | `import_service.py` | Unzip and dispatch to importers |
| `sync_single_show(show, session, db)` | `tmdb_sync.py` | Full show sync with seasons/episodes |
| `sync_single_movie(movie, session, db)` | `tmdb_sync.py` | Full movie metadata sync |
| `map_show_metadata(show, data, genres, db)` | `tmdb_mapper.py` | TMDB JSON → Show model fields |
| `map_movie_metadata(movie, data, genres, db)` | `tmdb_mapper.py` | TMDB JSON → Movie model fields |

#### Frontend — Components

| Component | File | Purpose |
|---|---|---|
| `MediaCard` | `components/media/MediaCard.tsx` | Poster card for grid views with status/favorite icons |
| `MediaModal` | `components/media/MediaModal.tsx` | Detail overlay (fetches full data, retries for "Loading...") |
| `MediaDetailsHeader` | `components/media/MediaDetailsHeader.tsx` | Left panel: poster, rating, actions, overview, review |
| `RatingStars` | `components/media/RatingStars.tsx` | Interactive 5-star rating widget |
| `SeasonList` | `components/seasons/SeasonList.tsx` | Season accordion container with optimistic updates |
| `SeasonAccordion` | `components/seasons/SeasonAccordion.tsx` | Individual season header with watch toggle |
| `EpisodeRow` | `components/seasons/EpisodeRow.tsx` | Episode row with watch/rate interactions |
| `SearchBar` | `components/search/SearchBar.tsx` | Global search: own library first, then TMDB; ARIA combobox |
| `SearchResultsDropdown` | `components/search/SearchResultsDropdown.tsx` | Dropdown results list |
| `SearchPreviewModal` | `components/search/SearchPreviewModal.tsx` | Preview for items not in library |
| `DashboardShowsStats` | `components/dashboard/DashboardShowsStats.tsx` | Shows flip card: count + statuses / time spent |
| `DashboardMoviesStats` | `components/dashboard/DashboardMoviesStats.tsx` | Movies flip card: count + statuses / time spent |
| `HoverStackedBar` | `components/dashboard/HoverStackedBar.tsx` | Interactive stacked bar chart |
| `ListRow` | `components/lists/ListRow.tsx` | Horizontal list preview |
| `ListModal` | `components/lists/ListModal.tsx` | Full list detail modal |
| `SettingsDropdown` | `components/settings/SettingsDropdown.tsx` | Settings menu (import/export/sync) |
| `ThemeToggle` | `components/ui/ThemeToggle.tsx` | Light / Dark / System menu |
| `Dropdown` | `components/ui/Dropdown.tsx` | Value picker (role listbox) built on `MenuButton` |
| `MenuButton` | `components/ui/MenuButton.tsx` | Popover menu: arrow keys, Escape, click outside |
| `Dialog` | `components/ui/Dialog.tsx` | Base for every modal (portal, Escape stack, focus trap, scroll lock, return focus) |
| `ConfirmHost` / `confirmAction` / `chooseAction` | `components/ui/ConfirmDialog.tsx` | Promise-based confirm and pick-one dialogs |
| `undoToast` | `components/ui/undoToast.tsx` | Toast with an Undo button (6s) |
| `Poster` | `components/media/Poster.tsx` | TMDB poster at the right size, fallback tile when missing |
| `StatusBadge` / `BadgeLegend` | `components/media/StatusBadge.tsx` | Card status icons and their legend |
| `LibraryPage` | `components/library/LibraryPage.tsx` | Shared Shows / Movies page |
| `WatchShelf` | `components/dashboard/WatchShelf.tsx` | Dashboard Recently watched panel |
| `RecentReel` | `components/dashboard/RecentReel.tsx` | Two-row looping reel for Recently watched |
| `FlipCard` | `components/dashboard/FlipCard.tsx` | Two-sided flip card used by the dashboard stats |
| `MatchPicker` | `components/lists/MatchPicker.tsx` | Link an unmatched list entry to a TMDB title |
| `ListFormDialog` | `components/lists/ListFormDialog.tsx` | Create / rename a list |

#### Frontend — Hooks

| Hook | File | Returns |
|---|---|---|
| `useLibrary(kind)` | `hooks/useLibrary.ts` | `{items, visible, loading, error, filters, setFilter, clearFilters, isFiltered, genres, languages, countries, ...}`; filters live in the URL |
| `useLists()` | `hooks/useLists.ts` | `{lists, loading, error, createList, updateList, deleteList, removeListItem, restoreListItem, matchListItem, ...}` |
| `useEpisodeActions(showId, setDetails)` | `hooks/useEpisodeActions.ts` | `{toggleEpisode, toggleSeason, watchUpTo, rateEpisode}` |
| `useSyncStatus()` | `hooks/useSyncStatus.ts` | `{status, running, start, watch}` |

---

## 11. API Reference

### Base URL

```
http://localhost:8000/api
```

### Endpoints

#### Shows

```
GET    /api/shows                          → List[ShowResponse]
GET    /api/shows/{id}                     → ShowDetailResponse
POST   /api/shows/{id}/comment             ← CommentRequest → {status, message}
POST   /api/shows/{id}/status              ← ShowStatusRequest → {status, show_status}
POST   /api/shows/{id}/favorite            → {status, is_favorite}
DELETE /api/shows/{id}                     → {status, message}
POST   /api/shows/{id}/seasons/{sid}/watched → {status, is_watched, show_status}
POST   /api/shows/{id}/episodes/{eid}/watch-up-to → {status, show_status, episode_ids}
```

#### Episodes

```
POST   /api/episodes/{id}/watched          ← WatchActionRequest? → {status, is_watched, show_status}
POST   /api/episodes/{id}/rating           ← RatingRequest → {status, rating, show_rating}
```

#### Movies

```
GET    /api/movies                          → List[MovieResponse]
GET    /api/movies/{id}                     → MovieDetailResponse
POST   /api/movies/{id}/watched            ← WatchActionRequest? → {status, is_watched}
POST   /api/movies/{id}/rating             ← RatingRequest → {status, rating}
POST   /api/movies/{id}/comment            ← CommentRequest → {status, message}
POST   /api/movies/{id}/favorite           → {status, is_favorite}
DELETE /api/movies/{id}                    → {status, message}
```

#### Library

```
GET    /api/library/search/local?q={query} → [...]  (own library, no TMDB)
GET    /api/library/search/tmdb?q={query}  → {results: [...], tmdb_available}
POST   /api/library/add                    ← SearchAddRequest → {status, local_id}
POST   /api/library/sync-all              → {status, message}
GET    /api/library/sync-status           → {running, done, total, failed, started_at, finished_at}
POST   /api/library/refresh-failed        → {status, movies_synced, shows_synced, errors}
```

#### Data

```
GET    /api/export                         → JSON file download
POST   /api/import                         ← multipart (file + reset_db) → {status, message, sync_started}  (queues a full TMDB sync)
```

#### Statistics

```
GET    /api/dashboard/stats               → {shows, movies, total_episodes_watched, total_movies_watched}
GET    /api/recap/years?tz=               → [{year, episodes, movies, minutes}]  (years with any watch, newest first)
GET    /api/recap/{year}?tz=              → {year, timezone, months[12], totals, poster_months}
GET    /api/recap/{year}/{month}?tz=      → {year, month, timezone, totals, poster_months}
       poster_months = [{month, titles: [{type: show|movie, id, title, poster_path, episodes, watches, first_watched_at}]}]
       (one entry per title per month it was watched in, ordered by first watch that month; only months with watches)
       (recap_service.py: counts watch-log rows, so rewatches count each time; buckets by the browser's IANA time zone, validated against pg_timezone_names, UTC fallback; excludes specials and removed titles; minutes = TMDB runtimes, totals.missing_runtime counts watches with none)
GET    /api/dashboard/recent?limit=12     → [{type, id, title, poster_path, watched_at, detail}]  (one entry per title, newest watch first, from the watch logs; detail = last episode "S2 E3" or "Movie")
GET    /api/stats                          → {shows: {...}, episodes: {...}, movies: {...}}
```

#### Lists

```
GET    /api/lists                          → List[ListResponse]
POST   /api/lists                          ← {name, description?} → list  (blank name → 400)
PATCH  /api/lists/{id}                     ← ListUpdateRequest → {status}
DELETE /api/lists/{id}                     → {status}
POST   /api/lists/{id}/items               ← AddListItemRequest → {status}
DELETE /api/lists/{id}/items/{item_id}     → {status}
PATCH  /api/lists/{id}/items/{item_id}/match ← MatchListItemRequest → {status}
```

#### System

```
GET    /                                   → {message: "Welcome to TVTime API"}
GET    /health                             → {status, database}
```

### Request/Response Schemas

**`SearchAddRequest`:** `{tmdb_id: int, media_type: str}`  
**`WatchActionRequest`:** `{action?: "watch" | "unwatch" | "rewatch"}`  
**`RatingRequest`:** `{rating: float}`  *(1-5, or 0 to delete)*  
**`CommentRequest`:** `{comment: str}`  
**`ShowStatusRequest`:** `{status: str}`  *(continuing, stopped, up_to_date, not_started_yet)*  
**`ListUpdateRequest`:** `{name?: str, description?: str}`  
**`AddListItemRequest`:** `{item_type, local_id?}` or `{item_type, external_title, custom_order?}`  
**`MatchListItemRequest`:** `{item_type, local_id}`

### Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string. Use `postgresql+psycopg2://` — SQLAlchemy 2.1+ defaults bare `postgresql://` to psycopg 3, which isn't installed. Overridden inside Docker to point at host `db` |
| `TMDB_API_KEY` | Yes | — | TMDB API v3 key |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS allowed origin |
| `POSTGRES_USER` | No | `postgres` | Docker Compose DB user |
| `POSTGRES_PASSWORD` | No | `postgres` | Docker Compose DB password |
| `POSTGRES_DB` | No | `tvtime` | Docker Compose DB name |
| `NEXT_PUBLIC_API_URL` | Yes (frontend) | — | Backend API URL the *browser* uses (e.g., `http://localhost:8000/api`). Inlined at build time — a Docker build arg |
| `API_INTERNAL_URL` | No (Docker only) | — | API URL for server components inside Docker (`http://api:8000/api`); falls back to `NEXT_PUBLIC_API_URL`. See `frontend/src/utils/serverApiUrl.ts` |
| `TVTIME_WEB_PORT` / `TVTIME_API_PORT` / `TVTIME_DB_PORT` | No | `3000` / `8000` / `5432` | Host side of each port in `docker-compose.yml`. `scripts/launch-setup.*` (run by the `start.*` launchers) moves one to the next free port when another program holds it — a port published by tvtime's own container counts as free — and rewrites `FRONTEND_URL`, `NEXT_PUBLIC_API_URL` or the `DATABASE_URL` port to match. The same scripts check `TMDB_API_KEY` against `/3/configuration` (200 ok, 401 bad, anything else = can't check, carry on) and re-ask when it is missing or bad |

---

> *This document was generated by exhaustive analysis of every file in the TVTime repository. All file paths are relative to the repository root. All function names, class names, and line references correspond to the codebase as of 2026-08-25.*
