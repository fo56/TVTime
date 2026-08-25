"""
Handles the complex synchronization of local TV/Movie records with the TMDB API.
Responsible for backfilling metadata (posters, genres, runtimes) and pulling down
deep hierarchies like seasons and episodes.
Now uses httpx and asyncio for non-blocking execution.
"""
from app.db.database import SessionLocal
from app.db import models
from datetime import datetime
import asyncio
import httpx
from tqdm.asyncio import tqdm
from .tmdb_client import get_async_client, fetch_genres_async, find_tmdb_id_async, search_by_title_async, TMDB_API_KEY
from .tmdb_mapper import map_show_metadata, map_movie_metadata, get_or_create_season, map_episode_data

async def sync_single_show(show, client: httpx.AsyncClient, db, tv_genres=None, pbar=None):
    """
    Synchronizes a single TV Show asynchronously.
    """
    if tv_genres is None:
        tv_genres = await fetch_genres_async(client, "tv")
    
    title_safe = show.title.encode('ascii', 'replace').decode('ascii') if show.title else "Unknown"
    
    if pbar:
        pbar.set_description(f"Syncing: {title_safe[:20]}...")
    
    if not show.tmdb_id:
        result = None
        if show.tvdb_id:
            res = await find_tmdb_id_async(client, show.tvdb_id, "tvdb_id")
            if res and res.get("tv_results"): result = res["tv_results"][0]
        if not result and show.imdb_id:
            res = await find_tmdb_id_async(client, show.imdb_id, "imdb_id")
            if res and res.get("tv_results"): result = res["tv_results"][0]
        if not result and show.title:
            result = await search_by_title_async(client, show.title, "tv", year=show.year)
            
        if result:
            show.tmdb_id = result.get("id")
            db.commit()
        await asyncio.sleep(0.05) # Rate limiting

    if show.tmdb_id:
        url = f"https://api.themoviedb.org/3/tv/{show.tmdb_id}"
        try:
            r = await client.get(url, params={"api_key": TMDB_API_KEY, "append_to_response": "external_ids"})
            if r.status_code == 200:
                data = r.json()
                
                map_show_metadata(show, data, tv_genres, db)
                db.commit()

                if show.is_removed:
                    return

                seasons = data.get("seasons", [])
                existing_seasons = db.query(models.Season).filter_by(show_id=show.id).all()
                season_map = {s.season_number: s for s in existing_seasons}
                
                for s in seasons:
                    s_num = s.get("season_number")
                    season = get_or_create_season(db, show.id, s_num, s, season_map)
                    
                    existing_eps = db.query(models.Episode).filter_by(season_id=season.id).all()
                    ep_map = {ep.episode_number: ep for ep in existing_eps}
                    
                    s_url = f"https://api.themoviedb.org/3/tv/{show.tmdb_id}/season/{s_num}"
                    try:
                        s_res = await client.get(s_url, params={"api_key": TMDB_API_KEY})
                        if s_res.status_code == 200:
                            s_data = s_res.json()
                            for tmdb_ep in s_data.get("episodes", []):
                                ep_num = tmdb_ep.get("episode_number")
                                map_episode_data(db, season.id, ep_num, tmdb_ep, ep_map)
                            db.commit()
                    except Exception as ep_e:
                        print(f"Error fetching season {s_num} for {title_safe}: {ep_e}")
                    await asyncio.sleep(0.05)
                
                if show.status == "continuing":
                    unwatched = db.query(models.Episode).join(models.Season).filter(
                        models.Season.show_id == show.id,
                        models.Episode.is_watched == False,
                        models.Episode.is_special == False
                    ).first()
                    
                    if not unwatched:
                        show.status = "up_to_date"
                        db.commit()
        except Exception as e:
            db.rollback()
            print(f"Error fetching full details for {title_safe}: {e}")
            
    if pbar:
        pbar.update(1)

async def sync_single_movie(movie, client: httpx.AsyncClient, db, movie_genres=None, pbar=None):
    """
    Synchronizes a single Movie asynchronously.
    """
    if movie_genres is None:
        movie_genres = await fetch_genres_async(client, "movie")
        
    title_safe = movie.title.encode('ascii', 'replace').decode('ascii') if movie.title else "Unknown"
    
    if pbar:
        pbar.set_description(f"Syncing: {title_safe[:20]}...")
    
    if not movie.tmdb_id:
        result = None
        if movie.imdb_id:
            res = await find_tmdb_id_async(client, movie.imdb_id, "imdb_id")
            if res and res.get("movie_results"): result = res["movie_results"][0]
        if not result and movie.tvdb_id:
            res = await find_tmdb_id_async(client, movie.tvdb_id, "tvdb_id")
            if res and res.get("movie_results"): result = res["movie_results"][0]
        if not result and movie.title:
            result = await search_by_title_async(client, movie.title, "movie", year=movie.year)
            
        if result:
            movie.tmdb_id = result.get("id")
            db.commit()
        await asyncio.sleep(0.05)

    if movie.tmdb_id:
        url = f"https://api.themoviedb.org/3/movie/{movie.tmdb_id}"
        try:
            r = await client.get(url, params={"api_key": TMDB_API_KEY})
            if r.status_code == 200:
                data = r.json()
                map_movie_metadata(movie, data, movie_genres, db)
                db.commit()
        except Exception as e:
            print(f"Error fetching full details for Movie {title_safe}: {e}")
            
    if pbar:
        pbar.update(1)

async def run_sync_tmdb_async():
    """
    Batch script runner to synchronize all shows and movies.
    Uses tqdm to display a beautiful progress bar.
    """
    if not TMDB_API_KEY:
        print("Error: TMDB_API_KEY not found in .env")
        return

    client = get_async_client()
    db = SessionLocal()

    try:
        print("Fetching genre maps...")
        tv_genres = await fetch_genres_async(client, "tv")
        movie_genres = await fetch_genres_async(client, "movie")

        shows = db.query(models.Show).all()
        if shows:
            print(f"\\nFound {len(shows)} shows to sync:")
            with tqdm(total=len(shows), desc="Syncing Shows", unit="show") as pbar:
                for show in shows:
                    await sync_single_show(show, client, db, tv_genres, pbar=pbar)

        movies = db.query(models.Movie).all()
        if movies:
            print(f"\\nFound {len(movies)} movies to sync:")
            with tqdm(total=len(movies), desc="Syncing Movies", unit="movie") as pbar:
                for movie in movies:
                    await sync_single_movie(movie, client, db, movie_genres, pbar=pbar)

    finally:
        db.close()
        await client.aclose()
        
    print("\\nTMDB Sync Complete.")

def sync_tmdb():
    """Synchronous wrapper for the async runner."""
    asyncio.run(run_sync_tmdb_async())

if __name__ == "__main__":
    sync_tmdb()
