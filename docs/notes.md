- media modal isnt responsive for mobile
- modal boxes are a bit to rounded, compared to poster roundedness.
- change of filter or something loads the data, it doesnt automatically show once loaded.
- there is something wrong with the rating. i mark it as 5 but it shows 2.5. for shows.
- the watched shouldnt count the specials. they should just be a part of watchtime.
- unwatching should remove all watchcounts.
- the plus is not visible for add to library
- show in metadata is that title is part of any list like #list_name
- add an option to allow adding new titles to lists
- make new lists, delete lists, update etc basically crud.
- reorder lists
- reorder items in lists
- searching takes a lot of time
- the search options that do pop up should close until esc or somewhere out of it is tapped.
- in movies/ and shows when hovering it works fine, but in lists on hovering, the rounded corners get overlapped.
- there is like this small buffer when you click on a title where it first tries to open the actual modal card, but then just opens the add to library card.
- add that view on tmdb in add to library medai modal also after overview.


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