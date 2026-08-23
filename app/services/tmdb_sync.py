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

def get_or_create_genre(db, genre_name):
    """
    Helper function to safely resolve or create a Genre entity.
    Commits inside the function to ensure the genre ID is immediately available.
    """
    genre = db.query(models.Genre).filter_by(name=genre_name).first()
    if not genre:
        genre = models.Genre(name=genre_name)
        db.add(genre)
        db.commit()
    return genre

def sync_single_show(show, session, db, tv_genres=None):
    """
    Synchronizes a single TV Show, downloading its core metadata, genres, and all nested seasons/episodes.
    Also handles converting legacy TVDB/IMDB ids to TMDB ids if necessary.
    
    Side effects:
    - Heavily commits inside this function to incrementally save progress.
    - Makes multiple outbound HTTP calls.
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
                show.poster_path = data.get("poster_path", show.poster_path)
                show.overview = data.get("overview", show.overview)
                show.title = data.get("name", show.title)
                
                # Fetch IMDB ID for the frontend "View on IMDb" link
                ext_ids = data.get("external_ids", {})
                if ext_ids.get("imdb_id"):
                    show.imdb_id = ext_ids.get("imdb_id")
                
                g_ids = [g["id"] for g in data.get("genres", [])]
                names = [tv_genres.get(gid) for gid in g_ids if tv_genres.get(gid)]
                
                show.genres = []
                for name in names:
                    show.genres.append(get_or_create_genre(db, name))
                
                first_air_date = data.get("first_air_date")
                if first_air_date:
                    try: show.year = int(first_air_date.split("-")[0])
                    except: pass
                
                show.language = data.get("original_language")
                countries = data.get("origin_country", [])
                show.country = ", ".join(countries) if countries else None
                db.commit()

                seasons = data.get("seasons", [])
                existing_seasons = db.query(models.Season).filter_by(show_id=show.id).all()
                season_map = {s.season_number: s for s in existing_seasons}
                
                for s in seasons:
                    s_num = s.get("season_number")
                    
                    if s_num not in season_map:
                        new_season = models.Season(
                            show_id=show.id,
                            season_number=s_num,
                            name=s.get("name"),
                            overview=s.get("overview"),
                            poster_path=s.get("poster_path"),
                            is_specials=(s_num == 0)
                        )
                        db.add(new_season)
                        db.commit()
                        season_map[s_num] = new_season
                        
                    season = season_map[s_num]
                    
                    existing_eps = db.query(models.Episode).filter_by(season_id=season.id).all()
                    ep_map = {ep.episode_number: ep for ep in existing_eps}
                    
                    # Always fetch season data to ensure episode names and runtimes are updated.
                    s_url = f"https://api.themoviedb.org/3/tv/{show.tmdb_id}/season/{s_num}"
                    s_res = session.get(s_url, params={"api_key": TMDB_API_KEY})
                    if s_res.status_code == 200:
                        s_data = s_res.json()
                        for tmdb_ep in s_data.get("episodes", []):
                            ep_num = tmdb_ep.get("episode_number")
                            air_date_str = tmdb_ep.get("air_date")
                            air_date_val = None
                            if air_date_str:
                                try: air_date_val = datetime.strptime(air_date_str, "%Y-%m-%d").date()
                                except: pass
                                
                            if ep_num in ep_map:
                                ep = ep_map[ep_num]
                                ep.name = tmdb_ep.get("name", ep.name)
                                if air_date_val: ep.air_date = air_date_val
                                ep.runtime = tmdb_ep.get("runtime")
                            else:
                                new_ep = models.Episode(
                                    season_id=season.id,
                                    episode_number=ep_num,
                                    name=tmdb_ep.get("name"),
                                    air_date=air_date_val,
                                    runtime=tmdb_ep.get("runtime"),
                                    is_watched=False
                                )
                                db.add(new_ep)
                                ep_map[ep_num] = new_ep
                        db.commit()
                    time.sleep(0.05)
                print(f"Fully Synced Show: {title_safe}")
        except Exception as e:
            db.rollback()
            print(f"Error fetching full details for {title_safe}: {e}")

def sync_single_movie(movie, session, db, movie_genres=None):
    """
    Synchronizes a single Movie, downloading its core metadata, genres, and runtime.
    Handles ID conversion if the TMDB ID is missing.
    
    Side effects:
    - Commits inside this function.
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
                movie.poster_path = data.get("poster_path", movie.poster_path)
                movie.overview = data.get("overview", movie.overview)
                movie.title = data.get("title", movie.title)
                
                if data.get("imdb_id"):
                    movie.imdb_id = data.get("imdb_id")
                
                g_ids = [g["id"] for g in data.get("genres", [])]
                names = [movie_genres.get(gid) for gid in g_ids if movie_genres.get(gid)]
                
                movie.genres = []
                for name in names:
                    movie.genres.append(get_or_create_genre(db, name))
                
                release_date = data.get("release_date")
                if release_date:
                    try: movie.year = int(release_date.split("-")[0])
                    except: pass
                    
                movie.language = data.get("original_language")
                countries = data.get("origin_country", [])
                movie.country = ", ".join(countries) if countries else None
                movie.runtime = data.get("runtime")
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
