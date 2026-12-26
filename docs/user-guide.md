# user guide

what every page does and how to get things done. for installing it, see the [readme](../README.md#running-it). if something looks broken, [troubleshooting](troubleshooting.md).

## contents
1. [getting your stuff in](#getting-your-stuff-in)
2. [the nav bar](#the-nav-bar)
3. [dashboard](#dashboard)
4. [shows and movies](#shows-and-movies)
5. [a title's details](#a-titles-details)
6. [episodes and seasons](#episodes-and-seasons)
7. [lists](#lists)
8. [recap](#recap)
9. [settings: import, export, sync](#settings-import-export-sync)
10. [how statuses work](#how-statuses-work)
11. [undo, remove and getting things back](#undo-remove-and-getting-things-back)

## getting your stuff in
two ways:
- **you have a tvtime export:** settings (gear, top right) → import → pick the gdpr `.zip` or a `.json` backup → **merge**. a tmdb sync starts on its own afterwards to fetch posters, overviews and episodes. give it a few minutes.
- **starting fresh:** type a title into the search bar at the top, pick it from the tmdb results, **add to library**.

## the nav bar
- **links** to dashboard, shows, movies, lists and recap. the pill slides to the page you're on.
- **search** looks through your library and tmdb at once. your own titles show first (instantly), tmdb results under them. arrow keys move, enter opens, esc closes. a library result opens its details; a tmdb result opens a preview with **add to library** and **add to list**.
- **theme** menu: light, dark, or system (follows your device, even when it switches at sunset).
- **settings** (gear): export, import, sync library.

## dashboard
- **left:** two flip cards, one for shows and one for movies. they wobble now and then to say they can be clicked. the front has the count and how many are in each status (watching, up to date, stopped, not started; watched and watchlist for movies). click the card (or its round flip button) to turn it over to **time spent**, in days and hours, and how it splits into first watches and rewatches.
- **right:** a greeting and a two-row reel of what you watched recently: posters only (click one to open it) run left along the top, drop down, and run back along the bottom. hover to pause it, or use the pause button in its corner.
- if your device is set to reduce motion, nothing moves: the cards flip instantly and recently watched is a plain grid.
- if watch time says there's nothing yet but you've marked things watched, the library hasn't been synced, so there are no runtimes to add up. run **sync library**.

## shows and movies
both pages work the same way:
- **status tabs** across the top. shows: all, watching, up to date, not started, stopped, favorites, rewatched. movies: all, watched, watchlist, favorites, rewatched.
  - **rewatched** (shows) lists any show where you've rewatched at least one episode. the ×2 badge on the poster only shows up once you've rewatched the whole thing.
- **pickers** for genre, language, country and sort (recent activity, a–z, newest first, oldest first). to find one title, use the search in the top bar.
- the **badge legend** explains the little round marks on posters.
- the grid loads 50 at a time as you scroll.
- your filters live in the url, so back, refresh and bookmarks keep your place. an open title is in the url too, so back closes it (handy on a phone).

## a title's details
click any poster. you get:
- **poster, title and facts** (year, runtime, genres, network or country)
- **your rating** card. for a movie it's your 1–5 stars, with a word for each (bad, okay, good, great, wow). for a show it's the average of your episode ratings, plus a small chart of how many episodes you gave each star.
- **actions:**
    - **next up** (shows) jumps to the next episode to watch; **mark watched** (movies) logs a watch. press it again on something watched to log a rewatch.
    - **favorite**
    - **add to list** — tick or untick any of your lists
    - **status pill** (shows): one click stops watching, another resumes
    - **remove** from the library
- **overview** from tmdb, with a link to the tmdb page
- **review** — write whatever you want. it's saved separately from your rating.
- for shows, the **seasons** (next section).
- **‹ ›** arrows either side of the popup (under it on a phone) step to the previous or next title in whatever you opened it from (the filtered shows or movies grid, a list, the dashboard reel, the recap wall). the ← → keys do the same. half-written review? it asks before moving on.

posters you've written a review for get a little folded corner (a dogear) bottom right, in the shows and movies grids and in lists.

on a phone the poster shrinks into the heading and the seasons come before the overview, so catching up is right there.

## episodes and seasons
- the season holding your next episode opens by itself and scrolls into view.
- the round button on each episode marks it watched: empty ring = not watched, green tick = watched, ×2, ×3… = rewatched that many times.
- the button on a season header marks the whole season: every aired episode you haven't watched yet. episodes you've already seen don't get an extra watch, and unaired ones are left alone. once every aired episode is watched, the same button asks whether to unwatch the season or log a rewatch.
- the thin bar under each season shows how much of it you've watched: blue while you're watching, green when it's done, red if you stopped the show.
- **up to here** on an episode marks it and every earlier aired episode as watched, in one go.
- rate an episode 1–5 from its row.
- episodes that haven't aired yet are dimmed and show their air date. a season that hasn't aired says **not aired yet** (or when it airs) and has nothing to mark.
- specials (season 0) sit at the bottom and never count towards stats.

## lists
- the lists page shows each list as a row of up to 10 posters, with **view all** when there are more. click the name or view all to open the whole list.
- **new list** from the page. **reorder** there lets you drag the rows to reorder your lists.
- inside a list: **reorder** mode lets you drag posters, **remove titles** puts a remove button on each one (it asks first, then offers undo).
- to rename or delete a list, open it and use the **⋯** button next to the other actions. delete asks first, and the titles stay in your library.
- lists imported from tvtime can hold titles you never tracked. those show a **+**. click it, pick the right match from tmdb, and it's added to your library and linked in the list. nothing is added until you pick.
- add something to a list from its details (**add to list**) or straight from a search preview.

## recap
- pick a year at the top. you get the year's hours watched, and how many episodes, shows, movies and rewatches.
- the monthly chart (and the table under it) shows each month. pick a month to see just that month.
- **poster wall:** under the chart, the posters of everything you watched, one row per month. a show you watched across three months shows up in all three. the blue tag is how many episodes that month, the orange one means you watched a movie more than once. click a poster to open it.
- every rewatch counts, because it's all read from the watch log.
- months follow your own time zone (your browser's), so a 1am watch on new year's lands in the right year.
- watches of titles with no runtime yet count as zero minutes until a sync fills it in.

## settings: import, export, sync
- **export** downloads your whole library (shows, episodes, movies, watch history, ratings, reviews, genres, lists) as one `.json`. do this before anything risky. posters and overviews are left out to keep it small; a sync brings them back. which episodes are specials is kept. backups made before this change lose the special label on episodes inside normal seasons. backups made before late december 2026 have no reviews or genres in them.
- **import** takes a tvtime gdpr `.zip` or a tvtime `.json` backup. episode and movie ratings from the gdpr zip come in as stars: bad 1, ok 2, good 3, great 4, wow 5. you choose:
    - **merge** (the safe default) adds what's in the file and keeps everything you have
    - **replace library** deletes everything first. it asks twice. there's no undo, so export first. if the file has no reviews or genres of its own (an older backup, or a tvtime export), your current reviews and genres are put back on every title the file brings back. you can't replace while a library sync is running; wait for it to finish.
  a sync starts by itself after an import.
- **sync library** fetches posters, overviews, genres, runtimes and episode lists from tmdb for your whole library. it runs in the background and shows `x / y synced` while it works. run it again any time, e.g. when new episodes of your shows come out.

## how statuses work
shows set their own status as you watch:

| status | means |
|---|---|
| **not started** | nothing watched yet |
| **watching** | some episodes watched, more aired ones left |
| **up to date** | every aired episode watched |
| **stopped** | you gave up on it. click the status pill in the details view to stop; click it again to resume |

watching an episode of a stopped show moves it back to watching. clicking the pill again does the same without watching anything.

movies are **watched** once you've logged a watch, otherwise **watchlist**.

ratings and watching are linked one way: rating something you haven't watched marks it watched (with undo). clearing a rating doesn't un-watch it.

## undo, remove and getting things back
- removing a title or a list item asks first, then shows an **undo** toast for a few seconds. rating something unwatched (which marks it watched) just shows the undo toast.
- **remove** never deletes your history. the title and every watch of it are kept, just hidden from the library and from library search. to get it back, search for it, pick it from the tmdb results and **add to library**: it comes back with all its history. (right after removing, the details view also offers **add back to library**.)
- **replace library** on import is the one thing that really deletes. export first.
