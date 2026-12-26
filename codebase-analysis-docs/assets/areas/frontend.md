# Frontend detail (pages, components, hooks)

Companion to [`../../CODEBASE_KNOWLEDGE.md`](../../CODEBASE_KNOWLEDGE.md), pinned to the same commit (`8d7ab48`; the full pass was at `7acc6c7`, and only the season, recap and settings notes changed since). Paths are relative to the repo root.

This file keeps the page-by-page UI notes and the component catalog that were hand-maintained in the previous revision (old sections 6 and 10). Items re-read in this pass carry a `path:line`. Items without one were carried over unchanged and are marked *(carried over)*: they matched the file names and comments seen, but their exact behaviour wasn't re-traced.

## Shell (`frontend/src/app/layout.tsx`)

- Server component. Nav: logo, `SearchBar` (centre), `NavLinks`, `ThemeToggle`, `SettingsDropdown` (`layout.tsx:77-93`); `ConfirmHost` after the page (`:95`).
- Theme script runs before paint: `localStorage.theme` if `light`/`dark`, else `prefers-color-scheme`, sets `data-theme` on `<html>` (`layout.tsx:44-57`). It sits in `<body>`, despite the file header.
- `react-hot-toast` `Toaster` at bottom-centre, styled with tokens (`layout.tsx:58-73`).
- Fonts: Inter and JetBrains Mono from `next/font/google`, downloaded at build time and served by the app; Inter preloaded, mono not (`layout.tsx:22-26`). They set `--font-inter` / `--font-jetbrains-mono`, which `--font-sans` / `--font-mono` in `variables.css` use. NOTE (from the authors): don't go back to a Google Fonts `@import` in CSS; it was a render-blocking request to another host and delayed first paint by ~130-250 ms in their measurements (commit `225c6f9`).
- `template.tsx` re-mounts per navigation so the page-enter animation plays; `loading.tsx` is the skeleton; `error.tsx` the error boundary; `manifest.ts` makes it installable *(carried over)*.

## Dashboard (`frontend/src/app/page.tsx`)

- Server component; fetches `/stats` and `/dashboard/recent?limit=30` in parallel, `no-store` (`page.tsx:41-60`).
- Left column (`FitHeight`): `DashboardShowsStats`, `DashboardMoviesStats`, each a `FlipCard`. Front: total and a `HoverStackedBar` of statuses. Back: `TimeSpent`. The hidden face is `inert`; idle wobble every 6 s that stops on hover, focus, flip and reduced motion. From 960 px the page fits the viewport and `FitHeight` scales the column on short screens *(carried over)*.
- Right column: greeting with total time (watch + rewatch, rounded to days, `page.tsx:62-66`; asks you to sync when there are watches but no runtimes, `:81-82`), then `WatchShelf` → `RecentReel`: small posters on one loop over two rows, moved by a requestAnimationFrame loop, a plain grid under reduced motion *(carried over)*.
- `WatchShelf` calls `router.refresh()` on `library-updated` (`components/dashboard/WatchShelf.tsx:35-37`).
- `/api/shows/dashboard` (watching / upcoming) is gone; it had no caller and was removed.

## Shows and Movies (`app/shows/page.tsx`, `app/movies/page.tsx` → `components/library/LibraryPage.tsx`)

