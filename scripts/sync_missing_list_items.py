"""
Backfills list items that were not found in the local library by querying TMDB directly.
"""
import sys
import uuid
from app.db.database import SessionLocal
from app.db.models import ListItem, Movie, Show
from app.services.tmdb_client import get_session, fetch_genres, find_tmdb_id, TMDB_API_KEY
from app.services.tmdb_sync import sync_single_movie, sync_single_show
from scripts.csv_parser import parse_lists_export
import requests

def search_movie_by_name(session, name):
    url = "https://api.themoviedb.org/3/search/movie"
    params = {"api_key": TMDB_API_KEY, "query": name, "page": 1}
    try:
        r = session.get(url, params=params)
        r.raise_for_status()
        results = r.json().get("results", [])
        if results:
            return results[0]
    except Exception as e:
        print(f"Error searching for movie {name}: {e}")
    return None

def main():
    db = SessionLocal()
    session = get_session()
    lists_data = parse_lists_export()
    
    # Pre-fetch genres
    tv_genres = fetch_genres(session, "tv")
    movie_genres = fetch_genres(session, "movie")
    
    # Build maps from lists data to get tvdb_id for shows and uuid for movies
    show_export_map = {} # (list_id, external_title) -> tvdb_id
    movie_export_map = {} # (list_id, external_title) -> uuid
    
    # We need to map by list name + item name because we only have external_title in ListItem
    for ld in lists_data:
        lname = ld.get("name")
        for item in ld.get("items", []):
            if item.get("type") == "series":
                show_export_map[(lname, item.get("name"))] = item.get("tvdb_id")
            elif item.get("type") == "movie":
                movie_export_map[(lname, item.get("name"))] = item.get("uuid")
                
    # Get all unlinked list items
    unlinked_items = db.query(ListItem).filter(
        ListItem.show_id == None,
        ListItem.movie_id == None
    ).all()
    
    print(f"Found {len(unlinked_items)} unlinked list items. Backfilling...")
    
    for item in unlinked_items:
        list_name = item.list_parent.name
        ext_title = item.external_title
        
        print(f"Processing missing {item.item_type}: {ext_title}")
        
        if item.item_type == 'show':
            tvdb_id = show_export_map.get((list_name, ext_title))
            if not tvdb_id:
                print(f"Could not find tvdb_id for {ext_title} in export.")
                continue
                
            # Check if a show with this tvdb_id exists
            show = db.query(Show).filter_by(tvdb_id=tvdb_id).first()
            
            if not show:
                # We need to find the tmdb_id before creating to avoid IntegrityError
                tmdb_id = None
                res = find_tmdb_id(session, tvdb_id, "tvdb_id")
                if res and res.get("tv_results"): 
                    tmdb_id = res["tv_results"][0].get("id")
                
                if tmdb_id:
                    show = db.query(Show).filter_by(tmdb_id=tmdb_id).first()
                
                if not show:
                    # Really doesn't exist, create it
                    show = Show(
                        uuid=uuid.uuid4(),
                        tvdb_id=tvdb_id,
                        tmdb_id=tmdb_id,
                        title=ext_title,
                        status="not_started_yet",
                        is_removed=False
                    )
                    db.add(show)
                    db.commit()
                    # Sync it
                    sync_single_show(show, session, db, tv_genres)
            
            item.show_id = show.id
            db.commit()
            print(f"Linked show: {ext_title} (ID: {show.id})")
            
        elif item.item_type == 'movie':
            muuid = movie_export_map.get((list_name, ext_title))
            if not muuid:
                muuid = str(item.tv_time_uuid)
                
            # Search TMDB for the movie
            tmdb_res = search_movie_by_name(session, ext_title)
            if not tmdb_res:
                print(f"Could not find movie on TMDB: {ext_title}")
                continue
                
            tmdb_id = tmdb_res.get("id")
            
            # Check if we already have it by tmdb_id
            movie = db.query(Movie).filter_by(tmdb_id=tmdb_id).first()
            if not movie:
                # Check by uuid just in case
                movie = db.query(Movie).filter_by(uuid=muuid).first()
                if not movie:
                    movie = Movie(
                        uuid=muuid,
                        title=ext_title,
                        tmdb_id=tmdb_id,
                        is_removed=False,
                        is_watched=False,
                        watched_count=0
                    )
                    db.add(movie)
                    db.commit()
                    sync_single_movie(movie, session, db, movie_genres)
                    
            item.movie_id = movie.id
            db.commit()
            print(f"Linked movie: {ext_title} (ID: {movie.id})")

    db.close()
    print("Backfill complete.")

if __name__ == "__main__":
    main()
