# troubleshooting

the things that actually go wrong, roughly in the order you'll hit them. each one: what you see, why, what to do.

useful everywhere:
```bash
docker compose ps                 # what's running, and whether it's healthy
docker compose logs -f api        # backend output (also: db, web)
curl http://localhost:8000/health # {"status":"ok","database":"connected"} = api + db are fine
```

## the launcher

**"docker isn't installed" / "docker didn't start"**
the launcher needs docker desktop running. open it by hand, wait for the whale icon to settle, run the launcher again. on linux, docker desktop has to be the one installed (the launcher starts it with `systemctl --user start docker-desktop`).

**the browser opens but the page doesn't load**
the first run builds three images, and the api runs every migration before it says it's healthy. that can take a few minutes. wait, then refresh. if it never comes up, `docker compose logs api` says why.

**mac: "start.command can't be opened"**
gatekeeper. right-click → open, the first time only.

## nothing loads / everything is empty

**the page loads but shows no shows, no movies, nothing, and the browser console says cors**
the api only accepts requests from `FRONTEND_URL` (default `http://localhost:3000`). if you opened the app on another port or as `127.0.0.1:3000`, either use `http://localhost:3000` or change `FRONTEND_URL` in `.env` and restart the api.

**the page shows an error about fetching, or the dashboard won't render**
the api isn't up. check `curl http://localhost:8000/health`. no answer → `docker compose ps` / `logs api`. answer with `"status":"error"` → it's the database, see below.

**dev mode: frontend can't reach the api at all**
`frontend/.env.local` is missing or wrong. it needs `NEXT_PUBLIC_API_URL=http://localhost:8000/api`. restart `npm run dev` after changing it, since next reads it on start.

**changed `NEXT_PUBLIC_API_URL` in `.env` and nothing changed**
it's baked into the frontend when the image is built. run the launcher again (it always rebuilds).

## tmdb

**cards say "loading..." with no title or poster**
the library hasn't been synced with tmdb yet. after an import a sync starts by itself; settings shows how far along it is. otherwise hit "sync library" in settings. it's rate-limited on purpose, so a big library takes a few minutes.

**search finds my library but nothing from tmdb, and sync does nothing**
the tmdb key is missing or wrong. the easy fix: run the launcher again. it checks the key with tmdb and asks for a new one if it doesn't work. by hand: check `TMDB_API_KEY` in `.env`. it has to be the short **"API Key"** from [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api), not the long "API Read Access Token". after fixing it recreate the api (`docker compose up -d api`; a plain `restart` keeps the old key), or restart uvicorn in dev.

**some titles never get posters**
tmdb couldn't match them, usually because the title in the import doesn't match tmdb's. when sync finishes it says how many titles failed. running "sync library" again retries them. a title that still won't match can be removed and added again from search.

**posters are broken but titles and overviews are fine**
posters load straight from `image.tmdb.org` in your browser, so an ad blocker, vpn or firewall that blocks it will break them.

## database

**`/health` says `password authentication failed`**
postgres only reads `POSTGRES_USER` / `POSTGRES_PASSWORD` the **first** time it creates its volume. if you changed them afterwards, the db still has the old ones. put the old values back in `.env` (and in `DATABASE_URL`). starting over with a fresh volume also works, but deletes your library, so export a backup first.

**`DATABASE_URL is not set`**
there's no `.env` in the repo root. `cp .env.example .env` and fill it in (the launcher does this on first run).

**port 5432, 8000 or 3000 is already in use**
something else has the port: another postgres, or the docker app while you run dev mode. the launchers handle this on their own: they move tvtime to the next free port, write it to `TVTIME_WEB_PORT` / `TVTIME_API_PORT` / `TVTIME_DB_PORT` in `.env` (plus `FRONTEND_URL`, `NEXT_PUBLIC_API_URL` and `DATABASE_URL` to match) and open the right address. if you installed tvtime as an app on `localhost:3000` and the app port moved, open the new address and install it again. running `docker compose up` by hand? set those ports in `.env` yourself. for dev mode, `docker compose stop api web` leaves just the db running.

**`alembic check` fails / "target database is not up to date"**
run `alembic upgrade head` first. if `check` still fails, `models.py` has changes with no migration; see [development.md](development.md#change-the-schema).

## import and export

**import finishes but the library looks half empty**
the import loads your history; posters, overviews and episode lists come from the tmdb sync afterwards. wait for the sync to finish.

**re-imported a backup and everything looks bare**
expected. exports leave out tmdb data to stay small, so a re-import needs a sync to look right again.

**"replace library" says a sync is running**
replace waits for the library sync to finish, so it can't get stuck halfway. wait until settings stops showing sync progress, then import again.

**reviews or genres missing after an import**
backups exported before late december 2026 don't contain reviews or genres. with **replace library** your current ones are kept for every title in the file. restoring an old backup into an empty library can't bring them back. genres come back on their own after the sync.

**import chose "replace library" by accident**
replace really deletes. if you exported a backup earlier, import that. nothing else can bring it back.

## still stuck
check the open bugs in [notes.md](notes.md). for code problems, [development.md](development.md) has the dev setup and checks.
