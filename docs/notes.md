## open

### lists
- **delete dialogs don't match.** removing a title from the library uses `react-confirm-alert` (red title, right-aligned buttons, "yes, remove"). deleting a list and removing a list item use two separate hand-rolled overlays (centered buttons, different copy). make one shared `ConfirmDialog` and use it everywhere.
- **delete button sits on the far right**, not next to the list name like planned. also it's a red-outlined pill, unlike every other button.
- **lists with ≤10 items have no "view all" card.** clicking the list name does open the modal (so reordering works), but nothing tells you the name is clickable. either always show the card or make the name look like a link.
- **adding titles that aren't in the library to a list:** the search preview's "add to list" works, but it quietly adds the title to the library first. decide if that's what you want, or allow true external-only list items.
- **list components don't follow the design scheme.** they use classes and variables that don't exist (`btn-outline`, `t-display-md`, `card-hover`, `--colors-background`, so they silently fall back to defaults) and hardcoded colors (`rgba(0,0,0,0.8)` scrims, `rgba(255,0,0,0.8)` remove buttons) instead of `var(--colors-overlay-scrim)` / `var(--colors-semantic-error)`.

### search
- **slow + everything appears at once.** one request does tmdb + local search and waits for both. show library matches instantly (they're local), then tmdb results when they land.
- **esc doesn't close the results dropdown.** clicking outside does. esc only closes the preview modal.
- **"view on tmdb" disappears when there's no overview.** the link is inline at the end of the overview text, so titles without one get no link. move it to its own line under the overview.

### dashboard
- recently watched posters now fill the right column under the hero (`RecentlyWatched`). the currently watching / upcoming lists would need a spot too if they come back.
- **the currently watching / upcoming section isn't on the page anymore** (removed in the wip commit). `DashboardShowsList` and `/api/shows/dashboard` still exist and are ready to plug back in.
- the split itself is fixed in the backend: "currently watching" = continuing shows with aired episodes left; "upcoming" = caught up but with future / announced episodes (specials and stopped shows ignored). it just needs to be on the page again.
- "currently watching" sorting by most recently watched episode is already done in the backend.

## suggestions
- **show progress for "sync library".** it runs in the background for minutes with zero feedback; a progress counter (x / y synced) in settings would help.
- **sync automatically after an import.** right now you have to remember to hit "sync library" or you get a page of untitled "loading..." cards.
- **clean up lint.** 52 eslint errors: mostly `any` types, 10 unused variables/imports, 10 `setState` inside effects. none break anything today, but the effect ones cause extra renders.
- **genre label shows "UNKNOWN"** on cards with no genres yet (before sync). show nothing instead.
- **dashboard hero line says "0 minutes"** until a sync fills in runtimes, which reads like a bug. hide it (or say "sync to see watch time") when runtimes are missing.

## later
- emotions/reactions: `show_reactions` and `movie_reactions` exist in the schema but nothing reads or writes them. build the feature or drop the tables (needs a migration).
- pgvector-based personalized recommendations.

## things to check myself
- [ ] connect to an online database
- [ ] find a logo for this application (the installable-app icon is a placeholder "TV" square, `frontend/public/icon-*.png`)
- [ ] host on vercel? not needed for personal use now that it runs from a double-click. note: there's no auth, so hosting it publicly means adding a login first.
- [ ] read about which kinda model would suit the recommendation engine for this one. how would it search? where should it search? just your own library or all of tmdb?
- [ ] i have ipad, maybe i can draw custom pointers/icons/logo and stuff for this application.

## check before committing
- code is modular and structured properly for scalability
- `.env.example` is updated
- `.gitignore` is updated
- readme is updated
- never delete or edit an alembic migration that's already been applied anywhere. add a new one instead (an old one can only go once no database is still on it).
- small commits named properly: `feat:`, `fix:`, `chore:`, `docs:`

(coding rules for agents live in `AGENTS.md` at the repo root. run `scripts/check.sh` before committing.)