- Server shells around the shared client `LibraryPage` with `useLibrary('show' | 'movie')`.
- `useLibrary` loads `/{kind}s?limit=5000` once, re-fetches on `library-updated`, polls every 2 s while a title is "Loading..." (`hooks/useLibrary.ts:94-122`).
- Status tabs (`utils/labels.ts:47-48`) and their rules (`useLibrary.ts:28-38`). Shows: All, Watching (`continuing`), Up to date, Not started, Stopped, Favorites, Rewatched (`is_rewatched`). Movies: All, Watched, Watchlist, Favorites, Rewatched (`watched_count > 1`).
- Facets: genre, language, country, built from the loaded items (`useLibrary.ts:124-126`).
- Sorts: Recent activity (default, `last_activity_at` from the API), A–Z, Newest first, Oldest first (`useLibrary.ts:40-49`).
- Filters and sort live in the URL (`?status=&genre=&lang=&country=&sort=`) via `history.replaceState` (`useLibrary.ts:63-68`), so refresh and Back keep them. No title filter on purpose: the nav search covers it. The open title is `?open=<id>` as a pushed history entry, so Back closes the modal (`LibraryPage.tsx:36`).
- Infinite scroll: 50 cards at a time via `IntersectionObserver` (`LibraryPage.tsx:24`, `:85-86`).
- Empty result shows what's filtered with a Clear filters button; the header shows "x of y" *(carried over)*.

## Title details (`components/media/MediaModal.tsx`)

- Fetches `/{type}s/{id}`; while the title is "Loading..." polls every 1 s, 15 tries, then shows an error pointing at Sync library (`MediaModal.tsx:40-42`, `:112-140`).
- Left panel `MediaDetailsHeader`: poster (from 1024 px; smaller screens get a mini poster in the heading), `RatingCard` (movies: stars with a word from `RATING_WORDS`, `utils/labels.ts:30`; shows: average with a 1-5 histogram of episode ratings), actions (Next up, Mark watched / Watched ×N, Favorite, Add to list, a status pill that toggles Stopped, Remove with confirm then Undo), fact chips, overview, "View on TMDB", review box (Escape cancels) *(carried over)*.
- A removed title opens a short view with Add back to library, which calls `/restore` (`MediaModal.tsx:152`).
- Right panel (shows): `SeasonList` → `SeasonAccordion` → `EpisodeRow`.
- Back / forward: optional `sequence: TitleRef[]` and `onNavigate` (`MediaModal.tsx:35-36`, `:50-55`, `:79-80`). ‹ › sit outside the card (under it below 600 px) and ← → step, except in fields, ratings, menus and listboxes (`KEEP_ARROWS`, `:48`). Unsaved review text asks first. Callers: `LibraryPage` (filtered grid), Lists page and `ListModal`, `WatchShelf`, `PosterWall`. Search opens titles without a sequence *(callers carried over)*.

## Seasons and episodes (`components/seasons/*`, `hooks/useEpisodeActions.ts`)

- Specials season sorts to the bottom. Headers show watched/total and a bulk toggle; a season with no episodes reads "Not aired yet"; a thin bar shows the watched share (blue watching, green done, red stopped) *(carried over)*.
- Watched episode or fully watched season → `chooseAction` Unwatch / Log rewatch (`useEpisodeActions.ts:58-67`). "Fully watched" means every aired episode is watched, or every episode when none has aired (`SeasonAccordion.tsx:49-54`). A partly watched season sends `watch`, which marks only its aired, unwatched episodes; the API returns the `episode_ids` it changed and only those are patched (`useEpisodeActions.ts:97-107`).
- "Up to here" calls `watch-up-to`; the toast says how many were marked (`useEpisodeActions.ts:110-121`).
- Rating an unwatched episode marks it watched and offers Undo, which restores the old rating and unwatches (`useEpisodeActions.ts:127-156`).
- After each action the open show is patched in place and `next_episode_id` re-fetched (`useEpisodeActions.ts:71-78`).
- Unaired episodes are dimmed, read "Airs Jan 7" and can't be marked watched from the row *(carried over)*.

## Search (`components/search/*`)

- 250 ms debounce; local and TMDB searches in parallel, the previous query aborted (`SearchBar.tsx:36`, `:76-92`). Library matches under "In your library", TMDB under "From TMDB", a note when TMDB is unavailable.
- ARIA combobox: arrows move, Enter opens, Escape closes or clears *(carried over)*.
- In library → `MediaModal`; not in library → `SearchPreviewModal` with Add, which posts `/library/add` (`SearchBar.tsx:117`) and then opens the full modal.

