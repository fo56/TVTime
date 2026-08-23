bugs/fixes : 
- [ ] replace hardcoded values with environment variables
- [ ] add a service when importing to check all shows and properly place them - for example some shows might have all episodes as watched but still be marked as watching. 
- [ ] the rewatched doesn't have to be a separate button to mark - it is calculated if it has been watched more than once. for shows, even if one episode is rewatched, that show should be in rewatched. (and rewatched not rewatch)
- [ ] on searching, for now it only lets you add a title to your library (the add option isnt visible clearly in dark mode.) so if a title is already added, we have to find it in library. what i want is the search should also return title already in library, and open the same pop up when clicked from search when already added in library. and if not in library, show a popup with basic data and a button to add it to library.
- [ ] when something new is added to library, it should reload by showing the newly added item, instead of having to refresh the whole page.
- [ ] add an option to remove a title. the removing of title doesn't necessarily have to remove it's watched history, as when a user adds it back, it should still be counted. only remove it completely if it has never been watched.
- [ ] show length of movie/ show in popup
- [ ] for the view on imdb, the arrow should point forward, not back.
- [ ] when marking a title as not watched, after it had already been marked as watched, ask for confirmation. (just a small one)
- [ ] before deleting also ask for confirmation
 
small tweaks : 
- [ ] there are gonna be a few icons - one is gonna be green with a tick (for watched/up to date), one is red with a minus sign( for stopped) and one is blue(for watching) these are shown at the top right of the poster. and for favorites, a heart is shown at the top left of the poster. make appropriate components for reusability, then implement. no emojis, icons only.
- [ ] 

big tweaks : 
- [ ] show dates of when watched on movies and shows (not on episodes as separate, for shows show the date of first and last watched episode)
- [ ] for each title give an edit option - that lets you remove, add updates dates you watched them on. the edit option let's you change all details about the said title. 
    for movie, you can change your review, add update delete dates of when watched. the edit option for movie has - rating, review, dates editing. 
    for shows, it lets you change status to stopped. the edit option has rating, review, and status.
- [ ] a rating system for each movie, show as a whole and separate episode. it shows 5 grey/yellow stars to rate it. with a review section that lets user add a review about it.
- [ ] 

completely new features : 
- [ ] add a lists feature, the data is already present in export/ to take from. add a page for lists and show it alongside movies, shows in topbar. one list takes the complete horizontal space, with a vertical smooth scroll to show at most 10 titles, and then a arrow key, that then opens a pop up showing all items for that list. all this lists are lined up vertically. 
- [ ] add embedding model using pgvector to personalize recommendation

things to check myself : 
- [ ] add a doc about how to write a readme
- [ ] connect to an online database
- [ ] find a logo for this application
- [ ] host on vercel? but it is individual, so is that necessary?
- [ ] read about which kinda model would suit the recommendation engine for this one. how would it search? where should it search? just your own library or all of tmdb?
- [ ] how to git version and releases.
- [ ] should i use electron.js for like desktop app vibe?
- [ ] i have ipad, maybe i can draw custom pointers/icons/logo and stuff for this application.
- [ ] pagination or virtualized scrolling for loading data on start

some agent instructions : 
- everything in the code must have appropraite detailed comments.
- when designing anything in frontend, refer to docs/design.md
- keep the code modular and readable, single responsibility.
- code should be reusable, i.e, use variables instead of hardcoding.

check before comitting : 
- code is modular and structured properly for scalibilty
- env and env example are updated
- gitignore is updated
- readme is updated
- remove older alembic version if unnecessary

instructions for me : 
- make small commits named properly, like feat:, fix:, chore:, docs:
- 
Versioning — semantic versioning (semver)

MAJOR.MINOR.PATCH (e.g. 0.1.0 → 0.2.0 → 1.0.0):

Start at 0.1.0 while it's pre-functional/MVP.
PATCH (0.1.1) — bug fixes, no new features.
MINOR (0.2.0) — new feature, backward compatible (e.g. added lists support).
MAJOR (1.0.0) — first time it's "done" enough to call stable, or a breaking schema change that requires reimport.
Tag it: git tag v0.2.0 && git push origin v0.2.0.