"""
Handles the complex synchronization of local TV/Movie records with the TMDB API.
Responsible for backfilling metadata (posters, genres, runtimes) and pulling down
deep hierarchies like seasons and episodes.
"""
from app.db.database import SessionLocal
from app.db import models
from datetime import datetime
import time
from .tmdb_client import get_session, fetch_genres, find_tmdb_id, TMDB_API_KEY
from .tmdb_mapper import map_show_metadata, map_movie_metadata, get_or_create_season, map_episode_data

def sync_single_show(show, session, db, tv_genres=None):
    """
    Synchronizes a single TV Show, downloading its core metadata, genres, and all nested seasons/episodes.
    Also handles converting legacy TVDB/IMDB ids to TMDB ids if necessary.
    """
    if tv_genres is None:
        tv_genres = fetch_genres(session, "tv")
    
    title_safe = show.title.encode('ascii', 'replace').decode('ascii') if show.title else "Unknown"
    
    if not show.tmdb_id:
        result = None
        if show.tvdb_id:
            res = find_tmdb_id(session, show.tvdb_id, "tvdb_id")
            if res and res.get("tv_results"): result = res["tv_results"][0]
        if not result and show.imdb_id:
            res = find_tmdb_id(session, show.imdb_id, "imdb_id")
            if res and res.get("tv_results"): result = res["tv_results"][0]
        if result:
            show.tmdb_id = result.get("id")
            db.commit()
        time.sleep(0.05)

    if show.tmdb_id:
        url = f"https://api.themoviedb.org/3/tv/{show.tmdb_id}"
        try:
            r = session.get(url, params={"api_key": TMDB_API_KEY, "append_to_response": "external_ids"})
            if r.status_code == 200:
                data = r.json()
                
                map_show_metadata(show, data, tv_genres, db)
                db.commit()

                seasons = data.get("seasons", [])
                existing_seasons = db.query(models.Season).filter_by(show_id=show.id).all()
                season_map = {s.season_number: s for s in existing_seasons}
                
                for s in seasons:
                    s_num = s.get("season_number")
                    season = get_or_create_season(db, show.id, s_num, s, season_map)
                    
                    existing_eps = db.query(models.Episode).filter_by(season_id=season.id).all()
                    ep_map = {ep.episode_number: ep for ep in existing_eps}
                    
                    s_url = f"https://api.themoviedb.org/3/tv/{show.tmdb_id}/season/{s_num}"
                    s_res = session.get(s_url, params={"api_key": TMDB_API_KEY})
                    if s_res.status_code == 200:
                        s_data = s_res.json()
                        for tmdb_ep in s_data.get("episodes", []):
                            ep_num = tmdb_ep.get("episode_number")
                            map_episode_data(db, season.id, ep_num, tmdb_ep, ep_map)
                        db.commit()
                    time.sleep(0.05)
                
                # Check if all episodes are watched to update status
                if show.status == "continuing":
                    unwatched = db.query(models.Episode).join(models.Season).filter(
                        models.Season.show_id == show.id,
                        models.Episode.is_watched == False,
                        models.Episode.is_special == False
                    ).first()
                    
                    if not unwatched:
                        show.status = "up_to_date"
                        db.commit()
                        
                print(f"Fully Synced Show: {title_safe}")
        except Exception as e:
            db.rollback()
            print(f"Error fetching full details for {title_safe}: {e}")

def sync_single_movie(movie, session, db, movie_genres=None):
    """
    Synchronizes a single Movie, downloading its core metadata, genres, and runtime.
    Handles ID conversion if the TMDB ID is missing.
    """
    if movie_genres is None:
        movie_genres = fetch_genres(session, "movie")
        
    title_safe = movie.title.encode('ascii', 'replace').decode('ascii') if movie.title else "Unknown"
    
    if not movie.tmdb_id:
        result = None
        if movie.imdb_id:
            res = find_tmdb_id(session, movie.imdb_id, "imdb_id")
            if res and res.get("movie_results"): result = res["movie_results"][0]
        if not result and movie.tvdb_id:
            res = find_tmdb_id(session, movie.tvdb_id, "tvdb_id")
            if res and res.get("movie_results"): result = res["movie_results"][0]
        if result:
            movie.tmdb_id = result.get("id")
            db.commit()
        time.sleep(0.05)

    if movie.tmdb_id:
        url = f"https://api.themoviedb.org/3/movie/{movie.tmdb_id}"
        try:
            r = session.get(url, params={"api_key": TMDB_API_KEY})
            if r.status_code == 200:
                data = r.json()
                map_movie_metadata(movie, data, movie_genres, db)
                db.commit()
                print(f"Synced Movie: {title_safe}")
        except Exception as e:
            print(f"Error fetching full details for Movie {title_safe}: {e}")

def sync_tmdb():
    """
    Batch script runner to synchronize all shows and movies currently in the database.
    Can be invoked manually from the command line.
    """
    if not TMDB_API_KEY:
        print("Error: TMDB_API_KEY not found in .env")
        return

    session = get_session()
    db = SessionLocal()

    print("Fetching genre maps...")
    tv_genres = fetch_genres(session, "tv")
    movie_genres = fetch_genres(session, "movie")

    shows = db.query(models.Show).all()
    print(f"Found {len(shows)} shows to sync...")
    for show in shows:
        sync_single_show(show, session, db, tv_genres)

    movies = db.query(models.Movie).all()
    print(f"Found {len(movies)} movies to sync...")
    for movie in movies:
        sync_single_movie(movie, session, db, movie_genres)
        time.sleep(0.05)

    db.close()
    print("TMDB Sync Complete.")

if __name__ == "__main__":
    sync_tmdb()