## Lists (`app/lists/page.tsx`, `components/lists/*`, `hooks/useLists.ts`)

- Each list is a `ListRow` preview (the API returns the first 10 items plus `total_items`, `app/routers/lists.py:44`, `:83-92`). The name opens `ListModal`.
- `ListModal`: browse, reorder (drag, `@dnd-kit`, `/lists/{id}/items/reorder`) and edit ("Remove titles": confirm, remove, Undo restores at the same `custom_order`). Rename and Delete live in its ⋯ menu; the page owns `ListFormDialog` and the delete confirm *(carried over)*. List order uses `/lists/reorder` (`useLists.ts:111-112`).
- Unmatched entries open `MatchPicker`: search TMDB, add the pick to the library, then `PATCH .../match`.
- `AddToListMenu` in the title modal and search preview; adding a title that isn't in the library adds it there too (`docs/notes.md` "decided").

## Recap (`app/recap/page.tsx`, `components/recap/*`, `hooks/useRecap.ts`)

- Sends the browser's IANA zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`, `useRecap.ts:15`) as `?tz=`; refetches on `library-updated` (`useRecap.ts:34-38`). Requests go through `api()` (`useRecap.ts:18-21`).
- `RecapStatTiles` (hours, episodes, shows, movies, rewatches), `MonthlyChart` (pick a month), `MonthTable` (same data as a table), `PosterWall` (titles by month).

## Settings (`components/settings/SettingsDropdown.tsx`)

- Export: `GET /api/export` downloaded through a temporary link *(carried over)*.
- Import: `.json` / `.zip`, then Merge or Replace library… (second confirm for Replace, which says reviews and genres are kept when the file has none), posts `file` + `reset_db`, reloads (`SettingsDropdown.tsx:34-65`). Replace while a sync runs gets a 409, shown as the error toast.
- Sync library: `POST /library/sync-all`; the menu shows "x / y synced" from `useSyncStatus` (2 s poll, `hooks/useSyncStatus.ts:20`) and a toast at the end.

## Theme (`components/ui/ThemeToggle.tsx`, `app/styles/variables.css`)

Light / Dark / System. Light and Dark persist in `localStorage.theme`; System removes it and follows `prefers-color-scheme`. All colours are tokens that switch on `data-theme`. Black and white is the base palette; pastels are for small accents only (`AGENTS.md`, `docs/design.md`).

## Window events

| Event | Fired by | Listened by |
|---|---|---|
| `library-updated` | `notifyLibraryUpdated()` after any mutation (`utils/api.ts:93-95`) | `useLibrary.ts:110`, `useLists.ts:83`, `useRecap.ts:36`, `ListModal.tsx:99`, `WatchShelf.tsx:36` |

The `show-rating-updated` and `open-search` events in the previous revision no longer exist (grep of `frontend/src`).

## Component catalog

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

## Hooks

| Hook | File | Returns / does |
|---|---|---|
| `useLibrary(kind)` | `hooks/useLibrary.ts:70-147` | `{loading, error, total, filtered, filters, setFilter, clearFilters, isFiltered, statusTabs, allGenres, allLanguages, allCountries}` |
| `useEpisodeActions(showId, setDetails)` | `hooks/useEpisodeActions.ts:69-159` | `{toggleEpisode, toggleSeason, watchUpTo, rateEpisode}` |
| `useLists()` | `hooks/useLists.ts` | list data and every list mutation (create, rename, delete, reorder, add, remove, restore, match) |
| `useRecap()` | `hooks/useRecap.ts` | years, year and month fetches with the browser zone |
| `useSyncStatus()` | `hooks/useSyncStatus.ts` | sync progress polling, start, toast at the end |
| `useMenuKeys`, `useModalTarget`, `usePresence`, `useReducedMotion` | `hooks/` | menu keys; keep modal content while it animates out; delay unmount for exit animations; live reduced-motion flag |
