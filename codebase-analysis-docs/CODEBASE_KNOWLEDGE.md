# TVTime — Complete Codebase Knowledge Document

> **Generated**: 2026-08-23  
> **Repository Root**: `TVTime/`  
> **Scope**: Every source file in the repository has been read and analyzed.

---

## Table of Contents

1. [High-Level Overview](#1-high-level-overview)
2. [Tech Stack & Dependencies](#2-tech-stack--dependencies)
3. [Repository Map](#3-repository-map)
4. [System Architecture](#4-system-architecture)
5. [Database Schema](#5-database-schema)
6. [Backend Deep Dive](#6-backend-deep-dive)
7. [Frontend Deep Dive](#7-frontend-deep-dive)
8. [Data Ingestion Pipeline](#8-data-ingestion-pipeline)
9. [TMDB Integration](#9-tmdb-integration)
10. [Feature-by-Feature Analysis](#10-feature-by-feature-analysis)
11. [Cross-Feature Interaction Map](#11-cross-feature-interaction-map)
12. [API Reference](#12-api-reference)
13. [Design System](#13-design-system)
14. [Things You Must Know Before Changing Code](#14-things-you-must-know-before-changing-code)
15. [Known Issues & Roadmap](#15-known-issues--roadmap)
16. [Glossary](#16-glossary)

---

## 1. High-Level Overview

### What This Application Is

TVTime is a **self-hosted, personal media tracker** — a local replacement for the TVTime cloud service. It lets a single user import their historical TVTime GDPR/list exports, enrich them with metadata from The Movie Database (TMDB), and manage their movie and TV show watch history through a polished React frontend.

### Target Users

A single power-user who exported their data from TVTime and wants to:
- Own and control their watch history locally.
- Browse, filter, and search their library of thousands of titles.
- Track which episodes and movies they've watched, re-watched, or favorited.
- Add new titles from TMDB search.

### Business Purpose of Each Feature

| Feature | Business Need |
|---|---|
| **Data Import** | Migrate years of watch history from TVTime exports into a normalized local database. |
| **TMDB Enrichment** | Backfill missing metadata (posters, genres, runtimes, episode names) that the export doesn't include. |
| **Library Browsing** | Give the user a fast, filterable view of their massive library (hundreds of shows, hundreds of movies). |
| **Watch Tracking** | Let the user mark episodes and movies as watched/unwatched, with full audit logging. |
| **Favorite/Rewatch Tracking** | Surface titles the user has rewatched or favorited for quick access. |
| **TMDB Search & Add** | Discover and add new titles not already in the library. |
| **Dashboard Stats** | Provide a high-level summary ("You've watched X episodes across Y shows"). |
| **Dark/Light Theme** | Personal preference UX for comfortable browsing. |

---

## 2. Tech Stack & Dependencies

### Backend (Python)

| Dependency | Purpose | File |
|---|---|---|
| `fastapi` | REST API framework | `app/main.py` |
| `uvicorn[standard]` | ASGI server | CLI invocation |
| `sqlalchemy` | ORM and query builder | `app/db/models.py`, `app/db/database.py` |
| `psycopg2-binary` | PostgreSQL driver | `app/db/database.py` |
| `alembic` | Database migrations | `alembic/` |
| `python-dotenv` | `.env` loading | `app/db/database.py`, `app/services/tmdb_client.py` |
| `pandas` | CSV parsing for GDPR imports | `scripts/import_data.py` |
| `requests` | HTTP client for TMDB API | `app/services/tmdb_client.py` |
| `python-dateutil` | Flexible date parsing | `scripts/import_data.py` |

### Frontend (TypeScript/React)

| Dependency | Purpose | File |
|---|---|---|
| `next` 16.3.2 | React framework (App Router) | `frontend/package.json` |
| `react` / `react-dom` 19.2.8 | UI library | `frontend/package.json` |
| `lucide-react` | Icon library | `frontend/src/components/*.tsx` |
| `typescript` ^5 | Type safety | `frontend/tsconfig.json` |

### Infrastructure

| Tool | Purpose | File |
|---|---|---|
| PostgreSQL 15-alpine | Primary database | `docker-compose.yml` |
| Docker Compose | Database container management | `docker-compose.yml` |

### Environment Variables

Defined in `.env` (template at `.env.example`):

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g., `postgresql://postgres:postgres@localhost:5432/tvtime`) |
| `TMDB_API_KEY` | Yes | API key for TMDB metadata enrichment |
| `POSTGRES_USER` | Docker | Docker Compose DB user |
| `POSTGRES_PASSWORD` | Docker | Docker Compose DB password |
| `POSTGRES_DB` | Docker | Docker Compose DB name |

Frontend env (in `frontend/.env.local`):

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | Backend API base URL (e.g., `http://localhost:8000/api`) |

---

## 3. Repository Map

```
TVTime/
├── app/                          # FastAPI backend application
│   ├── __init__.py               # Package marker
│   ├── main.py                   # Entry point: FastAPI app, CORS, router inclusion, health check
│   ├── schemas.py                # Pydantic models for request/response serialization
│   ├── db/
│   │   ├── database.py           # SQLAlchemy engine, SessionLocal, get_db dependency
│   │   └── models.py             # 16-table ORM schema (Show, Movie, Episode, WatchLog, etc.)
│   ├── routers/
│   │   ├── shows.py              # CRUD + watch tracking for TV shows, seasons, episodes
│   │   ├── movies.py             # CRUD + watch tracking for movies
│   │   ├── dashboard.py          # Read-only aggregated statistics
│   │   └── library.py            # TMDB search + add-to-library + refresh-failed
│   └── services/
│       ├── tmdb_client.py        # HTTP session with retry logic, genre fetching, external ID lookup
│       └── tmdb_sync.py          # Full metadata sync (show→seasons→episodes, movie details)
│
├── alembic/                      # Database migrations
│   ├── env.py                    # Alembic environment (loads .env, targets app.db.models.Base)
│   └── versions/
│       └── 5f67dfe889e1_full_schema_consolidation.py  # Single consolidated migration
│
├── scripts/
│   ├── import_data.py            # Monolithic data importer (movies, shows, lists, ratings from exports)
│   ├── reset_db.py               # Drops and recreates public schema
│   └── test_tmdb.py              # Quick TMDB API connectivity test
│
├── frontend/                     # Next.js React frontend
│   ├── src/
│   │   ├── app/
│   │   │   ├── globals.css       # Design system: CSS variables, typography, components
│   │   │   ├── layout.tsx        # Root layout: nav bar, search, theme toggle
│   │   │   ├── page.tsx          # Dashboard: server-side stats fetch
│   │   │   ├── shows/page.tsx    # Shows grid: filters, infinite scroll, modal
│   │   │   └── movies/page.tsx   # Movies grid: filters, infinite scroll, modal
│   │   ├── components/
│   │   │   ├── MediaCard.tsx     # Poster card for grid display
│   │   │   ├── MediaModal.tsx    # Detail modal (fetches show/movie detail API)
│   │   │   ├── MediaDetailsHeader.tsx  # Modal header: poster, tags, favorite, watch toggle
│   │   │   ├── SeasonList.tsx    # Accordion for seasons/episodes with watch toggles
│   │   │   ├── SearchBar.tsx     # Global TMDB search with add-to-library
│   │   │   ├── Dropdown.tsx      # Reusable filter dropdown
│   │   │   ├── ThemeToggle.tsx   # Light/dark mode toggle
│   │   │   ├── RefreshButton.tsx # Re-sync failed TMDB metadata
│   │   │   └── SearchBar.module.css  # Scoped styles for SearchBar
│   │   ├── hooks/
│   │   │   ├── useShows.ts       # Data fetching + filtering + sorting for shows
│   │   │   └── useMovies.ts      # Data fetching + filtering + sorting for movies
│   │   └── types/
│   │       └── media.ts          # TypeScript interfaces (Show, Movie, Episode, Season)
│   ├── package.json
│   └── next.config.ts
│
├── export/                       # TVTime JSON list exports (user-provided)
├── gdpr/                         # TVTime GDPR CSV exports (user-provided)
├── docs/
│   ├── design.md                 # Frontend design specification (tokens, rules)
│   └── notes.md                  # Developer TODO list, bug tracker, roadmap
├── docker-compose.yml            # PostgreSQL container
├── requirements.txt              # Python dependencies
├── .env.example                  # Environment variable template
└── README.md                     # Project documentation
```

---

## 4. System Architecture

### Architecture Diagram

```mermaid
graph TB
    subgraph "User Browser"
        FE["Next.js Frontend<br/>:3000"]
    end

    subgraph "Backend"
        API["FastAPI Server<br/>:8000"]
        SYNC["TMDB Sync Service"]
    end

    subgraph "External"
        TMDB["TMDB API<br/>api.themoviedb.org"]
    end

    subgraph "Infrastructure"
        DB[("PostgreSQL 15<br/>:5432")]
    end

    subgraph "One-Time Scripts"
        IMP["import_data.py"]
        RST["reset_db.py"]
    end

    FE -->|"REST API<br/>/api/*"| API
    API -->|"SQLAlchemy ORM"| DB
    API -->|"Sync calls"| TMDB
    SYNC -->|"Batch sync"| TMDB
    SYNC -->|"Direct ORM"| DB
    IMP -->|"Direct ORM"| DB
    RST -->|"DROP SCHEMA"| DB

    style FE fill:#2563eb,color:#fff
    style API fill:#059669,color:#fff
    style DB fill:#d97706,color:#fff
    style TMDB fill:#dc2626,color:#fff
```

### Data Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Next.js
    participant API as FastAPI
    participant DB as PostgreSQL
    participant TMDB as TMDB API

    Note over U,TMDB: Typical Browse Flow
    U->>FE: Visit /shows
    FE->>API: GET /api/shows?limit=5000
    API->>DB: Query shows + genres (selectinload)
    API->>DB: Query episode stats (batch)
    DB-->>API: Shows + stats
    API-->>FE: JSON array of ShowResponse
    FE-->>U: Render poster grid

    Note over U,TMDB: Search & Add Flow
    U->>FE: Type in search bar
    FE->>API: GET /api/search?q=...
    API->>TMDB: GET /3/search/multi
    TMDB-->>API: Search results
    API->>DB: Check in_library for each
    API-->>FE: Annotated results
    U->>FE: Click "Add"
    FE->>API: POST /api/library/add
    API->>DB: INSERT placeholder
    API->>TMDB: GET /3/tv/{id} (sync)
    TMDB-->>API: Full metadata
    API->>DB: UPDATE with metadata
    API-->>FE: {status: "success"}
```

### Key Architectural Decisions

1. **Strictly Decoupled**: Frontend and backend are separate processes. The frontend is a pure API consumer with no server-side mutations.
2. **No Authentication**: Designed for single-user, localhost-only usage. No JWT, no RBAC.
3. **Eager Loading Pattern**: The frontend fetches the **entire library** (up to 5000 items) in a single API call, then filters/sorts client-side. This avoids server-side pagination complexity but requires efficient client-side rendering.
4. **Derived/Cached Fields**: Episode `is_watched`, `watched_count`, and `last_watched_at` are cached on the row for read performance, but the true source of truth is always the watch log tables.
5. **Single Consolidated Migration**: The schema has been consolidated into a single Alembic migration (`5f67dfe889e1`), rather than incremental migrations.

---

## 5. Database Schema

### Entity-Relationship Diagram

```mermaid
erDiagram
    SHOWS {
        bigint id PK
        uuid uuid UK
        bigint tv_time_show_id UK
        bigint tvdb_id UK
        text imdb_id UK
        bigint tmdb_id UK
        text title
        text overview
        text poster_path
        smallint year
        text status
        bool is_favorite
        bool is_followed
        bool is_removed
        timestamp removed_at
        timestamp followed_at
        text language
        text country
        timestamp created_at
    }

    SEASONS {
        bigint id PK
        bigint show_id FK
        smallint season_number
        bool is_specials
        text name
        text overview
        text poster_path
    }

    EPISODES {
        bigint id PK
        bigint season_id FK
        bigint tvdb_id UK
        bigint tmdb_id UK
        smallint episode_number
        text name
        date air_date
        bool is_special
        int runtime
        bool is_watched
        timestamp last_watched_at
        int watched_count
    }

    MOVIES {
        bigint id PK
        uuid uuid UK
        bigint tv_time_movie_id UK
        bigint tvdb_id UK
        text imdb_id UK
        bigint tmdb_id UK
        text title
        smallint year
        text overview
        text poster_path
        bool is_favorite
        bool is_followed
        bool is_removed
        timestamp removed_at
        bool is_watched
        timestamp last_watched_at
        int watched_count
        int runtime
        text language
        text country
        timestamp created_at
    }

    GENRES {
        int id PK
        text name UK
    }

    EPISODE_WATCH_LOG {
        bigint id PK
        bigint episode_id FK
        timestamp watched_at
        bool is_rewatch
        bool is_backfilled
        text source
        text raw_key UK
    }

    MOVIE_WATCH_LOG {
        bigint id PK
        bigint movie_id FK
        timestamp watched_at
        bool is_rewatch
        bool is_backfilled
        text source
        text raw_key UK
    }

    EPISODE_RATINGS {
        bigint id PK
        bigint episode_id FK
        numeric rating_value
        timestamp voted_at
        text source_vote_key UK
    }

    MOVIE_RATINGS {
        bigint id PK
        bigint movie_id FK
        numeric rating_value
        timestamp voted_at
        text source_vote_key UK
    }

    SHOW_REACTIONS {
        bigint id PK
        bigint show_id FK
        smallint emotion_id
        int count
    }

    MOVIE_REACTIONS {
        bigint id PK
        bigint movie_id FK
        smallint emotion_id
        int count
    }

    COMMENTS {
        bigint id PK
        text comment_type
        bigint show_id FK
        bigint movie_id FK
        text message
        timestamp created_at
    }

    LISTS {
        bigint id PK
        uuid tv_time_list_id UK
        text name
        text description
        bool is_public
        timestamp created_at
    }

    LIST_ITEMS {
        bigint id PK
        bigint list_id FK
        text item_type
        uuid tv_time_uuid
        text external_title
        bigint show_id FK
        bigint movie_id FK
        int custom_order
    }

    SHOWS ||--o{ SEASONS : "has"
    SEASONS ||--o{ EPISODES : "has"
    EPISODES ||--o{ EPISODE_WATCH_LOG : "tracked by"
    EPISODES ||--o{ EPISODE_RATINGS : "rated by"
    MOVIES ||--o{ MOVIE_WATCH_LOG : "tracked by"
    MOVIES ||--o{ MOVIE_RATINGS : "rated by"
    SHOWS ||--o{ SHOW_REACTIONS : "reacted to"
    MOVIES ||--o{ MOVIE_REACTIONS : "reacted to"
    SHOWS }o--o{ GENRES : "show_genres"
    MOVIES }o--o{ GENRES : "movie_genres"
    LISTS ||--o{ LIST_ITEMS : "contains"
    LIST_ITEMS }o--o| SHOWS : "links"
    LIST_ITEMS }o--o| MOVIES : "links"
    COMMENTS }o--o| SHOWS : "about"
    COMMENTS }o--o| MOVIES : "about"
```

### Table Count: 16 Tables

| # | Table | Purpose | Source of Truth? |
|---|---|---|---|
| 1 | `shows` | TV show master records | Yes |
| 2 | `seasons` | Season containers | Yes |
| 3 | `episodes` | Episode records with **cached** watch state | Partially — `is_watched`, `watched_count`, `last_watched_at` are caches |
| 4 | `movies` | Movie master records with **cached** watch state | Partially — same caveat |
| 5 | `genres` | Shared genre lookup | Yes |
| 6 | `show_genres` | M2M association | Yes |
| 7 | `movie_genres` | M2M association | Yes |
| 8 | `episode_watch_log` | **Source of truth** for episode watches | **Yes — canonical watch data** |
| 9 | `movie_watch_log` | **Source of truth** for movie watches | **Yes — canonical watch data** |
| 10 | `episode_ratings` | 1–5 star ratings for episodes | Yes |
| 11 | `movie_ratings` | 1–5 star ratings for movies | Yes |
| 12 | `show_reactions` | Emoji-style reactions on shows | Yes |
| 13 | `movie_reactions` | Emoji-style reactions on movies | Yes |
| 14 | `comments` | User comments (likes/reports) | Yes |
| 15 | `lists` | Custom user-created lists | Yes |
| 16 | `list_items` | Items within lists | Yes |

### Key Constraints

| Constraint | Location | Rule |
|---|---|---|
| `chk_show_status` | `shows.status` | Must be one of: `up_to_date`, `continuing`, `stopped`, `not_started_yet`, `watch_later` |
| `chk_ep_watch_source` | `episode_watch_log.source` | Must be: `json_export`, `gdpr_csv`, `manual`, `app` |
| `chk_movie_watch_source` | `movie_watch_log.source` | Must be: `json_export`, `gdpr_csv`, `manual`, `app` |
| `chk_comment_target` | `comments` | Exactly one of `show_id` or `movie_id` must be non-null |
| `chk_comment_type` | `comments.comment_type` | Must be: `like`, `comment`, `report` |
| `chk_list_item_type` | `list_items.item_type` | Must be: `show`, `movie` |
| `chk_list_item_show` | `list_items` | If `item_type='show'`, then `movie_id` must be null |
| `chk_list_item_movie` | `list_items` | If `item_type='movie'`, then `show_id` must be null |
| `uq_show_season` | `seasons` | `(show_id, season_number)` must be unique |
| `uq_season_episode` | `episodes` | `(season_id, episode_number)` must be unique |
| `uq_show_reaction` | `show_reactions` | `(show_id, emotion_id)` must be unique |
| `uq_movie_reaction` | `movie_reactions` | `(movie_id, emotion_id)` must be unique |
| `uq_list_item_uuid` | `list_items` | `(list_id, tv_time_uuid)` must be unique |

### Performance Indexes

| Index | Table | Columns | Filter |
|---|---|---|---|
| `ix_shows_active_id` | `shows` | `id` | `WHERE is_removed = false` (partial) |
| `ix_movies_active_id` | `movies` | `id` | `WHERE is_removed = false` (partial) |
| `ix_episode_watch_log_episode_id` | `episode_watch_log` | `episode_id` | — |
| `ix_episode_watch_log_watched_at` | `episode_watch_log` | `watched_at` | — |
| `ix_episode_watch_log_episode_watched_at` | `episode_watch_log` | `(episode_id, watched_at)` | — |
| `ix_movie_watch_log_movie_id` | `movie_watch_log` | `movie_id` | — |
| `ix_movie_watch_log_watched_at` | `movie_watch_log` | `watched_at` | — |
| `ix_movie_watch_log_movie_watched_at` | `movie_watch_log` | `(movie_id, watched_at)` | — |
| `ix_list_items_show_id` | `list_items` | `show_id` | — |
| `ix_list_items_movie_id` | `list_items` | `movie_id` | — |

### Soft-Delete Pattern

Shows and movies use `is_removed` + `removed_at` for soft-deletes. All list/browse queries filter `WHERE is_removed = false`. The partial indexes (`ix_shows_active_id`, `ix_movies_active_id`) optimize these filtered queries.

---

## 6. Backend Deep Dive

### Entry Point: `app/main.py`

- Creates the `FastAPI` app with title `"TVTime API"`.
- Configures CORS to allow the Next.js frontend at `FRONTEND_URL` (defaults to `http://localhost:3000`).
- Mounts four routers, all under `/api` prefix:
  - `movies_router` → `/api/movies/*`
  - `shows_router` → `/api/shows/*` and `/api/episodes/*`
  - `dashboard_router` → `/api/dashboard/*`
  - `library_router` → `/api/search`, `/api/library/*`
- Two root endpoints: `GET /` (welcome message) and `GET /health` (DB connectivity check).

### Database Layer: `app/db/database.py`

- Loads `DATABASE_URL` from `.env`.
- Creates a synchronous SQLAlchemy `engine` (no async).
- `SessionLocal` is configured with `autocommit=False, autoflush=False`.
- `get_db()` is a generator dependency that yields a session and closes it in `finally`.

### Pydantic Schemas: `app/schemas.py`

All schemas use `ConfigDict(from_attributes=True)` for ORM compatibility. Key schemas:

| Schema | Used For |
|---|---|
| `ShowResponse` | List items in show grid. Includes computed `watched_episode_count`, `total_episode_count`, `is_rewatched`. |
| `ShowDetailResponse` | Extends ShowResponse with nested `seasons` (which contain `episodes`). |
| `MovieResponse` | List items in movie grid. |
| `MovieDetailResponse` | Extends MovieResponse (currently empty extension). |
| `EpisodeResponse` | Individual episode within a season. Includes `season_number` (injected at serialization). |
| `SeasonResponse` | Season with nested episodes. |
| `SearchAddRequest` | POST body for adding items: `{tmdb_id, media_type}`. |
| `GenreResponse` | `{id, name}` |
| `WatchLogResponse` | Watch log entry. |
| `RatingResponse` | Rating entry. |
| `ListResponse` / `ListItemResponse` | List and its items. |

### Router: `app/routers/shows.py`

**Internal helper functions:**

| Function | Purpose |
|---|---|
| `_get_show_stats(db, show_ids)` | Batch-computes total/watched episode counts for a list of show IDs. Excludes specials. Uses `func.count`, `func.sum(case(...))`, and `func.max` for `is_rewatched` detection. |
| `_serialize_show(show, stats_map)` | Converts ORM Show to dict, injects genres as string list and computed stats. |
| `_update_show_status(show_id, db)` | Re-evaluates show status after watch state changes. If all episodes watched → `up_to_date`. If was `up_to_date` but not all → `continuing`. Commits internally. Swallows errors to avoid breaking the parent request. |

**Endpoints:**

| Endpoint | Method | Description |
|---|---|---|
| `/api/shows` | GET | List all non-removed shows with genre eagloading and batch stats. Max 5000. |
| `/api/shows/{show_id}` | GET | Full detail with nested seasons→episodes. Eagloads genres, seasons, and episodes. |
| `/api/episodes/{episode_id}/watched` | POST | Toggle single episode watched. Creates `EpisodeWatchLog` on watch. Re-computes show status. |
| `/api/shows/{show_id}/seasons/{season_id}/watched` | POST | Batch toggle all episodes in a season. Creates logs for each. Re-computes show status. |
| `/api/shows/{id}/favorite` | POST | Toggle show favorite. |

### Router: `app/routers/movies.py`

Prefixed at `/movies` within the router, so final paths are `/api/movies/*`.

| Endpoint | Method | Description |
|---|---|---|
| `/api/movies` | GET | List all non-removed movies with genres. Max 5000. |
| `/api/movies/{movie_id}` | GET | Single movie detail. |
| `/api/movies/{movie_id}/watched` | POST | Toggle movie watched. Creates `MovieWatchLog` on watch. Updates cached fields. |
| `/api/movies/{id}/favorite` | POST | Toggle movie favorite. |

### Router: `app/routers/dashboard.py`

| Endpoint | Method | Description |
|---|---|---|
| `/api/dashboard/stats` | GET | Returns `{shows, movies, total_episodes_watched, total_movies_watched}`. Counts only non-removed items. |

> **Subtlety**: `total_episodes_watched` counts episodes where `is_watched=True` (the cache), while `total_movies_watched` sums `watched_count` across all movies. These are slightly different semantics — episodes count distinct watches, movies count total watch events including rewatches.

### Router: `app/routers/library.py`

| Endpoint | Method | Description |
|---|---|---|
| `/api/search` | GET | Searches TMDB via `/3/search/multi`. Filters to `movie` and `tv` results. Annotates each with `in_library` by checking the local DB. |
| `/api/library/add` | POST | Creates a placeholder record, then **synchronously** calls `sync_single_show` or `sync_single_movie` to pull full metadata. On sync failure, deletes the placeholder and propagates the error. |
| `/api/library/refresh-failed` | POST | Finds items stuck with `title == "Loading..."` and re-queues background syncs. |

> **CRITICAL BUG in `refresh-failed`**: References `background_sync_item` function which was removed. This endpoint will throw a `NameError` at runtime. See [Known Issues](#15-known-issues--roadmap).

---

## 7. Frontend Deep Dive

### Framework & Routing

- **Next.js 16.3.2** with the **App Router** (`app/` directory convention).
- Three routes:
  - `/` → `app/page.tsx` (Dashboard — **Server Component**, SSR fetch)
  - `/shows` → `app/shows/page.tsx` (Shows grid — **Client Component**)
  - `/movies` → `app/movies/page.tsx` (Movies grid — **Client Component**)

### Root Layout: `app/layout.tsx`

- Injects a blocking `<script>` in `<head>` to read `localStorage('theme')` and set `data-theme` attribute before paint — prevents FOUC (flash of unstyled content) on theme switch.
- Renders the sticky `<nav>` with: logo link, SearchBar, Movies link, Shows link, ThemeToggle, RefreshButton.
- `suppressHydrationWarning` on `<html>` because the theme script modifies the DOM before React hydrates.

### Dashboard Page: `app/page.tsx`

- **Server Component** that `await`s `getStats()` to SSR the watch statistics.
- Fetches from `NEXT_PUBLIC_API_URL/dashboard/stats` with `cache: 'no-store'` (always fresh).
- Renders a hero section with a summary sentence and CTAs to browse shows/movies.

### Shows Page: `app/shows/page.tsx`

- **Client Component** (`"use client"`).
- Uses `useShows()` hook for all data fetching/filtering/sorting.
- **Virtual Scrolling** via `IntersectionObserver`:
  - Initially renders 50 items.
  - When a sentinel `<div>` enters the viewport (200px rootMargin), loads 50 more.
  - Resets to 50 when any filter/sort changes.
- Filter bar with pill buttons: `All | Watching | Up to Date | Haven't Started | Stopped | Favorites | Rewatched`.
- Dropdown filters for: Genre, Language, Country, Sort order.
- Each card opens a `MediaModal` when clicked.

### Movies Page: `app/movies/page.tsx`

- Nearly identical structure to Shows page.
- Filter pills: `All | Watched | Not Watched | Favorites | Rewatched`.
- Same infinite-scroll pattern, dropdown filters, and MediaModal integration.

### Component Architecture

```mermaid
graph TD
    Layout["RootLayout"]
    Layout --> Nav["top-nav"]
    Nav --> SearchBar
    Nav --> ThemeToggle
    Nav --> RefreshButton
    Layout --> Page["Page Content"]

    Page --> ShowsPage
    Page --> MoviesPage
    Page --> DashboardPage

    ShowsPage --> useShows["useShows() hook"]
    ShowsPage --> MediaCard
    ShowsPage --> MediaModal
    MoviesPage --> useMovies["useMovies() hook"]
    MoviesPage --> MediaCard2["MediaCard"]
    MoviesPage --> MediaModal2["MediaModal"]

    MediaModal --> MediaDetailsHeader
    MediaModal --> SeasonList

    SearchBar --> MediaModal3["MediaModal (for in-library)"]
    SearchBar --> PreviewModal["Preview Modal (for not in library)"]

    style useShows fill:#2563eb,color:#fff
    style useMovies fill:#2563eb,color:#fff
```

### Component Details

#### `MediaCard.tsx`
- Pure presentational. Renders a poster image (from `https://image.tmdb.org/t/p/w500{poster_path}`) with year and primary genre.
- Falls back to "No Image" placeholder.
- Delegates click handling to parent via `onClick` prop.

#### `MediaModal.tsx`
- State container for viewing full details of a show or movie.
- Fetches `GET /api/{type}s/{id}` when opened.
- Supports Escape key to close.
- Renders `MediaDetailsHeader` and (for shows) `SeasonList`.

#### `MediaDetailsHeader.tsx`
- Displays poster, title, overview, metadata pills (watch count, runtime, year, language, country).
- **Action buttons**:
  - Favorite toggle (POST to `/api/{type}s/{id}/favorite`). Updates local state directly.
  - Movie watched toggle (POST to `/api/movies/{id}/watched`). Shows confirmation dialog when un-watching.
  - TMDB link (opens in new tab).
- Optimistic-ish UI: waits for API response, then updates local React state.

#### `SeasonList.tsx`
- Renders an accordion list of seasons sorted by season_number (specials pushed to end).
- Auto-expands the first season on mount.
- **Episode watched toggle**: POST to `/api/episodes/{id}/watched`. Deep-updates the nested state tree (Show → Seasons → Episodes) to avoid re-fetching.
- **Season watched toggle**: POST to `/api/shows/{id}/seasons/{seasonId}/watched`. Applies the same deep state update for all episodes in the season.
- Confirmation dialogs before un-watching.

#### `SearchBar.tsx`
- Global search in the nav bar.
- **Debounced** (300ms delay) — queries `GET /api/search?q=...`.
- Renders a dropdown of results with poster thumbnails.
- For items **in library**: opens `MediaModal` with the `local_id`.
- For items **not in library**: opens a preview modal showing basic TMDB data and an "Add to Library" button.
- `handleAdd()` calls `POST /api/library/add`, tracks loading via `addingIds` Set, and dispatches `window.dispatchEvent(new Event('library-updated'))` event (implied by the hook listener pattern — though the actual `dispatchEvent` call isn't in SearchBar, the hooks listen for it).

#### `Dropdown.tsx`
- Reusable dropdown with click-outside handling.
- Renders a positioned menu of options.
- Supports an optional `prefix` (e.g., "Sort: Recently Added").

#### `ThemeToggle.tsx`
- Reads initial theme from `localStorage` or system `prefers-color-scheme`.
- Toggles `data-theme` attribute on `<html>` and persists to `localStorage`.
- Shows moon icon (light mode) or sun icon (dark mode).

#### `RefreshButton.tsx`
- Calls `POST /api/library/refresh-failed` to re-queue failed TMDB syncs.
- Shows loading spinner, success count, or error state with auto-reset after 4 seconds.

### Data Hooks

#### `useShows.ts`

- Fetches `GET /api/shows?limit=5000` on mount.
- Listens for `window 'library-updated'` custom event to re-fetch.
- Provides reactive filter/sort state:
  - **Filters**: All, Watching (`status=continuing`), Haven't Started (`status=not_started_yet|watch_later`), Stopped (`status=stopped`), Up to Date (`status=up_to_date`), Favorites (`is_favorite`), Rewatched (`is_rewatched`).
  - **Sorts**: Recently Added (`by id desc`), A-Z, Year Newest, Year Oldest.
  - **Dropdown filters**: Genre, Language, Country (derived from the loaded dataset).
- All filtering/sorting is memoized via `useMemo`.

#### `useMovies.ts`

- Identical pattern to `useShows`.
- Filters: All, Watched, Not Watched, Favorites, Rewatched (`watched_count > 1`).

### TypeScript Types: `types/media.ts`

Mirrors the backend Pydantic schemas:

| Type | Key Fields | Notes |
|---|---|---|
| `Show` | id, title, tmdb_id, poster_path, genres, year, total_episode_count, watched_episode_count, status, is_favorite, is_rewatched | `status` is a string matching the DB constraint |
| `Episode` | id, season_number, episode_number, name, is_watched, watched_at, air_date, runtime | `season_number` is injected by the API serializer |
| `Season` | id, season_number, is_specials, name, episodes | Contains nested `Episode[]` |
| `ShowDetail` | extends Show + seasons: Season[] | Used in modal |
| `Movie` | id, title, tmdb_id, poster_path, genres, year, is_watched, is_favorite, watched_count, runtime | `watched_count` drives rewatch detection |
| `MovieDetail` | extends Movie | Currently empty extension |

---

## 8. Data Ingestion Pipeline

### Overview

The import pipeline (`scripts/import_data.py`) is a **one-time batch process** that reads TVTime JSON exports and GDPR CSVs, then populates the 16-table schema.

### Import Flow

```mermaid
graph LR
    A["export/*.json"] --> B["import_movies()"]
    A --> C["import_shows()"]
    A --> D["import_lists()"]
    E["gdpr/*.csv"] --> F["import_ratings()"]
    B --> DB[("PostgreSQL")]
    C --> DB
    D --> DB
    F --> DB
```

### Import Order (Critical)

1. **Movies first** — because lists may reference movies by UUID.
2. **Shows second** — because lists may reference shows by TVDB ID.
3. **Lists third** — needs movies and shows to exist for FK resolution.
4. **Ratings last** — needs episodes to exist for FK resolution.

### `import_movies(db)`

- **Source**: `export/tvtime-movies-2026-07-13.json`
- For each movie: creates a `Movie` record, then generates `MovieWatchLog` entries based on `rewatch_count + 1`.
- Watch logs are marked `source='json_export'`, `is_backfilled=True`.
- `raw_key` format: `export-movie-{uuid}-{i}` (ensures idempotency via unique constraint).

### `import_shows(db)`

- **Source**: `export/tvtime-series-2026-07-13.json`
- Creates the full hierarchy: `Show` → `Season` → `Episode` → `EpisodeWatchLog`.
- Handles **duplicate episodes** in the export data by tracking `seen_eps` per season. If a duplicate appears with watch data that the original lacked, it updates the original and adds the log.
- Episode `is_watched` and `watched_count` are seeded from the export, but are technically cached fields.
- `raw_key` format: `export-ep-{tvdb_id}-{i}`.

### `import_lists(db)`

- **Source**: `export/tvtime-lists-2026-07-13.json`
- Creates `List` and `ListItem` records.
- Maps `item_type: "series"` → `"show"` (TVTime uses "series" terminology).
- Links items to existing movies/shows by UUID (movies) or TVDB ID (shows). If no match found, the item is still created as an orphan.
- Generates a dummy UUID for show list items since the export doesn't provide one (needed to satisfy `list_items.tv_time_uuid` NOT NULL).

### `import_ratings(db)`

- **Source**: `gdpr/ratings-3-prod-episode_votes.csv`
- Parses `vote_key` to extract the 1–5 rating value (format: `prefix-5`).
- Looks up episodes by `tvdb_id`. Only creates ratings for episodes that exist in the DB.

### Hardcoded File Paths

> **WARNING**: File paths in `import_data.py` are hardcoded with specific date stamps:
> - `export/tvtime-movies-2026-07-13.json`
> - `export/tvtime-series-2026-07-13.json`
> - `export/tvtime-lists-2026-07-13.json`
> - `gdpr/ratings-3-prod-episode_votes.csv`
>
> These must match the actual filenames of the user's exports.

---

## 9. TMDB Integration

### Architecture

Two modules handle TMDB:

| Module | Role | Invocation |
|---|---|---|
| `app/services/tmdb_client.py` | Low-level HTTP: session with retry, genre lists, external ID lookup | Called by `tmdb_sync.py` and `library.py` |
| `app/services/tmdb_sync.py` | High-level sync: downloads metadata, seasons, episodes, genres | Called by `library.py` (single item) or CLI (batch) |

### TMDB Client (`tmdb_client.py`)

- **Resilient session**: `HTTPAdapter` with `Retry(total=5, backoff_factor=1)` on status codes `429, 500, 502, 503, 504`.
- **`fetch_genres(session, media_type)`**: Returns `{genre_id: genre_name}` map for "movie" or "tv".
- **`find_tmdb_id(session, external_id, source)`**: Uses TMDB's `/find/{id}` endpoint to convert TVDB/IMDB IDs to TMDB IDs.

### TMDB Sync (`tmdb_sync.py`)

#### `sync_single_show(show, session, db, tv_genres=None)`

1. If `show.tmdb_id` is missing, attempts resolution via TVDB ID → IMDB ID → TMDB `/find` API.
2. Fetches `GET /3/tv/{tmdb_id}?append_to_response=external_ids` to get core metadata.
3. Updates: `poster_path`, `overview`, `title`, `imdb_id`, `year`, `language`, `country`.
4. Resolves genres via `get_or_create_genre()` — commits each new genre immediately.
5. Iterates over seasons from the TMDB response:
   - Creates new `Season` records for any missing season numbers.
   - For each season, fetches `GET /3/tv/{tmdb_id}/season/{n}` to get episodes.
   - Creates new `Episode` records or updates existing ones with `name`, `air_date`, `runtime`.
6. **Rate limiting**: `time.sleep(0.05)` between requests (20 req/sec max).
7. Commits incrementally after each major step.

#### `sync_single_movie(movie, session, db, movie_genres=None)`

1. Same TMDB ID resolution pattern as shows.
2. Fetches `GET /3/movie/{tmdb_id}` for metadata.
3. Updates: `poster_path`, `overview`, `title`, `imdb_id`, `year`, `language`, `country`, `runtime`.
4. Same genre resolution pattern.

#### `sync_tmdb()` (Batch CLI)

- Run via `python -m app.services.tmdb_sync`.
- Queries all shows and movies, syncs each one sequentially.
- Uses its own `SessionLocal()` — not injected via FastAPI dependency.

### Genre Resolution: `get_or_create_genre(db, genre_name)`

- Queries for existing `Genre` by name, creates if missing.
- **Commits inside the function** — this means the caller's transaction is broken into segments. This is intentional to ensure genre IDs are immediately available for the M2M relationship.

---

## 10. Feature-by-Feature Analysis

### Feature 1: Library Browsing

**Business Need**: The user has hundreds of shows and movies. They need fast, filterable, sortable browsing.

**Technical Implementation**:

- **Entry Point**: `GET /api/shows` (or `/movies`) → `app/routers/shows.py:get_shows()`
- **Strategy**: Load everything client-side (up to 5000 items), filter/sort via memoized hooks.
- **Performance**:
  - Backend uses `selectinload` for genres to avoid N+1.
  - Batch stats query (`_get_show_stats`) uses a single GROUP BY instead of per-show queries.
  - Frontend uses `IntersectionObserver` for progressive rendering (50 items at a time).
- **Filters**: Status, genre, language, country (derived from loaded data).
- **Sort**: By ID (proxy for "recently added"), title, year.

### Feature 2: Watch Tracking

**Business Need**: Mark episodes/movies as watched, maintain history.

**Technical Implementation**:

- **Entry Points**:
  - Episode: `POST /api/episodes/{id}/watched` → `shows.py:toggle_episode_watched()`
  - Season: `POST /api/shows/{id}/seasons/{seasonId}/watched` → `shows.py:toggle_season_watched()`
  - Movie: `POST /api/movies/{id}/watched` → `movies.py:toggle_movie_watched()`
- **Dual Write Pattern**: Every watch toggle updates both:
  1. The cached fields on `episodes` or `movies` (`is_watched`, `watched_count`, `last_watched_at`).
  2. The canonical `episode_watch_log` or `movie_watch_log` table.
- **Side Effect**: Episode/season watches trigger `_update_show_status()` which may transition the show's status.
- **Frontend State**: `SeasonList` and `MediaDetailsHeader` perform deep-nested React state updates to avoid re-fetching.

> **Subtlety**: When toggling an episode from watched → unwatched, the code flips `is_watched` to `false` but does **not** delete the watch log entry or decrement `watched_count`. The log entry persists as historical data. The only field that changes on unwatching is `is_watched`.

### Feature 3: TMDB Search & Add to Library

**Business Need**: Discover and add new titles not in the imported dataset.

**Technical Implementation**:

- **Search**: `GET /api/search?q=...` → `library.py:search_tmdb()` → TMDB `/3/search/multi`.
- **Add**: `POST /api/library/add` → `library.py:add_to_library()`.
  - Creates placeholder with `title="Loading..."`.
  - Synchronously calls `sync_single_show` or `sync_single_movie`.
  - On failure: deletes the placeholder and returns the error.
- **Frontend UX**:
  - SearchBar debounces at 300ms.
  - Results show "In Library" badge or "Add" button.
  - In-library items open the full MediaModal.
  - Not-in-library items open a preview modal with an "Add to Library" button.

### Feature 4: Dashboard Statistics

**Business Need**: At-a-glance summary of the user's watch history.

**Technical Implementation**:

- **Entry Point**: `GET /api/dashboard/stats` → `dashboard.py:get_dashboard_stats()`.
- **Server-side rendered** on the frontend's `/` page.
- Returns four counts: shows, movies, episodes watched, movies watched (including rewatches).

### Feature 5: Favorite/Rewatch Tracking

**Business Need**: Highlight titles the user loves or has rewatched.

**Technical Implementation**:

- **Favorites**: Boolean toggle on `shows.is_favorite` / `movies.is_favorite`. POST endpoints.
- **Rewatches**: Computed, not stored.
  - Shows: `is_rewatched = max(episodes.watched_count) > 1` (computed in `_get_show_stats`).
  - Movies: `watched_count > 1` (stored on the movie record, filtered client-side).
- **Frontend filter**: "Rewatched" pill in the filter bar.

### Feature 6: Dark/Light Theme

**Business Need**: Personal UX preference.

**Technical Implementation**:

- CSS variables under `:root` (light) and `[data-theme='dark']` (dark) in `globals.css`.
- `ThemeToggle` component reads/writes `localStorage('theme')` and sets `data-theme` attribute.
- Blocking script in `<head>` prevents flash of wrong theme on page load.

### Feature 7: Data Import

**Business Need**: Migrate historical TVTime data to the local database.

See [Section 8: Data Ingestion Pipeline](#8-data-ingestion-pipeline).

### Feature 8: TMDB Metadata Enrichment

**Business Need**: The TVTime export lacks posters, genres, runtimes, episode names.

See [Section 9: TMDB Integration](#9-tmdb-integration).

---

## 11. Cross-Feature Interaction Map

```mermaid
graph TD
    Import["Data Import<br/>(scripts/import_data.py)"] -->|"Populates"| DB[("Database")]
    TMDBSync["TMDB Sync<br/>(tmdb_sync.py)"] -->|"Enriches"| DB
    LibraryAdd["Search & Add<br/>(library.py)"] -->|"Creates + Syncs"| DB
    LibraryAdd -->|"Calls"| TMDBSync
    ShowsAPI["Shows API<br/>(shows.py)"] -->|"Reads/Writes"| DB
    MoviesAPI["Movies API<br/>(movies.py)"] -->|"Reads/Writes"| DB
    DashAPI["Dashboard API<br/>(dashboard.py)"] -->|"Reads"| DB
    RefreshFailed["Refresh Failed<br/>(library.py)"] -->|"Re-syncs"| TMDBSync

    FE["Frontend"] -->|"Fetches"| ShowsAPI
    FE -->|"Fetches"| MoviesAPI
    FE -->|"Fetches"| DashAPI
    FE -->|"Searches"| LibraryAdd
    FE -->|"Triggers"| RefreshFailed

    ShowsAPI -->|"Status re-eval"| ShowsAPI
```

### Key Interaction Points

| From | To | Mechanism |
|---|---|---|
| Import → Watch Logs | Creates `EpisodeWatchLog` / `MovieWatchLog` with `source='json_export'` | Direct DB writes |
| Library Add → TMDB Sync | Calls `sync_single_show` / `sync_single_movie` synchronously | Function call within same request |
| Episode Watch Toggle → Show Status | `_update_show_status()` transitions status based on episode counts | Called after commit in toggle endpoint |
| Frontend library-updated event → Data Hooks | `useShows` / `useMovies` listen for `window 'library-updated'` event | Custom DOM event |
| Refresh Failed → TMDB Sync | Re-queues items with `title="Loading..."` | **BROKEN** — references removed function |

---

## 12. API Reference

### Base URL

`http://localhost:8000/api`

### Endpoints

#### Shows

| Method | Path | Request | Response | Description |
|---|---|---|---|---|
| GET | `/shows` | `?skip=0&limit=1000` (max 5000) | `ShowResponse[]` | List non-removed shows with genres and episode stats |
| GET | `/shows/{show_id}` | — | `ShowDetailResponse` | Full show with nested seasons/episodes |
| POST | `/shows/{id}/favorite` | — | `{status, is_favorite}` | Toggle favorite |
| POST | `/shows/{show_id}/seasons/{season_id}/watched` | — | `{status, is_watched, show_status}` | Batch toggle season |
| POST | `/episodes/{episode_id}/watched` | — | `{status, is_watched, show_status}` | Toggle single episode |

#### Movies

| Method | Path | Request | Response | Description |
|---|---|---|---|---|
| GET | `/movies` | `?skip=0&limit=1000` (max 5000) | `MovieResponse[]` | List non-removed movies |
| GET | `/movies/{movie_id}` | — | `MovieDetailResponse` | Single movie detail |
| POST | `/movies/{movie_id}/watched` | — | `{status, is_watched}` | Toggle watched |
| POST | `/movies/{id}/favorite` | — | `{status, is_favorite}` | Toggle favorite |

#### Dashboard

| Method | Path | Response | Description |
|---|---|---|---|
| GET | `/dashboard/stats` | `{shows, movies, total_episodes_watched, total_movies_watched}` | Aggregated library stats |

#### Library / Search

| Method | Path | Request | Response | Description |
|---|---|---|---|---|
| GET | `/search` | `?q=query` | `{results: [{tmdb_id, local_id?, title, media_type, poster_path, year, in_library, overview}]}` | Search TMDB, annotated with library status |
| POST | `/library/add` | `{tmdb_id: int, media_type: str}` | `{status: "success"}` | Add item from TMDB |
| POST | `/library/refresh-failed` | — | `{status, movies_queued, shows_queued}` | Re-sync failed items (**BROKEN**) |

#### Health

| Method | Path | Response |
|---|---|---|
| GET | `/health` | `{status: "ok"/"error", database: "connected"/error_message}` |

---

## 13. Design System

### CSS Architecture

The design system is defined entirely in `frontend/src/app/globals.css` using CSS custom properties (variables). No utility framework (Tailwind, etc.) is used.

### Design Tokens

#### Colors

| Token | Light | Dark |
|---|---|---|
| `--colors-primary` | `#000000` | `#ffffff` |
| `--colors-canvas` | `#ffffff` | `#09090b` |
| `--colors-surface` | `#f7f7f7` | `#18181b` |
| `--colors-surface-soft` | `#f5f5f5` | `#27272a` |
| `--colors-hairline` | `#eaeaea` | `#3f3f46` |
| `--colors-ink` | `#000000` | `#f4f4f5` |
| `--colors-text-muted` | `#555555` | `#a1a1aa` |
| `--colors-semantic-success` | `#1ea64a` | `#1ea64a` |

#### Typography

- Font stack: `Inter, system-ui, -apple-system, sans-serif`
- Mono font: `JetBrains Mono, Courier New, monospace`
- Display XL: 5.375rem (86px) — used for page titles
- Body: 1.125rem (18px) — default
- Caption: 0.75rem (12px) — metadata

#### Spacing Scale

`1px → 4px → 8px → 12px → 16px → 24px → 32px → 48px`

#### Component Classes

| Class | Purpose |
|---|---|
| `.container` | Max-width 1800px centered layout |
| `.btn`, `.btn-primary`, `.btn-secondary` | Button styles with pill radius |
| `.top-nav` | Sticky nav bar (56px height) |
| `.template-card` | Poster card with hover lift effect |
| `.pricing-tab` / `.pricing-tab-selected` | Filter pill buttons |
| `.overlay-scrim` | Modal backdrop |
| `.modal-card` | Modal content container |
| `.filter-bar` | Flex container for filter pills |

### Design Specification

A detailed design spec exists at `docs/design.md` (32KB). All frontend work should reference this document for token values, layout rules, and component patterns.

---

## 14. Things You Must Know Before Changing Code

### Critical Invariants

1. **Cached vs. Source-of-Truth Fields**: `episodes.is_watched`, `episodes.watched_count`, `episodes.last_watched_at`, and the equivalent fields on `movies` are **caches**. The real source of truth is `episode_watch_log` and `movie_watch_log`. **Never update the cache without also updating the log.** Comments in `app/db/models.py` lines 100–103 and 134–137 document this.

2. **Genre `get_or_create` Commits Mid-Transaction**: `tmdb_sync.py:get_or_create_genre()` calls `db.commit()` internally. This means the caller's transaction is split. If a later step fails, the genre creation **will not roll back**. This is by design (genre creation should be idempotent and durable), but be aware of it.

3. **Show Status Auto-Transition**: `_update_show_status()` in `shows.py` automatically changes a show's status when episode watch counts change. The rules are:
   - All episodes watched → `up_to_date`.
   - Was `up_to_date` but no longer → `continuing`.
   - Other statuses are not auto-changed.
   - This function **commits internally** and swallows errors.

4. **`refresh-failed` Endpoint is Broken**: `library.py:refresh_failed()` (line 150–155) references `background_sync_item` which was removed from the codebase when the add-to-library flow was changed from async to sync. This will throw a `NameError` at runtime.

5. **Un-watching Does Not Delete Watch Logs**: When toggling an episode or movie from watched to unwatched, the code only flips `is_watched` to `False`. It does **not** delete the `EpisodeWatchLog` or `MovieWatchLog` entry, and does **not** decrement `watched_count`. This means the watch log retains the historical record even after an unwatching action.

6. **Hardcoded Import Filenames**: `scripts/import_data.py` has hardcoded file paths with date stamps (e.g., `tvtime-movies-2026-07-13.json`). Users must rename their exports or edit the script.

7. **Season/Episode Sorting is Done at Serialization Time**: The backend serializes seasons and episodes sorted by number (`season_number`, `episode_number`), but the ORM relationships don't enforce ordering. The frontend's `SeasonList` also sorts (pushing specials to the end). Don't assume order from raw DB queries.

8. **Specials Exclusion**: Episode stats (`_get_show_stats`) explicitly exclude specials (`is_special == False`). The season-0 convention (`is_specials=True`) means these episodes don't count toward "all watched" calculations.

9. **No Cascade on Unwatch for Show Status**: If you unwatch a single episode, `_update_show_status` may transition the show from `up_to_date` → `continuing`, but it won't transition to `stopped` or other states.

10. **Frontend Fetches Entire Library**: Both `useShows` and `useMovies` fetch with `limit=5000`. All filtering and sorting happens client-side. If the library exceeds 5000 items, some will be silently missing.

### Security Considerations

- **No authentication**. The app is designed for `localhost` only.
- TMDB API key is stored in `.env` — ensure it's in `.gitignore`.
- CORS is restricted to `FRONTEND_URL` (default `http://localhost:3000`).
- No input sanitization beyond Pydantic schema validation.
- SQL injection is mitigated by SQLAlchemy ORM usage (parameterized queries).

### Performance Considerations

- The `selectinload` strategy avoids N+1 queries for genres and seasons/episodes.
- Batch stats query (`_get_show_stats`) uses a single SQL GROUP BY.
- Partial indexes on `is_removed=false` optimize the most common queries.
- Composite indexes on `(episode_id, watched_at)` and `(movie_id, watched_at)` optimize watch log lookups.
- TMDB sync uses `time.sleep(0.05)` rate limiting to stay under API limits.
- Frontend IntersectionObserver renders in batches of 50 items.

### Gotchas for New Developers

1. **Shows router has no prefix**: Unlike the movies router (`prefix="/movies"`), the shows router has no prefix. Show endpoints are defined with the full path string (e.g., `"/shows"`, `"/episodes/{episode_id}/watched"`). Episode endpoints live on the shows router, not a separate episodes router.

2. **`_serialize_show` and `_serialize_movie` bypass Pydantic**: These functions manually convert ORM objects to dicts by iterating over `__table__.columns`. This means adding a new column to the model requires updating the serializer only if the column has special handling (like genres).

3. **Movies router uses `prefix="/movies"`** but shows router doesn't use a prefix. This asymmetry means show endpoints are at `/api/shows` while movie endpoints are at `/api/movies`, but the route registration logic is different.

4. **`import uuid` is done inside a function**: In `import_lists()`, `import uuid` is called inside the loop body (line 256), which is valid Python but unusual. It's used to generate dummy UUIDs for show list items.

5. **`datetime.utcnow()` is deprecated**: The codebase uses `datetime.utcnow()` (naive UTC) for watch log timestamps. Modern Python recommends `datetime.now(timezone.utc)` for timezone-aware datetimes.

---

## 15. Known Issues & Roadmap

### Bugs

| # | Issue | File | Severity |
|---|---|---|---|
| 1 | `refresh-failed` endpoint references removed `background_sync_item` function — will crash at runtime | `app/routers/library.py:150-155` | **High** |
| 2 | Hardcoded export filenames with date stamps | `scripts/import_data.py:43,102,219` | Medium |
| 3 | `datetime.utcnow()` deprecated, should use timezone-aware UTC | `app/routers/shows.py`, `movies.py` | Low |
| 4 | Un-watching doesn't decrement `watched_count` or remove watch logs | `app/routers/shows.py`, `movies.py` | Medium — may cause count drift |
| 5 | Show status transition logic doesn't handle all edge cases (e.g., `stopped` → `continuing` on new watch) | `app/routers/shows.py:55-80` | Low |

### Open TODOs from `docs/notes.md`

**Bugs/Fixes:**
- Replace hardcoded values with environment variables
- Add a post-import service to validate show statuses
- Fix rewatch calculation semantics
- Improve search: return in-library items in results, open modal for in-library items
- Auto-reload library after adding new item (vs. manual page refresh)
- Add "remove from library" option with soft-delete behavior
- Show movie/show runtime in detail popup
- Fix "View on IMDB" arrow direction
- Confirmation dialogs before un-watching and deleting

**Small Tweaks:**
- Status indicator icons on poster cards (green check, red minus, blue dot)
- Heart icon overlay for favorites

**Big Tweaks:**
- Show watch dates on movies/shows
- Per-title edit mode (change review, dates, status, rating)
- 5-star rating system with review text

**New Features:**
- Lists feature with horizontal scroll cards
- `pgvector` embedding model for personalized recommendations

### Roadmap from `README.md`

- Custom Lists support (data already imported)
- Granular Edits (dates, ratings, reviews)
- Personalized Recommendations via `pgvector`

---

## 16. Glossary

| Term | Definition |
|---|---|
| **TVTime** | A cloud-based TV/movie tracking service. This app replaces it locally. |
| **TMDB** | The Movie Database — external API used for metadata enrichment. |
| **GDPR Export** | A data export from TVTime containing CSV files (ratings, etc.). |
| **List Export** | A JSON export from TVTime containing shows, movies, and custom lists. |
| **Watch Log** | A timestamped record of when a user watched an episode or movie. The source of truth for watch history. |
| **Cached/Derived Field** | A field like `is_watched` on `episodes` that duplicates data from the watch log for read performance. |
| **Soft Delete** | Items are marked `is_removed=true` instead of being deleted. All queries filter these out. |
| **Backfilled** | Watch log entries created from historical export data (not real-time user action). |
| **Specials** | Season 0 episodes (behind-the-scenes, specials). Excluded from episode count stats. |
| **Status** | A show's tracking status: `up_to_date` (fully caught up), `continuing` (still watching), `stopped`, `not_started_yet`, `watch_later`. |
| **Sync** | The process of fetching TMDB metadata and updating local records. |
| **Placeholder** | A record created with `title="Loading..."` during the add-to-library flow, before TMDB sync completes. |
| **Raw Key** | A unique string on watch log entries used for idempotent imports (prevents duplicate inserts). |
| **Emotion ID** | A numeric identifier for emoji reactions (used in `show_reactions` / `movie_reactions`). Mapping is not defined in code. |
| **TVDB ID** | An identifier from TheTVDB.com, used in legacy TVTime exports. Often needs conversion to TMDB ID. |
| **IMDB ID** | An IMDB identifier (e.g., `tt1234567`). |
| **ORM** | Object-Relational Mapping — SQLAlchemy's pattern for representing DB rows as Python objects. |
| **Selectinload** | SQLAlchemy eager-loading strategy that uses a separate `SELECT ... WHERE id IN (...)` query for related objects. Avoids N+1. |

---

## Appendix A: Key Classes & Functions Reference

### Backend

| Module | Name | Type | Purpose |
|---|---|---|---|
| `app/main.py` | `app` | FastAPI instance | Application entry point |
| `app/db/database.py` | `get_db()` | Generator | FastAPI dependency for DB sessions |
| `app/db/database.py` | `engine` | SQLAlchemy Engine | Database connection |
| `app/db/database.py` | `Base` | DeclarativeBase | ORM base class for all models |
| `app/db/models.py` | `Show` | ORM Model | TV show master record |
| `app/db/models.py` | `Season` | ORM Model | Season container |
| `app/db/models.py` | `Episode` | ORM Model | Episode with cached watch state |
| `app/db/models.py` | `Movie` | ORM Model | Movie with cached watch state |
| `app/db/models.py` | `Genre` | ORM Model | Shared genre lookup |
| `app/db/models.py` | `EpisodeWatchLog` | ORM Model | Canonical episode watch records |
| `app/db/models.py` | `MovieWatchLog` | ORM Model | Canonical movie watch records |
| `app/db/models.py` | `EpisodeRating` | ORM Model | 1–5 episode ratings |
| `app/db/models.py` | `MovieRating` | ORM Model | 1–5 movie ratings |
| `app/db/models.py` | `ShowReaction` | ORM Model | Emoji reactions on shows |
| `app/db/models.py` | `MovieReaction` | ORM Model | Emoji reactions on movies |
| `app/db/models.py` | `Comment` | ORM Model | Comments/likes/reports |
| `app/db/models.py` | `List` | ORM Model | Custom user lists |
| `app/db/models.py` | `ListItem` | ORM Model | Items within a list |
| `app/db/models.py` | `show_genres` | Association Table | M2M shows↔genres |
| `app/db/models.py` | `movie_genres` | Association Table | M2M movies↔genres |
| `app/routers/shows.py` | `_get_show_stats()` | Function | Batch compute episode stats |
| `app/routers/shows.py` | `_serialize_show()` | Function | ORM→dict with genres and stats |
| `app/routers/shows.py` | `_update_show_status()` | Function | Auto-transition show status |
| `app/routers/movies.py` | `_serialize_movie()` | Function | ORM→dict with genres |
| `app/services/tmdb_client.py` | `get_session()` | Function | Retry-enabled HTTP session |
| `app/services/tmdb_client.py` | `fetch_genres()` | Function | TMDB genre map |
| `app/services/tmdb_client.py` | `find_tmdb_id()` | Function | External ID → TMDB ID lookup |
| `app/services/tmdb_sync.py` | `sync_single_show()` | Function | Full show metadata sync |
| `app/services/tmdb_sync.py` | `sync_single_movie()` | Function | Full movie metadata sync |
| `app/services/tmdb_sync.py` | `get_or_create_genre()` | Function | Idempotent genre creation |
| `app/services/tmdb_sync.py` | `sync_tmdb()` | Function | Batch CLI sync runner |
| `scripts/import_data.py` | `import_movies()` | Function | JSON → Movie + MovieWatchLog |
| `scripts/import_data.py` | `import_shows()` | Function | JSON → Show/Season/Episode + WatchLog |
| `scripts/import_data.py` | `import_lists()` | Function | JSON → List + ListItem |
| `scripts/import_data.py` | `import_ratings()` | Function | CSV → EpisodeRating |

### Frontend

| Module | Name | Type | Purpose |
|---|---|---|---|
| `app/layout.tsx` | `RootLayout` | Server Component | Root layout with nav, theme, search |
| `app/page.tsx` | `Home` | Server Component | Dashboard with SSR stats |
| `app/shows/page.tsx` | `ShowsPage` | Client Component | Shows grid with filters |
| `app/movies/page.tsx` | `MoviesPage` | Client Component | Movies grid with filters |
| `components/MediaCard.tsx` | `MediaCard` | Component | Poster card |
| `components/MediaModal.tsx` | `MediaModal` | Component | Detail overlay modal |
| `components/MediaDetailsHeader.tsx` | `MediaDetailsHeader` | Component | Modal header with actions |
| `components/SeasonList.tsx` | `SeasonList` | Component | Accordion season/episode list |
| `components/SearchBar.tsx` | `SearchBar` | Component | Global TMDB search |
| `components/Dropdown.tsx` | `Dropdown` | Component | Filter/sort selector |
| `components/ThemeToggle.tsx` | `ThemeToggle` | Component | Dark/light switcher |
| `components/RefreshButton.tsx` | `RefreshButton` | Component | TMDB re-sync trigger |
| `hooks/useShows.ts` | `useShows` | Custom Hook | Show data + filtering + sorting |
| `hooks/useMovies.ts` | `useMovies` | Custom Hook | Movie data + filtering + sorting |
| `types/media.ts` | `Show`, `Movie`, `Episode`, `Season`, `ShowDetail`, `MovieDetail` | Interfaces | TypeScript type definitions |

---

## Appendix B: Common Developer Tasks

### Adding a New API Endpoint

1. Create or update a router file in `app/routers/`.
2. Add the route function with type hints and Pydantic schemas.
3. If new response shapes are needed, add to `app/schemas.py`.
4. Register the router in `app/main.py` if it's a new file.
5. Update this knowledge document.

### Adding a New Database Column

1. Add the column to the ORM model in `app/db/models.py`.
2. Generate a migration: `alembic revision --autogenerate -m "description"`.
3. Review and apply: `alembic upgrade head`.
4. Update `app/schemas.py` if the column should be exposed via API.
5. Update `_serialize_show()` or `_serialize_movie()` if special handling is needed.
6. Update `frontend/src/types/media.ts` to add the field to the TypeScript interface.

### Adding a New Frontend Page

1. Create `frontend/src/app/{route}/page.tsx`.
2. If it needs data fetching, create a hook in `frontend/src/hooks/`.
3. Add a navigation link in `frontend/src/app/layout.tsx`.
4. Follow design tokens from `docs/design.md` and `globals.css`.

### Running the Full Stack

```bash
# 1. Database
docker compose up -d

# 2. Backend (terminal 1)
cd TVTime
.\venv\Scripts\Activate.ps1
alembic upgrade head
uvicorn app.main:app --reload

# 3. Frontend (terminal 2)
cd TVTime/frontend
npm install
npm run dev

# 4. Visit http://localhost:3000
```

### Full Data Reset & Re-import

```bash
python -m scripts.reset_db
alembic upgrade head
python -m scripts.import_data
python -m app.services.tmdb_sync
```
