## open

nothing open right now. everything from the old list and the ux audit was built on `claude/project-thread-7grd0o` (shared dialogs, library-first search, next up, list rename / match / undo, sync progress, lint at zero). add new stuff here as you notice it.

## decided
- **adding a title that isn't in the library to a list** adds it to the library too. the toast says so ("added to your library and to x").
- **dashboard:** no tabs any more. flip cards for stats on the left, a reel of recently watched posters on the right.
- **reactions** tables were dropped (nothing used them). recommendations are off the table.

## things to check myself
- [ ] find a logo for this application (the installable-app icon is a placeholder "TV" square, `frontend/public/icon-*.png`)

## check before committing
- code is modular and structured properly for scalability
- `.env.example` is updated
- `.gitignore` is updated
- readme, `docs/user-guide.md` and `CODEBASE_KNOWLEDGE.md` are updated if the change shows up there
- never delete or edit an alembic migration that's already been applied anywhere. add a new one instead (an old one can only go once no database is still on it).
- small commits named properly: `feat:`, `fix:`, `chore:`, `docs:`
- lint stays at zero errors and zero warnings (`scripts/check.sh` and ci fail otherwise)

(coding rules for agents live in `AGENTS.md` at the repo root. run `scripts/check.sh` before committing.)
