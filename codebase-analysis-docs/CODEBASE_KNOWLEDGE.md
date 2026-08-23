# TVTime — Codebase Knowledge Document

> **Generated:** 2026-08-22  
> **Scope:** Full repository analysis — backend, frontend, data pipelines, infrastructure  
> **Purpose:** Enable any developer or LLM to implement features, fix bugs, and refactor safely

---

## Table of Contents

1. [High-Level Overview](#1-high-level-overview)
2. [Tech Stack & Dependencies](#2-tech-stack--dependencies)
3. [Repository Structure](#3-repository-structure)
4. [System Architecture](#4-system-architecture)
5. [Data Flow & Integration Map](#5-data-flow--integration-map)
6. [Database Schema](#6-database-schema)
7. [Feature-by-Feature Analysis](#7-feature-by-feature-analysis)
8. [Cross-Feature Interaction Map](#8-cross-feature-interaction-map)
9. [Frontend Architecture](#9-frontend-architecture)
10. [API Reference](#10-api-reference)
11. [Import Pipelines](#11-import-pipelines)
12. [Nuances, Subtleties & Gotchas](#12-nuances-subtleties--gotchas)
13. [Technical Reference & Glossary](#13-technical-reference--glossary)
14. [Planned Features & Known Issues](#14-planned-features--known-issues)

---

## 1. High-Level Overview

### What It Is

TVTime is a **self-hosted, local media tracking application** that serves as a personal replacement for the commercial TVTime app. It allows a single user to:

- Import their complete TV show and movie watch history from TVTime's GDPR data export
- Browse, search, filter, and sort their entire media library
- Track watched episodes with per-episode and per-season toggle controls
- Enrich media entries with poster art, synopses, genres, and metadata from TMDB (The Movie Database)
- Discover and add new shows/movies to their library via TMDB search
- Mark favorites and rewatches

### Target Users

A **single user** who previously used the TVTime mobile app and wants to self-host their watch history data with full control. There is no multi-user support, no authentication system, and no authorization layer.

### Business Purpose

The application solves three problems:

1. **Data Sovereignty** — Owns your watch history data locally rather than on TVTime's servers
2. **Data Enrichment** — Augments raw GDPR export data with rich TMDB metadata (posters, genres, overviews)
3. **Continued Tracking** — Provides an interactive UI to continue tracking shows and movies without the TVTime app

---

## 2. Tech Stack & Dependencies

### Backend

| Component | Technology | Version/Notes |
|---|---|---|
| Web Framework | FastAPI | Python async web framework |
| ORM | SQLAlchemy | Declarative models, `sessionmaker` pattern |
| Database | PostgreSQL 15 (Alpine) | Dockerized via `docker-compose.yml` |
| Migrations | Alembic | Single baseline migration |
| Data Processing | Pandas | CSV parsing for GDPR imports |
| HTTP Client | Requests | TMDB API calls with retry logic |
| Env Management | python-dotenv | `.env` file loading |
| ASGI Server | Uvicorn | With `--reload` for development |
| Python | 3.12+ | Required minimum |

**File:** `requirements.txt`
```
fastapi, uvicorn[standard], sqlalchemy, psycopg2-binary, alembic, python-dotenv, pandas, requests
```

### Frontend

| Component | Technology | Version |
|---|---|---|
| Framework | Next.js | 16.3.2 (App Router) |
| UI Library | React | 19.2.8 |
| Language | TypeScript | 5.x |
| Icons | Lucide React | 1.33.0 |
| Styling | Vanilla CSS + CSS Modules | Custom design system |
| Fonts | Inter + JetBrains Mono | Google Fonts CDN |

**File:** `frontend/package.json`

### Infrastructure

| Component | Technology |
|---|---|
| Database Container | Docker Compose (Postgres 15 Alpine) |
| Persistent Storage | Docker named volume `tvtime_postgres_data` |

---

## 3. Repository Structure

```
TVTime/
├── app/                          # Backend Python package
│   ├── __init__.py               # Package initializer
│   ├── main.py                   # FastAPI app entry point, CORS, router registration
│   ├── schemas.py                # Pydantic request/response models
│   ├── db/
│   │   ├── database.py           # SQLAlchemy engine, session factory, get_db dependency
│   │   └── models.py             # ORM model definitions (Show, Episode, Movie)
│   ├── routers/
│   │   ├── dashboard.py          # GET /api/dashboard/stats
│   │   ├── library.py            # GET /api/search, POST /api/library/add, POST /api/library/refresh-failed
│   │   ├── movies.py             # CRUD endpoints for movies
│   │   └── shows.py              # CRUD endpoints for shows and episodes
│   └── services/
│       ├── tmdb_client.py        # TMDB API session factory, genre fetcher, external ID resolver
│       └── tmdb_sync.py          # Bulk and single-item TMDB metadata sync logic
│
├── frontend/                     # Next.js 16 frontend
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx        # Root layout with nav bar, search, theme toggle
│   │   │   ├── page.tsx          # Dashboard home page (SSR)
│   │   │   ├── globals.css       # Complete design system (CSS variables, dark mode)
│   │   │   ├── shows/page.tsx    # Shows listing page (CSR)
│   │   │   └── movies/page.tsx   # Movies listing page (CSR)
│   │   ├── components/
│   │   │   ├── Dropdown.tsx      # Reusable dropdown for filters/sort
│   │   │   ├── MediaCard.tsx     # Poster card for grid display
│   │   │   ├── MediaDetailsHeader.tsx  # Detail view header with actions
│   │   │   ├── MediaModal.tsx    # Modal wrapper for detail views
│   │   │   ├── RefreshButton.tsx # TMDB metadata re-sync trigger
│   │   │   ├── SearchBar.tsx     # TMDB search with add-to-library
│   │   │   ├── SearchBar.module.css  # Scoped styles for SearchBar
│   │   │   ├── SeasonList.tsx    # Expandable season/episode list with watch toggles
│   │   │   └── ThemeToggle.tsx   # Light/dark theme switcher
│   │   ├── hooks/
│   │   │   ├── useMovies.ts      # Movie data fetching, filtering, sorting
│   │   │   └── useShows.ts       # Show data fetching, filtering, sorting
│   │   └── types/
│   │       └── media.ts          # TypeScript interfaces (Show, Episode, Movie, etc.)
│   └── package.json
│
├── scripts/                      # Data import scripts (gitignored)
│   ├── gdpr_parsers.py           # Core GDPR CSV parsing logic
│   ├── import_gdpr.py            # Main GDPR import orchestrator
│   ├── import_movies.py          # Movie-specific GDPR import
│   ├── import_export.py          # JSON export importer (alternative pipeline)
│   ├── import_utils.py           # Shared utilities (safe_int, safe_date, SessionLocal)
│   ├── migrate.py                # Ad-hoc schema migration (legacy)
│   ├── reset_db.py               # Database wipe utility (legacy)
│   └── test_tmdb.py              # TMDB API smoke test
│
├── alembic/                      # Database migrations
│   ├── env.py                    # Migration environment config
│   └── versions/
│       └── 99eb1953ff3d_baseline.py  # Initial schema (shows, episodes, movies)
│
├── gdpr/                         # GDPR CSV data files (gitignored, 62 files)
├── export/                       # TVTime JSON export data (gitignored)
├── docs/
│   ├── design.md                 # Figma-inspired design system specification
│   └── notes.md                  # TODO list, bugs, planned features
│
├── docker-compose.yml            # PostgreSQL container definition
├── requirements.txt              # Python dependencies
├── .env / .env.example           # Environment configuration
├── .gitignore                    # Excludes gdpr/, export/, docs/, scripts/, venv/
└── README.md                     # Setup and usage instructions
```

### Key Observations About Structure

- `scripts/` and `docs/` are **gitignored** — they exist locally but are not version-controlled
- `gdpr/` contains 62 CSV files from TVTime's GDPR data export
- `export/` contains JSON export files from TVTime (an alternative data source)
- Two **parallel import pipelines** exist: GDPR CSV-based (`scripts/import_gdpr.py`) and JSON-based (`scripts/import_export.py`)

---

## 4. System Architecture

### Architecture Pattern

The application follows a **two-tier client-server architecture** with a clear API boundary:

```mermaid
graph TD
    subgraph "Frontend - Next.js 16"
        A["SSR Dashboard Page"] --> |fetch| API
        B["CSR Shows Page"] --> |fetch| API
        C["CSR Movies Page"] --> |fetch| API
        D["SearchBar Component"] --> |fetch| API
        E["MediaModal Component"] --> |fetch| API
        F["RefreshButton"] --> |fetch| API
    end

    subgraph "Backend - FastAPI"
        API["FastAPI App :8000"]
        API --> R1["shows router"]
        API --> R2["movies router"]
        API --> R3["dashboard router"]
        API --> R4["library router"]
        R1 --> DB["PostgreSQL :5432"]
        R2 --> DB
        R3 --> DB
        R4 --> DB
        R4 --> TMDB["TMDB API v3"]
        R4 --> SYNC["tmdb_sync service"]
        SYNC --> TMDB
        SYNC --> DB
    end

    subgraph "Import Pipeline - CLI"
        IMP1["import_gdpr.py"] --> |CSV parsing| DB
        IMP2["import_movies.py"] --> |CSV parsing| DB
        IMP3["import_export.py"] --> |JSON parsing| DB
        TMDB_CLI["tmdb_sync.py __main__"] --> TMDB
        TMDB_CLI --> DB
    end
```

### Key Architectural Decisions

1. **No Authentication** — Single-user, local-only deployment. CORS is locked to `http://localhost:3000`.
2. **Server-Side Rendering only for Dashboard** — The home page (`/`) uses Next.js SSR to fetch stats. All other pages are Client-Side Rendered (`"use client"`).
3. **Background Tasks for TMDB Sync** — When adding items via search, FastAPI's `BackgroundTasks` performs the TMDB enrichment asynchronously.
4. **Optimistic UI Updates** — The frontend updates local state immediately after API calls succeed, without refetching the full list.
5. **No Caching Layer** — All queries hit PostgreSQL directly. No Redis, no in-memory cache.
6. **Dual Import System** — Two independent import paths exist (GDPR CSV and JSON export), each with different schemas and assumptions.

---

## 5. Data Flow & Integration Map

### User Request Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant FE as Next.js Frontend
    participant BE as FastAPI Backend
    participant DB as PostgreSQL
    participant TMDB as TMDB API

    Note over U,FE: Page Load
    U->>FE: Navigate to /shows
    FE->>BE: GET /api/shows?limit=5000
    BE->>DB: SELECT * FROM shows ORDER BY title
    DB-->>BE: Show rows
    BE-->>FE: JSON array of ShowResponse
    FE-->>U: Render media grid

    Note over U,FE: View Details
    U->>FE: Click on show card
    FE->>BE: GET /api/shows/{id}
    BE->>DB: SELECT show + episodes
    DB-->>BE: Show + episode rows
    BE-->>FE: ShowDetailResponse with episodes
    FE-->>U: Render modal with season list

    Note over U,FE: Toggle Episode Watched
    U->>FE: Click episode watched button
    FE->>BE: POST /api/episodes/{id}/watched
    BE->>DB: Toggle is_watched, update show status
    DB-->>BE: Updated state
    BE-->>FE: JSON with is_watched and show_status
    FE-->>U: Update UI optimistically

    Note over U,FE: Search and Add
    U->>FE: Type in search bar
    FE->>BE: GET /api/search?q=query
    BE->>TMDB: GET /3/search/multi
    TMDB-->>BE: Search results
    BE->>DB: Check if each result exists
    BE-->>FE: Results with in_library flags
    U->>FE: Click Add on result
    FE->>BE: POST /api/library/add
    BE->>DB: INSERT placeholder record
    BE->>BE: Schedule background TMDB sync
    BE-->>FE: status success
    BE->>TMDB: Background: Fetch full metadata
    BE->>DB: Background: Update record with metadata
```

### TMDB Integration

The application uses **TMDB API v3** (key-based auth) for:

| Endpoint | Purpose | Called By |
|---|---|---|
| `GET /3/search/multi` | Search movies and TV shows | `library.py` `search_tmdb()` |
| `GET /3/find/{external_id}` | Resolve TVDB/IMDB IDs to TMDB IDs | `tmdb_client.py` `find_tmdb_id()` |
| `GET /3/genre/{media_type}/list` | Fetch genre ID-to-name mapping | `tmdb_client.py` `fetch_genres()` |
| `GET /3/tv/{tmdb_id}` | Fetch full TV show details | `tmdb_sync.py` `sync_single_show()` |
| `GET /3/tv/{tmdb_id}/season/{n}` | Fetch season episode details | `tmdb_sync.py` `sync_single_show()` |
| `GET /3/movie/{tmdb_id}` | Fetch full movie details | `tmdb_sync.py` `sync_single_movie()` |

**Rate limiting strategy:** `time.sleep(0.05)` between requests + `urllib3.Retry` with exponential backoff on 429/5xx responses.

---

## 6. Database Schema

### Entity-Relationship Diagram

```mermaid
erDiagram
    SHOWS {
        int id PK
        text uuid UK
        int tvdb_id UK
        text imdb_id
        text title
        text status
        bool is_favorite
        int tmdb_id UK
        text poster_path
        text overview
        text genres
        int year
        int total_episodes
        text language
        text country
        int watched_count
        datetime created_at
    }
    EPISODES {
        int id PK
        int show_id FK
        int tvdb_id UK
        int season_number
        int episode_number
        text name
        bool is_special
        bool is_watched
        datetime watched_at
        int watched_count
        datetime air_date
    }
    MOVIES {
        int id PK
        text uuid UK
        int tvdb_id UK
        text imdb_id UK
        text title
        int year
        bool is_watched
        bool is_favorite
        datetime watched_at
        int watched_count
        int tmdb_id UK
        text poster_path
        text overview
        text genres
        text language
        text country
        datetime created_at
    }

    SHOWS ||--o{ EPISODES : "has"
```

### Active Tables (Baseline Migration `99eb1953ff3d`)

Only **3 tables** are created by the Alembic migration:

1. **`shows`** — TV show metadata with TMDB enrichment fields
2. **`episodes`** — Individual episodes linked to shows via foreign key
3. **`movies`** — Movie metadata with TMDB enrichment fields

### Indexes

| Table | Column(s) | Type |
|---|---|---|
| shows | id | non-unique |
| shows | uuid | unique |
| shows | tvdb_id | unique |
| shows | tmdb_id | unique |
| shows | imdb_id | non-unique |
| episodes | id | non-unique |
| episodes | tvdb_id | unique |
| movies | id | non-unique |
| movies | uuid | unique |
| movies | tvdb_id | unique |
| movies | tmdb_id | unique |
| movies | imdb_id | unique |

### Schema Discrepancy (CRITICAL)

**The GDPR import scripts reference models that DO NOT exist in `app/db/models.py` or the Alembic migration.**

The import scripts import these non-existent models:

| Import Script | Missing Model | Referenced In |
|---|---|---|
| `scripts/gdpr_parsers.py` | `WatchLog` | `import_watch_logs()` |
| `scripts/gdpr_parsers.py` | `Rating` | `import_ratings_and_comments()` |
| `scripts/gdpr_parsers.py` | `Comment` | `import_ratings_and_comments()` |
| `scripts/gdpr_parsers.py` | `ShowReaction` | `import_ratings_and_comments()` |
| `scripts/import_gdpr.py` | `ShowReaction` | `main()` — imports reactions |
| `scripts/import_movies.py` | `MovieWatchLog` | `main()` — imports movie watch logs |
| `scripts/import_movies.py` | `Comment` | `main()` — links comments to movies |

Additionally, `scripts/gdpr_parsers.py` references `Show` fields (`tv_time_show_id`, `is_followed`, `is_archived`, `is_favorited`, `followed_at`) that do not exist on the current `Show` model, and `scripts/import_movies.py` references `Movie` fields (`tv_time_movie_id`, `is_followed`, `entity_uuid`, `runtime`) that do not exist on the current `Movie` model.

**Implication:** The GDPR CSV import pipeline (`scripts/import_gdpr.py`, `scripts/import_movies.py`) **will fail at runtime** against the current schema. Only the JSON export import pipeline (`scripts/import_export.py`) is compatible with the current 3-table schema, though even that script uses a legacy import path (`from app.database` and `from app.models` instead of `from app.db.database` and `from app.db.models`).

### Show Status Values

The `shows.status` field uses these string values:

| Value | Meaning | Set By |
|---|---|---|
| `up_to_date` | All non-special episodes watched | `_update_show_status()` auto-calculation |
| `continuing` | Not all episodes watched (default for new) | `_update_show_status()` / library add |
| `stopped` | User stopped watching | GDPR import |
| `not_started_yet` | Added but not started | GDPR import |
| `watch_later` | Queued for future | GDPR import |

---

## 7. Feature-by-Feature Analysis

### Feature 1: Dashboard / Home Page

**Purpose:** Provides a landing page with aggregate statistics about the user's library.

**Business Need:** Gives the user an at-a-glance summary of their viewing habits and quick navigation to browse their library.

**Technical Implementation:**

| Layer | File | Details |
|---|---|---|
| Route | `app/routers/dashboard.py` | `GET /api/dashboard/stats` |
| Frontend | `frontend/src/app/page.tsx` | Server-side rendered (async component) |

**How it works:**
1. `page.tsx` is an **async Server Component** — it calls `getStats()` at render time using `fetch('http://127.0.0.1:8000/api/dashboard/stats', { cache: 'no-store' })`
2. The backend computes 4 aggregate values:
   - `shows`: `COUNT(*)` on `shows` table
   - `movies`: `COUNT(*)` on `movies` table
   - `total_episodes_watched`: `COUNT(*)` where `episodes.is_watched = True`
   - `total_movies_watched`: `SUM(movies.watched_count)`
3. The page displays the stats in a hero section with links to `/shows` and `/movies`

**Edge cases:**
- If the backend is unreachable, `stats` is `null` and a fallback message is shown
- `SUM(movies.watched_count)` returns `None` when the table is empty — the route handles this with a `if result else 0` guard

---

### Feature 2: Show Library

**Purpose:** Browse, filter, sort, and manage all tracked TV shows.

**Business Need:** Central hub for viewing the user's complete TV show collection with rich filtering by status, genre, language, and country.

**Technical Implementation:**

| Layer | File | Details |
|---|---|---|
| Route | `app/routers/shows.py` | `GET /api/shows`, `GET /api/shows/{id}` |
| Frontend Page | `frontend/src/app/shows/page.tsx` | Client-side rendered |
| Data Hook | `frontend/src/hooks/useShows.ts` | Fetching, filtering, sorting logic |
| Display | `MediaCard.tsx`, `MediaModal.tsx`, `MediaDetailsHeader.tsx`, `SeasonList.tsx` | Shared components |

**How it works:**
1. On mount, `useShows()` fetches `GET /api/shows?limit=5000` — **all shows are loaded at once**
2. Filtering and sorting happen **entirely client-side** via `useMemo`:
   - Status filters: All, Watching, Up to Date, Haven't Started, Stopped, Favorites, Rewatches
   - Metadata filters: Genre, Language, Country (dynamically extracted from loaded data)
   - Sort options: Recently Added (by `id` descending), A-Z, Year (Newest), Year (Oldest)
3. Clicking a card opens `MediaModal` which fetches `GET /api/shows/{id}` for full details with episodes
4. `SeasonList` groups episodes by `season_number` and renders expandable accordion sections

**Sub-features on show detail:**
- **Toggle episode watched:** `POST /api/episodes/{episode_id}/watched` — flips `is_watched`, increments `watched_count` if marking as watched, then calls `_update_show_status()` to recalculate the show's status
- **Toggle season watched:** `POST /api/shows/{show_id}/seasons/{season_number}/watched` — if all episodes in season are watched, marks all unwatched; otherwise marks all watched
- **Toggle favorite:** `POST /api/shows/{id}/favorite` — flips `is_favorite` boolean
- **Toggle rewatch:** `POST /api/shows/{id}/rewatch` — toggles `watched_count` between 1 and 2 (binary toggle, not an increment)

---

### Feature 3: Movie Library

**Purpose:** Browse, filter, sort, and manage all tracked movies.

**Business Need:** Same as show library but for movies, with appropriate movie-specific filtering (Watched/Not Watched instead of status-based).

**Technical Implementation:**

| Layer | File | Details |
|---|---|---|
| Route | `app/routers/movies.py` | `GET /api/movies`, `GET /api/movies/{id}`, plus action endpoints |
| Frontend Page | `frontend/src/app/movies/page.tsx` | Client-side rendered |
| Data Hook | `frontend/src/hooks/useMovies.ts` | Fetching, filtering, sorting logic |

**How it works:**
- Structurally identical to Show Library but with movie-specific filters: All, Watched, Not Watched, Favorites, Rewatches
- `GET /api/movies` uses `prefix="/movies"` on the router, so the full path is `/api/movies`

**Sub-features on movie detail:**
- **Toggle watched:** `POST /api/movies/{movie_id}/watched` — flips `is_watched`, increments `watched_count` if marking as watched
- **Toggle favorite:** `POST /api/movies/{id}/favorite`
- **Toggle rewatch:** `POST /api/movies/{id}/rewatch` — same binary toggle pattern as shows. **Additionally sets `is_watched = True`** when toggling rewatch on (unlike shows)

---

### Feature 4: TMDB Search and Library Add

**Purpose:** Discover new movies and TV shows via TMDB and add them to the local library.

**Business Need:** Allows the user to grow their library beyond what was in the original TVTime export, treating this as a living media tracker.

**Technical Implementation:**

| Layer | File | Details |
|---|---|---|
| Route | `app/routers/library.py` | `GET /api/search`, `POST /api/library/add` |
| Frontend | `frontend/src/components/SearchBar.tsx` | Global search bar in nav |

**How it works:**
1. User types in the global `SearchBar` (min 3 characters, debounced 500ms)
2. Frontend calls `GET /api/search?q={query}`
3. Backend proxies to `TMDB /3/search/multi`, filters to `movie` and `tv` types only
4. For each result, backend checks if `tmdb_id` exists in the local `movies` or `shows` table, setting `in_library: true/false`
5. Results display in a dropdown with "Add" or "In Library" buttons
6. Clicking "Add" calls `POST /api/library/add` with `{tmdb_id, media_type}`
7. Backend inserts a **placeholder record** with `title="Loading..."` and the `tmdb_id`
8. A `BackgroundTask` is queued to call `sync_single_show()` or `sync_single_movie()` which fetches full metadata from TMDB and updates the record

**Placeholder handling:** Items stuck at `title="Loading..."` indicate failed TMDB sync. The RefreshButton addresses this.

---

### Feature 5: TMDB Metadata Sync

**Purpose:** Enrich database records with posters, overviews, genres, episode lists, and other metadata from TMDB.

**Business Need:** The raw GDPR export contains only show/movie titles and watch dates. TMDB enrichment makes the library visually browsable with posters and useful metadata.

**Technical Implementation:**

| Layer | File | Details |
|---|---|---|
| Service | `app/services/tmdb_sync.py` | `sync_single_show()`, `sync_single_movie()`, `sync_tmdb()` |
| Client | `app/services/tmdb_client.py` | HTTP session factory, genre fetcher, external ID resolver |
| CLI Entry | `python -m app.services.tmdb_sync` | Bulk sync all shows and movies |
| Background | `app/routers/library.py` | `background_sync_item()` via FastAPI BackgroundTasks |
| UI Trigger | `frontend/src/components/RefreshButton.tsx` | Retry failed syncs |

**Sync flow for a show (`sync_single_show()`):**
1. If no `tmdb_id`: try resolving via `tvdb_id` then `imdb_id` using the TMDB find API
2. If `tmdb_id` found: fetch `/3/tv/{tmdb_id}` for show-level metadata
3. Update show fields: `poster_path`, `overview`, `title`, `genres`, `year`, `total_episodes`, `language`, `country`
4. For each season in TMDB response:
   - If episode count matches local DB count AND all have `air_date`: skip (optimization)
   - Otherwise: fetch `/3/tv/{tmdb_id}/season/{n}` for episode details
   - Upsert episodes: update existing by `(season_number, episode_number)` key, create new ones as unwatched

**Sync flow for a movie (`sync_single_movie()`):**
1. If no `tmdb_id`: try resolving via `imdb_id` then `tvdb_id` using the find API
2. If `tmdb_id` found: fetch `/3/movie/{tmdb_id}` for full metadata
3. Update fields: `poster_path`, `overview`, `title`, `genres`, `year`, `language`, `country`

**Refresh failed items (`POST /api/library/refresh-failed`):**
- Queries for all movies/shows where `title == "Loading..."`
- Queues each for background re-sync

---

### Feature 6: Dark/Light Theme

**Purpose:** Visual theme switching with persistence.

**Business Need:** User comfort and accessibility across different lighting environments.

**Technical Implementation:**

| Layer | File | Details |
|---|---|---|
| Component | `frontend/src/components/ThemeToggle.tsx` | Client-side toggle |
| Styles | `frontend/src/app/globals.css` | CSS custom properties under `:root` and `[data-theme='dark']` |
| Flash prevention | `frontend/src/app/layout.tsx` | Inline script in head reads localStorage before paint |

**How it works:**
1. An inline script in `<head>` (before React hydration) reads `localStorage.theme` and sets `data-theme` attribute on `<html>`, preventing flash of wrong theme
2. `ThemeToggle` component syncs React state with `localStorage` and `document.documentElement.setAttribute`
3. All colors are defined as CSS custom properties that switch between `:root` (light) and `[data-theme='dark']` selectors

---

### Feature 7: GDPR Data Import Pipeline

**Purpose:** Import historical watch data from TVTime's GDPR CSV exports.

**Business Need:** The primary data ingestion mechanism — allows users to migrate their complete TVTime history.

**Technical Implementation:**

| Script | Purpose | Source Files |
|---|---|---|
| `scripts/import_gdpr.py` | Orchestrator: shows, episodes, watch logs, ratings/comments, reactions | Multiple GDPR CSVs |
| `scripts/import_movies.py` | Movie import with tracking data cross-reference | `users-customization-prod-data.csv`, `tracking-prod-records.csv` |
| `scripts/gdpr_parsers.py` | Core parsing logic for shows, episodes, watch logs, ratings, comments | Various GDPR CSVs |
| `scripts/import_utils.py` | `safe_int()`, `safe_date()`, `SessionLocal` | Utility |

**CRITICAL: This pipeline is currently broken** — it references models and fields not present in the active schema. See Schema Discrepancy in Section 6.

**Alternative:** `scripts/import_export.py` imports from TVTime's JSON export format (files in `export/`). This script also has broken imports (`from app.database` instead of `from app.db.database`) but is structurally simpler and closer to the current schema.

---

## 8. Cross-Feature Interaction Map

```mermaid
graph LR
    subgraph "Data Ingestion"
        GDPR["GDPR Import"] --> DB["Database"]
        JSON["JSON Import"] --> DB
    end

    subgraph "Data Enrichment"
        SYNC["TMDB Sync CLI"] --> TMDB["TMDB API"]
        SYNC --> DB
        BG["Background Sync"] --> TMDB
        BG --> DB
    end

    subgraph "User-Facing Features"
        DASH["Dashboard"] --> DB
        SHOWS["Show Library"] --> DB
        MOVIES["Movie Library"] --> DB
        SEARCH["Search"] --> TMDB
        SEARCH --> DB
        SEARCH -.->|triggers| BG
        REFRESH["Refresh Button"] -.->|triggers| BG
    end

    SHOWS --> MODAL["Media Modal"]
    MOVIES --> MODAL
    MODAL --> ACTIONS["Toggle Actions"]
    ACTIONS --> DB
```

### Feature Interdependencies

| Feature A | Feature B | Interaction |
|---|---|---|
| TMDB Search | Library Add | Search results feed into the add-to-library flow |
| Library Add | TMDB Sync | Adding triggers background metadata sync |
| TMDB Sync | Show/Movie Display | Sync populates poster_path, genres, overview that cards display |
| Episode Watch Toggle | Show Status | Toggling episodes triggers `_update_show_status()` to recalculate show status |
| Dashboard Stats | Shows and Movies | Dashboard aggregates across both tables |
| Refresh Button | TMDB Sync | Retriggers sync for `title="Loading..."` items |
| Theme Toggle | All Pages | CSS variables cascade to all components |
| GDPR Import | TMDB Sync | Import creates records without metadata; sync enriches them |

---

## 9. Frontend Architecture

### Rendering Strategy

| Page | Rendering | Reason |
|---|---|---|
| `/` (Dashboard) | SSR (async Server Component) | Stats are pre-rendered for fast initial load |
| `/shows` | CSR (`"use client"`) | Interactive filters, sorting, modal state |
| `/movies` | CSR (`"use client"`) | Interactive filters, sorting, modal state |

### Component Tree

```
RootLayout (layout.tsx) — Server Component
├── <nav> Top Navigation Bar
│   ├── Logo link (/)
│   ├── SearchBar (client) — TMDB search with add functionality
│   ├── Movies link (/movies)
│   ├── Shows link (/shows)
│   ├── ThemeToggle (client) — Dark/light mode
│   └── RefreshButton (client) — Retry failed TMDB syncs
└── {children}
    ├── Home (page.tsx) — Server Component (dashboard stats)
    ├── ShowsPage (shows/page.tsx) — Client Component
    │   ├── Filter bar (status tabs + genre/language/country/sort dropdowns)
    │   ├── MediaCard grid (show cards)
    │   └── MediaModal
    │       ├── MediaDetailsHeader (poster, metadata, favorite/rewatch toggles)
    │       └── SeasonList (expandable seasons with episode watch toggles)
    └── MoviesPage (movies/page.tsx) — Client Component
        ├── Filter bar
        ├── MediaCard grid (movie cards)
        └── MediaModal
            └── MediaDetailsHeader (poster, metadata, watched/favorite/rewatch toggles)
```

### State Management

There is **no global state management** (no Redux, Context, Zustand). State is managed locally:

- **Page-level state:** Filter, sort selections, selected item ID (via `useState`)
- **Data fetching state:** Loaded data arrays, loading flags (via custom hooks `useShows`/`useMovies`)
- **Modal state:** Detail data fetched on-demand when modal opens (in `MediaModal`)
- **Theme state:** `localStorage` + DOM attribute (in `ThemeToggle`)

### Design System

The CSS design system (`globals.css`) is derived from a **Figma marketing page analysis** documented in `docs/design.md`. Key characteristics:

- **Monochrome core** with light/dark mode support via CSS custom properties
- **Inter** sans-serif + **JetBrains Mono** monospace font pairing
- **Pill-shaped** buttons and tabs (`border-radius: 50px`)
- **Card-based** media grid with hover elevation effects
- **Spacing scale:** 1px, 4px, 8px, 12px, 16px, 24px, 32px, 48px
- **Typography scale:** caption (12px), body-sm (16px), body (18px), body-lg (20px), headline (26px), display-lg (64px), display-xl (86px)

### TMDB Image URLs

Poster images are constructed as: `https://image.tmdb.org/t/p/w500{poster_path}`

Where `poster_path` is stored as a relative path like `/abc123.jpg`. The `w500` size is used for card displays; `w92` is used in search results.

---

## 10. API Reference

### Base URL: `http://127.0.0.1:8000/api`

| Method | Path | Description | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/shows` | List all shows | `?skip=0&limit=1000` (max 5000) | `ShowResponse[]` |
| `GET` | `/shows/{show_id}` | Show detail with episodes | — | `ShowDetailResponse` |
| `POST` | `/episodes/{episode_id}/watched` | Toggle episode watched | — | `{status, is_watched, show_status}` |
| `POST` | `/shows/{show_id}/seasons/{season_number}/watched` | Toggle entire season | — | `{status, is_watched, show_status}` |
| `POST` | `/shows/{id}/favorite` | Toggle show favorite | — | `{status, is_favorite}` |
| `POST` | `/shows/{id}/rewatch` | Toggle show rewatch | — | `{status, watched_count}` |
| `GET` | `/movies` | List all movies | `?skip=0&limit=1000` (max 5000) | `MovieResponse[]` |
| `GET` | `/movies/{movie_id}` | Movie detail | — | `MovieDetailResponse` |
| `POST` | `/movies/{movie_id}/watched` | Toggle movie watched | — | `{status, is_watched}` |
| `POST` | `/movies/{id}/favorite` | Toggle movie favorite | — | `{status, is_favorite}` |
| `POST` | `/movies/{id}/rewatch` | Toggle movie rewatch | — | `{status, watched_count, is_watched}` |
| `GET` | `/dashboard/stats` | Aggregate statistics | — | `{shows, movies, total_episodes_watched, total_movies_watched}` |
| `GET` | `/search` | Search TMDB | `?q=query` | `{results: [{tmdb_id, title, media_type, poster_path, year, in_library}]}` |
| `POST` | `/library/add` | Add item from TMDB | `{tmdb_id: int, media_type: str}` | `{status: success}` |
| `POST` | `/library/refresh-failed` | Retry failed TMDB syncs | — | `{status, movies_queued, shows_queued}` |
| `GET` | `/` | Root welcome | — | `{message: "Welcome to TVTime API"}` |
| `GET` | `/health` | Health check with DB test | — | `{status, database}` |

### Pydantic Response Schemas

**`ShowResponse`** — `app/schemas.py:9`
```
{id, title, tmdb_id?, poster_path?, overview?, genres?, year?,
 total_episodes?, language?, country?, status, is_favorite, watched_count}
```

**`ShowDetailResponse`** extends `ShowResponse` — adds `watched_episode_count` and `episodes: List[EpisodeResponse]`

**`EpisodeResponse`** — `app/schemas.py:27`
```
{id, season_number?, episode_number?, name?, is_watched, watched_at?, air_date?, is_special}
```

**`MovieResponse`** — `app/schemas.py:40`
```
{id, title, tmdb_id?, poster_path?, overview?, genres?, year?,
 language?, country?, is_watched, is_favorite, watched_count}
```

**`MovieDetailResponse`** extends `MovieResponse` — currently identical (pass-through).

**`SearchAddRequest`** — `app/schemas.py:5`
```
{tmdb_id: int, media_type: str}
```

---

## 11. Import Pipelines

### Pipeline A: JSON Export Import (`scripts/import_export.py`)

**Data Source:** `export/tvtime-series-2026-07-13.json` and `export/tvtime-movies-2026-07-13.json`

**Status: Broken imports** — references `from app.database` and `from app.models` (should be `from app.db.database` and `from app.db.models`)

**Flow:**
1. `import_movies()`: Reads movie JSON, creates `Movie` records with uuid, tvdb_id, imdb_id, title, year, watch status, and computed `watched_count = rewatch_count + 1`
2. `import_shows()`: Reads series JSON, creates `Show` + nested `Episode` records. Uses `db.flush()` to get `show.id` before inserting episodes.

### Pipeline B: GDPR CSV Import (`scripts/import_gdpr.py` + `scripts/import_movies.py`)

**Data Source:** 62 CSV files in `gdpr/` directory

**Status: Broken models** — references `WatchLog`, `Rating`, `Comment`, `ShowReaction`, `MovieWatchLog` models and `Show`/`Movie` fields that don't exist in the current schema

**Intended Flow:**
1. `import_shows()` — Reads `followed_tv_show.csv` + `user_tv_show_data.csv` — Upserts `Show` records
2. `import_episodes()` — Reads `seen_episode_latest.csv`, `rewatched_episode.csv`, `ratings-3-prod-episode_votes.csv` — Upserts `Episode` records
3. `import_watch_logs()` — Reads seen/rewatched CSVs — Creates `WatchLog` records (BROKEN: model missing)
4. `import_ratings_and_comments()` — Reads ratings CSVs + `comments-prod-comments.csv` — Creates `Rating` and `Comment` records (BROKEN: models missing)
5. `import_movies.py` — Reads `users-customization-prod-data.csv` + `tracking-prod-records.csv` — Upserts `Movie` records, creates `MovieWatchLog` records (BROKEN: model missing)

**GDPR CSV files used:**

| CSV File | Purpose |
|---|---|
| `followed_tv_show.csv` | Show follow status, names |
| `user_tv_show_data.csv` | Show follow/favorite status |
| `seen_episode_latest.csv` | Episode watch records |
| `rewatched_episode.csv` | Episode rewatch records |
| `ratings-3-prod-episode_votes.csv` | Episode ratings |
| `ratings-live-votes.csv` | Live episode ratings |
| `comments-prod-comments.csv` | User comments |
| `tv_show_user_emotion_count.csv` | Show emotion reactions |
| `users-customization-prod-data.csv` | Movie metadata |
| `tracking-prod-records.csv` | Movie tracking/watch events |

### Pipeline C: Bulk TMDB Sync (`python -m app.services.tmdb_sync`)

**Status: Working**

Iterates all `Show` and `Movie` records, enriches each with TMDB metadata. This is run **after** data import.

---

## 12. Nuances, Subtleties & Gotchas

### Things You Must Know Before Changing Code

#### 1. Show Status Auto-Calculation is Fragile

**File:** `app/routers/shows.py` — `_update_show_status()`

The function only counts **non-special** episodes. If all non-special episodes are watched, it sets status to `up_to_date`. However:
- It only transitions `up_to_date` to `continuing` (never to `stopped` or other states)
- If a show has 0 total non-special episodes, the condition `total_eps > 0 and watched_eps >= total_eps` is False, so status never becomes `up_to_date`
- The function is called after **every** episode and season toggle — it commits inside itself, which means a double commit when the caller also commits

#### 2. Rewatch is a Binary Toggle, Not a Counter

**Files:** `app/routers/shows.py:84-94`, `app/routers/movies.py:48-59`

The "rewatch" feature does **not** count rewatches. It toggles `watched_count` between 1 and 2. This is a deliberate design choice (per `docs/notes.md`: "rewatched doesn't have to be a separate button to mark — it is calculated if it has been watched more than once").

**Movie-specific difference:** When toggling rewatch ON for a movie, it also sets `is_watched = True`. Shows do not do this.

#### 3. All Data is Loaded at Once

**Files:** `frontend/src/hooks/useShows.ts`, `frontend/src/hooks/useMovies.ts`

Both hooks fetch with `?limit=5000`. All filtering and sorting is client-side. For libraries with thousands of entries, this loads the entire dataset into browser memory on page load. There is no pagination or virtualized scrolling.

#### 4. Hardcoded Backend URL

**Every** frontend file that makes an API call uses `http://127.0.0.1:8000` as a hardcoded string. This appears in:
- `frontend/src/app/page.tsx` (SSR fetch)
- `frontend/src/hooks/useShows.ts`
- `frontend/src/hooks/useMovies.ts`
- `frontend/src/components/SearchBar.tsx`
- `frontend/src/components/MediaModal.tsx`
- `frontend/src/components/MediaDetailsHeader.tsx`
- `frontend/src/components/SeasonList.tsx`
- `frontend/src/components/RefreshButton.tsx`

This should be replaced with an environment variable (noted in `docs/notes.md`).

#### 5. CORS is Locked to localhost:3000

**File:** `app/main.py:14-20`

`allow_origins=["http://localhost:3000"]` — if you run the frontend on a different port or host, API calls will be blocked by CORS.

#### 6. No Error Handling on Detail Endpoints

**Files:** `app/routers/shows.py:34-37`, `app/routers/movies.py:20-23`

Both `get_show_detail()` and `get_movie_detail()` return `None` when the item is not found, instead of raising an `HTTPException(404)`. FastAPI will serialize `None` as a `null` JSON response with a 200 status code.

#### 7. Background Sync Creates Its Own DB Session

**File:** `app/routers/library.py:12-25`

`background_sync_item()` creates its own `SessionLocal()` instance rather than using FastAPI's dependency injection. This is correct because background tasks run outside the request lifecycle, but it means errors in background sync are only logged via `print()`, not returned to the caller.

#### 8. TMDB Sync Skips Season Fetch When Counts Match

**File:** `app/services/tmdb_sync.py:59-61`

The optimization that skips season re-fetching when episode counts match and all have air dates means **episode name updates from TMDB won't be picked up** for already-synced seasons.

#### 9. Genres Stored as Comma-Separated String

**Files:** `app/db/models.py:22`, `app/db/models.py:72`

Genres are stored as `"Action, Comedy, Drama"` — a denormalized comma-separated `Text` field, not a proper relational table. This is parsed client-side for filtering: `m.genres.split(', ')`. Changing the separator or genre names requires updates in both backend (sync) and frontend (parsing).

#### 10. UUID Generation is Only Used for Library Add

**File:** `app/routers/library.py:88,100`

When adding items via search, a `uuid.uuid4()` is generated for the `uuid` column. But shows imported via GDPR/JSON export use their original TVTime UUIDs. The UUID field is `unique=True` but has no application-level significance beyond being a required column.

#### 11. The `import_export.py` Script Uses Legacy Import Paths

**File:** `scripts/import_export.py:4-5`

```python
from app.database import SessionLocal  # Should be: from app.db.database
from app.models import Show, Episode, Movie  # Should be: from app.db.models
```

This script will fail with `ModuleNotFoundError`.

#### 12. The `migrate.py` and `reset_db.py` Scripts Use Legacy Import Paths

**Files:** `scripts/migrate.py:5`, `scripts/reset_db.py:1`

Both import from `app.database` instead of `app.db.database`. These utility scripts will fail at runtime.

#### 13. Season 0 is Sorted Last

**File:** `frontend/src/components/SeasonList.tsx:14-18`

Season numbers are sorted so that season 0 (Specials) appears **last** in the list, not first. Custom sort: `if (a === 0) return 1; if (b === 0) return -1;`

#### 14. The Search Bar Debounce is 500ms with a 3-Character Minimum

**File:** `frontend/src/components/SearchBar.tsx:36`

Queries shorter than 3 characters are ignored. The debounce timer resets on every keystroke.

#### 15. Poster Images Have No Fallback Beyond "No Image"

**Files:** `MediaCard.tsx:23-25`

If `poster_path` is `null`, a gray placeholder with "No Image" text is shown. There's no retry mechanism and no default poster image.

---

## 13. Technical Reference & Glossary

### Domain Glossary

| Term | Definition |
|---|---|
| **TVTime** | Commercial mobile app for tracking TV shows and movies. The original data source. |
| **GDPR Export** | Data dump that TVTime provides per EU GDPR regulations. Contains CSV files with all user data. |
| **TMDB** | The Movie Database — open API for movie/TV metadata, posters, and episode info. |
| **TVDB ID** | TheTVDB.com identifier. TVTime historically used TVDB IDs for shows. |
| **IMDB ID** | IMDb identifier (format: `tt0000000`). Some TVTime records include this. |
| **TMDB ID** | TMDB's internal identifier. The primary external ID used by this application. |
| **Show Status** | One of: `up_to_date`, `continuing`, `stopped`, `not_started_yet`, `watch_later` |
| **Watched Count** | For shows: binary 1 or 2 (rewatch toggle). For movies: tracks total watches but rewatch toggle is also binary. |
| **Background Sync** | FastAPI BackgroundTasks-based TMDB metadata fetch that runs after adding an item to the library. |
| **Color Block** | Design system term from `docs/design.md` — full-width colored panels used as section backgrounds. |

### Key Classes and Functions

#### Backend

| Symbol | File | Purpose |
|---|---|---|
| `Show` | `app/db/models.py:6` | SQLAlchemy ORM model for TV shows |
| `Episode` | `app/db/models.py:33` | SQLAlchemy ORM model for episodes, FK to Show |
| `Movie` | `app/db/models.py:52` | SQLAlchemy ORM model for movies |
| `get_db()` | `app/db/database.py:15` | FastAPI dependency that yields a DB session |
| `_update_show_status()` | `app/routers/shows.py:10` | Recalculates show status after episode toggle |
| `sync_single_show()` | `app/services/tmdb_sync.py:7` | Fetches and applies TMDB metadata for one show |
| `sync_single_movie()` | `app/services/tmdb_sync.py:92` | Fetches and applies TMDB metadata for one movie |
| `sync_tmdb()` | `app/services/tmdb_sync.py:138` | Bulk sync all shows and movies |
| `get_session()` | `app/services/tmdb_client.py:10` | Creates requests.Session with retry config |
| `fetch_genres()` | `app/services/tmdb_client.py:21` | Fetches genre ID to name mapping from TMDB |
| `find_tmdb_id()` | `app/services/tmdb_client.py:29` | Resolves external IDs (TVDB/IMDB) to TMDB IDs |
| `background_sync_item()` | `app/routers/library.py:12` | Background task wrapper for single-item TMDB sync |
| `search_tmdb()` | `app/routers/library.py:27` | TMDB multi-search with library existence check |
| `add_to_library()` | `app/routers/library.py:81` | Creates placeholder record + schedules background sync |
| `refresh_failed()` | `app/routers/library.py:115` | Re-syncs all items with title Loading |

#### Frontend

| Symbol | File | Purpose |
|---|---|---|
| `useShows()` | `hooks/useShows.ts:7` | Custom hook: fetch shows, manage filter/sort state |
| `useMovies()` | `hooks/useMovies.ts:7` | Custom hook: fetch movies, manage filter/sort state |
| `MediaCard` | `components/MediaCard.tsx:3` | Grid card showing poster, title, genre, year |
| `MediaModal` | `components/MediaModal.tsx:13` | Full-screen overlay for show/movie details |
| `MediaDetailsHeader` | `components/MediaDetailsHeader.tsx:12` | Detail header with poster, metadata, action buttons |
| `SeasonList` | `components/SeasonList.tsx:10` | Accordion season/episode list with watch toggles |
| `SearchBar` | `components/SearchBar.tsx:15` | TMDB search with add-to-library dropdown |
| `ThemeToggle` | `components/ThemeToggle.tsx:5` | Light/dark mode toggle button |
| `RefreshButton` | `components/RefreshButton.tsx:6` | Button to retry failed TMDB syncs |
| `Dropdown` | `components/Dropdown.tsx:12` | Reusable dropdown for genre/language/country/sort filters |

### Environment Variables

| Variable | Required | Purpose | Example |
|---|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/tvtime` |
| `TMDB_API_KEY` | Yes (for enrichment) | TMDB API v3 key | `49c95010ef...` |
| `POSTGRES_USER` | For Docker | PostgreSQL username | `postgres` |
| `POSTGRES_PASSWORD` | For Docker | PostgreSQL password | `postgres` |
| `POSTGRES_DB` | For Docker | PostgreSQL database name | `tvtime` |

### CLI Commands

| Command | Purpose |
|---|---|
| `docker compose up -d` | Start PostgreSQL container |
| `docker compose down` | Stop PostgreSQL container |
| `docker compose down -v` | Wipe database volume entirely |
| `alembic upgrade head` | Apply database migrations |
| `python -m scripts.import_gdpr` | Import GDPR CSV data (currently broken) |
| `python -m scripts.import_movies` | Import GDPR movie data (currently broken) |
| `python -m scripts.import_export` | Import JSON export data (broken imports) |
| `python -m app.services.tmdb_sync` | Bulk TMDB metadata sync |
| `uvicorn app.main:app --reload` | Start backend dev server |
| `cd frontend && npm run dev` | Start frontend dev server |

---

## 14. Planned Features & Known Issues

> Source: `docs/notes.md`

### Known Bugs / Fixes Needed

1. **Hardcoded backend URL** — Replace `http://127.0.0.1:8000` with environment variables across all frontend files
2. **Import status calculation** — Shows may have all episodes watched but incorrect status after import
3. **Rewatch semantics** — Should be calculated from watch count, not a separate toggle; show is "rewatched" if any episode is rewatched
4. **Search UX** — Search should return items already in library (with click-to-open), not just "In Library" label. Non-library items should show a preview popup before adding. "Add" button not visible in dark mode.
5. **Library refresh on add** — New items should appear in the grid without full page refresh
6. **Remove title** — No delete functionality exists. Notes specify: keep watch history when removing if ever watched
7. **Missing runtime** — Show/movie duration not displayed in modal
8. **TMDB link arrow direction** — Arrow points backward instead of forward on "View on TMDB" link

### Planned Small Tweaks

- Status icons on poster cards (green checkmark for watched/up-to-date, red minus for stopped, blue for watching)
- Favorite heart icon on poster card top-left corner
- Reusable icon components

### Planned Big Features

- **Watch dates display** — Show dates of viewing for movies and first/last episode dates for shows
- **Edit capability** — Per-title editing of rating, review, status, and watch dates
- **Rating system** — 5-star rating for movies, shows, and individual episodes with text review support
- **Lists feature** — Import TVTime lists data from `export/` JSON. Display as horizontal scroll rows with vertical stacking. Each list shows up to 10 titles with "show all" expansion.
- **Recommendation engine** — pgvector-based embedding model for personalized recommendations

### Technical Debt

- Two parallel import pipelines that don't share schema
- Legacy scripts with broken import paths
- No tests of any kind
- No logging framework (uses `print()` statements)
- No error handling middleware
- No database connection pooling configuration
- `docs/` and `scripts/` are gitignored — development knowledge is not version-controlled

---

## Appendix A: File Index

| Priority | Path | Type | Lines | Purpose |
|---|---|---|---|---|
| 3 | `app/main.py` | Entry | 37 | FastAPI app, CORS, router registration |
| 3 | `app/db/models.py` | Model | 77 | ORM definitions: Show, Episode, Movie |
| 3 | `app/db/database.py` | Config | 21 | Engine, session factory, get_db |
| 3 | `app/schemas.py` | Schema | 63 | Pydantic request/response models |
| 3 | `app/routers/shows.py` | Route | 95 | Show/episode CRUD + status logic |
| 3 | `app/routers/movies.py` | Route | 60 | Movie CRUD |
| 3 | `app/routers/library.py` | Route | 128 | TMDB search, add-to-library, refresh |
| 3 | `app/routers/dashboard.py` | Route | 24 | Aggregate stats endpoint |
| 3 | `app/services/tmdb_sync.py` | Service | 166 | TMDB metadata sync engine |
| 2 | `app/services/tmdb_client.py` | Service | 39 | TMDB HTTP client utilities |
| 2 | `frontend/src/app/layout.tsx` | Layout | 60 | Root layout, nav, theme flash prevention |
| 2 | `frontend/src/app/page.tsx` | Page | 49 | SSR dashboard |
| 2 | `frontend/src/app/shows/page.tsx` | Page | 106 | CSR shows listing |
| 2 | `frontend/src/app/movies/page.tsx` | Page | 106 | CSR movies listing |
| 2 | `frontend/src/hooks/useShows.ts` | Hook | 107 | Show data + filter/sort logic |
| 2 | `frontend/src/hooks/useMovies.ts` | Hook | 104 | Movie data + filter/sort logic |
| 2 | `frontend/src/components/SeasonList.tsx` | Component | 149 | Season accordion with watch toggles |
| 2 | `frontend/src/components/MediaDetailsHeader.tsx` | Component | 157 | Detail header with actions |
| 2 | `frontend/src/components/SearchBar.tsx` | Component | 143 | TMDB search + add |
| 2 | `frontend/src/components/MediaModal.tsx` | Component | 76 | Modal wrapper |
| 2 | `frontend/src/components/MediaCard.tsx` | Component | 36 | Poster grid card |
| 1 | `frontend/src/components/ThemeToggle.tsx` | Component | 50 | Theme switcher |
| 1 | `frontend/src/components/RefreshButton.tsx` | Component | 54 | Sync retry button |
| 1 | `frontend/src/components/Dropdown.tsx` | Component | 90 | Filter dropdown |
| 1 | `frontend/src/types/media.ts` | Types | 50 | TypeScript interfaces |
| 1 | `frontend/src/app/globals.css` | Styles | 350 | Complete design system |
| 1 | `frontend/src/components/SearchBar.module.css` | Styles | 129 | SearchBar scoped styles |
| 1 | `scripts/gdpr_parsers.py` | Import | 135 | GDPR CSV parsing (broken) |
| 1 | `scripts/import_gdpr.py` | Import | 48 | GDPR import orchestrator (broken) |
| 1 | `scripts/import_movies.py` | Import | 141 | Movie GDPR import (broken) |
| 1 | `scripts/import_export.py` | Import | 105 | JSON export import (broken imports) |
| 1 | `scripts/import_utils.py` | Util | 27 | safe_int, safe_date helpers |
| 1 | `alembic/versions/99eb1953ff3d_baseline.py` | Migration | 113 | Baseline schema |
| 1 | `alembic/env.py` | Config | 87 | Alembic environment |
| 1 | `docs/design.md` | Doc | 578 | Design system specification |
| 1 | `docs/notes.md` | Doc | 53 | TODOs, bugs, planned features |

---

## Appendix B: Assumptions

| # | Assumption | Confidence | Basis |
|---|---|---|---|
| 1 | The GDPR import pipeline was developed against an older version of the schema and has not been updated | High | Import scripts reference 6+ models not in current models.py |
| 2 | The JSON export pipeline (import_export.py) was the original import method; GDPR pipeline was a later addition | Medium | import_export.py uses simpler import paths that match an older flat structure |
| 3 | The application is intended for single-user use only | High | No auth, hardcoded CORS origin, README says "your" data |
| 4 | The design system in docs/design.md was generated by analyzing Figma's marketing site and adapted for this project | High | File header says "Figma-design-analysis" and references figmaSans |
| 5 | The watched_count binary toggle (1 to 2) is intentional, not a bug | Medium | docs/notes.md describes desired behavior as calculation-based, suggesting current implementation is temporary |

---

*End of document. This file is self-contained and can be used as the primary reference for any development work on the TVTime codebase.*
