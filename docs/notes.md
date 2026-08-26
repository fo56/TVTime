for lists : 
- it tries to fetch all data at once, slowing it down. how about we fetch like 2 lists at a time? will that be slower?
- the delete dialog box isnt same for lists.
- even for items not in library, we can add to lists, so add that option. 
- for lists having less than 10 items, there is no view all option, not letting the user reorder the lists.
- there are double list name appearing, because of some outer block that has been made. remove that outer block. remove the edit option as on viewing all, it is already there. and move the delete option adjacent to list name. 
- also show in bracket after list name the number of titles in it.
- when opening the list modal, lock the upper portion on scroll.
- for the reordering in list modal, can it be in the 2d grid format reordering. right now it is a list form reordering, but for too many items, that is a lot of scrolling.
- all the list components that have been added, make sure they follow design scheme.

- searching takes a lot of time - fetchimg from tmdb, it feels like all search results are shown together
- the search options that do pop up should close until esc or somewhere out of it is tapped.
- add the view on tmdb option in the add to library medai modal also right after overview section.
- on dashboard, where it is like currently watching (upcoming feature), i want to divide that section in two - showing currently watching shows in one and upcoming in the other. if the seasons dont have an air date or air date is in future, it is an upcoming season of the show. for currently watching, put the most recently marked episode as completed on top.
- give a cross in search bar to remove the text if something is typed.

later :
- add feature for the emotions table or just remove them from database.
- add embedding model using pgvector to personalize recommendation

things to check myself : 
- [ ] connect to an online database
- [ ] find a logo for this application
- [ ] host on vercel? but it is individual, so is that necessary?
- [ ] read about which kinda model would suit the recommendation engine for this one. how would it search? where should it search? just your own library or all of tmdb?
- [ ] i have ipad, maybe i can draw custom pointers/icons/logo and stuff for this application.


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