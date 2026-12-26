"""
Handles the complex synchronization of local TV/Movie records with the TMDB API.
Responsible for backfilling metadata (posters, genres, runtimes) and pulling down
deep hierarchies like seasons and episodes.
Uses httpx + asyncio for non-blocking execution. Does not own clients or db
sessions — callers pass them in (see background_sync in library_service.py).
"""
from app.db import models
from datetime import datetime
import asyncio
import httpx
from .tmdb_client import fetch_genres_async, find_tmdb_id_async, search_by_title_async, TMDB_API_KEY
from .shows_service import _get_show_stats, refresh_show_statuses
from .tmdb_mapper import map_show_metadata, map_movie_metadata, get_or_create_season, map_episode_data

async def sync_single_show(show, client: httpx.AsyncClient, db, tv_genres=None):
    """
    Synchronizes a single TV Show asynchronously: finds its TMDB id if it has
    none, then pulls metadata, seasons and episodes. Commits as it goes.
    Returns True when the show and every season came back from TMDB, False
    otherwise (no TMDB match, a non-200 answer, a network error, or any season
    that failed), so callers can count failures instead of guessing.
    """
    if tv_genres is None:
        tv_genres = await fetch_genres_async(client, "tv")
    
    title_safe = show.title.encode('ascii', 'replace').decode('ascii') if show.title else "Unknown"
    
    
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

    if not show.tmdb_id:
        print(f"No TMDB match for show {title_safe}")
        return False

    url = f"https://api.themoviedb.org/3/tv/{show.tmdb_id}"
    try:
        r = await client.get(url, params={"api_key": TMDB_API_KEY, "append_to_response": "external_ids"})
        if r.status_code != 200:
            print(f"TMDB answered {r.status_code} for show {title_safe}")
            return False
        data = r.json()

        map_show_metadata(show, data, tv_genres, db)
        db.commit()

        if show.is_removed:
            return True

        seasons_ok = True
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
                else:
                    seasons_ok = False
                    print(f"TMDB answered {s_res.status_code} for season {s_num} of {title_safe}")
            except Exception as ep_e:
                db.rollback()
                seasons_ok = False
                print(f"Error fetching season {s_num} for {title_safe}: {ep_e}")
            await asyncio.sleep(0.05)

        # New episodes may have changed what "caught up" means; same rule
        # as everywhere else (specials and unaired episodes don't count)
        refresh_show_statuses(db, [show], _get_show_stats(db, [show.id]))
        return seasons_ok
    except Exception as e:
        db.rollback()
        print(f"Error fetching full details for {title_safe}: {e}")
        return False


async def sync_single_movie(movie, client: httpx.AsyncClient, db, movie_genres=None):
    """
    Synchronizes a single Movie asynchronously: finds its TMDB id if it has
    none, then pulls metadata. Commits inside. Returns True when TMDB answered
    with the movie's details, False otherwise (see sync_single_show).
    """
    if movie_genres is None:
        movie_genres = await fetch_genres_async(client, "movie")
        
    title_safe = movie.title.encode('ascii', 'replace').decode('ascii') if movie.title else "Unknown"
    
    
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

    if not movie.tmdb_id:
        print(f"No TMDB match for movie {title_safe}")
        return False

    url = f"https://api.themoviedb.org/3/movie/{movie.tmdb_id}"
    try:
        r = await client.get(url, params={"api_key": TMDB_API_KEY})
        if r.status_code != 200:
            print(f"TMDB answered {r.status_code} for movie {title_safe}")
            return False
        data = r.json()
        map_movie_metadata(movie, data, movie_genres, db)
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        print(f"Error fetching full details for Movie {title_safe}: {e}")
        return False
