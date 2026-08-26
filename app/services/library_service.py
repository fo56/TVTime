import uuid
from typing import Dict, Any
from sqlalchemy.orm import Session
from fastapi import BackgroundTasks, HTTPException
from app.db import models
from app.db.database import SessionLocal
from app.schemas import SearchAddRequest
from app.services.tmdb_client import get_session, get_async_client, TMDB_API_KEY
from app.services.tmdb_sync import sync_single_show, sync_single_movie
import asyncio

async def background_sync(media_type: str, item_id: int):
    """
    Syncs a newly added item in the background to avoid blocking the UI.
    If it fails, the item remains in a 'Loading...' state, which can be retried later.
    """
    db = SessionLocal()
    client = get_async_client()
    try:
        print(f"Background Sync: Starting {media_type} id={item_id}...")
        if media_type == "movie":
            item = db.query(models.Movie).filter(models.Movie.id == item_id).first()
            if item:
                await sync_single_movie(item, client, db)
                print(f"Background Sync: Successfully synced movie '{item.title}'")
        elif media_type == "tv":
            item = db.query(models.Show).filter(models.Show.id == item_id).first()
            if item:
                await sync_single_show(item, client, db)
                print(f"Background Sync: Successfully synced show '{item.title}'")
    except Exception as e:
        print(f"Background sync failed for {media_type} {item_id}: {e}")
    finally:
        db.close()
        await client.aclose()

import threading

_sync_lock = threading.Lock()

async def background_sync_all():
    """
    Syncs all active movies and shows in the background asynchronously.
    Prevents concurrent executions to avoid duplicating work.
    """
    if not _sync_lock.acquire(blocking=False):
        print("A background sync is already in progress. Skipping duplicate request.")
        return
        
    try:
        db = SessionLocal()
        client = get_async_client()
        
        movies = db.query(models.Movie).all()
        print(f"Background Sync All: Found {len(movies)} movies to sync.")
        for idx, movie in enumerate(movies):
            try:
                await sync_single_movie(movie, client, db)
                if (idx + 1) % 10 == 0:
                    print(f"Background Sync All: Synced {idx + 1}/{len(movies)} movies...")
            except Exception as e:
                print(f"Failed to sync movie {movie.id}: {e}")
                
        shows = db.query(models.Show).all()
        print(f"Background Sync All: Found {len(shows)} shows to sync.")
        for idx, show in enumerate(shows):
            try:
                await sync_single_show(show, client, db)
                if (idx + 1) % 5 == 0:
                    print(f"Background Sync All: Synced {idx + 1}/{len(shows)} shows...")
            except Exception as e:
                print(f"Failed to sync show {show.id}: {e}")
                
        print("Background Sync All: Complete.")
    except Exception as e:
        print(f"Background sync all failed: {e}")
    finally:
        db.close()
        await client.aclose()
        _sync_lock.release()

def search_tmdb_logic(q: str, db: Session) -> Dict[str, Any]:
    results = []
    
    # 1. Search TMDB if API key is present
    tmdb_failed = False
    if TMDB_API_KEY:
        session = get_session()
        url = "https://api.themoviedb.org/3/search/multi"
        params = {"api_key": TMDB_API_KEY, "query": q, "language": "en-US", "page": 1}
        
        try:
            response = session.get(url, params=params, timeout=5)
            if response.status_code == 200:
                data = response.json()
                raw_results = data.get("results", [])
                filtered = [r for r in raw_results if r.get("media_type") in ["movie", "tv"]]
                
                movie_tmdb_ids = [r.get("id") for r in filtered if r.get("media_type") == "movie"]
                show_tmdb_ids = [r.get("id") for r in filtered if r.get("media_type") == "tv"]
                
                existing_movies = {}
                if movie_tmdb_ids:
                    movies = db.query(models.Movie.tmdb_id, models.Movie.id).filter(
                        models.Movie.tmdb_id.in_(movie_tmdb_ids),
                        models.Movie.is_removed == False
                    ).all()
                    existing_movies = {m.tmdb_id: m.id for m in movies}
                    
                existing_shows = {}
                if show_tmdb_ids:
                    shows = db.query(models.Show.tmdb_id, models.Show.id).filter(
                        models.Show.tmdb_id.in_(show_tmdb_ids),
                        models.Show.is_removed == False
                    ).all()
                    existing_shows = {s.tmdb_id: s.id for s in shows}

                seen_tmdb = set()
                for r in filtered:
                    tmdb_id = r.get("id")
                    media_type = r.get("media_type")
                    
                    if tmdb_id in seen_tmdb:
                        continue
                    seen_tmdb.add(tmdb_id)
                        
                    in_library = False
                    local_id = None
                    
                    if media_type == "movie" and tmdb_id in existing_movies:
                        in_library = True
                        local_id = existing_movies[tmdb_id]
                    elif media_type == "tv" and tmdb_id in existing_shows:
                        in_library = True
                        local_id = existing_shows[tmdb_id]
                        
                    year = None
                    if r.get("release_date"):
                        try: year = int(r.get("release_date").split("-")[0])
                        except: pass
                    elif r.get("first_air_date"):
                        try: year = int(r.get("first_air_date").split("-")[0])
                        except: pass

                    results.append({
                        "tmdb_id": tmdb_id,
                        "local_id": local_id,
                        "title": r.get("title") or r.get("name"),
                        "media_type": media_type,
                        "poster_path": r.get("poster_path"),
                        "year": year,
                        "in_library": in_library,
                        "overview": r.get("overview")
                    })
            else:
                print(f"TMDB Search failed with status code {response.status_code}: {response.text}")
                tmdb_failed = True
        except Exception as e:
            print(f"TMDB Search connection error (timeout or blocked): {e}. Returning local results only.")
            tmdb_failed = True
    else:
        tmdb_failed = True
            
    # 2. Fallback to local search if TMDB failed
    if tmdb_failed:
        q_lower = f"%{q.lower()}%"
        local_movies = db.query(models.Movie).filter(models.Movie.title.ilike(q_lower), models.Movie.is_removed == False).limit(10).all()
        local_shows = db.query(models.Show).filter(models.Show.title.ilike(q_lower), models.Show.is_removed == False).limit(10).all()
        
        for m in local_movies:
            results.append({
                "tmdb_id": m.tmdb_id or -m.id,
                "local_id": m.id,
                "title": m.title,
                "media_type": "movie",
                "poster_path": m.poster_path,
                "year": m.year,
                "in_library": True,
                "overview": m.overview
            })
            
        for s in local_shows:
            results.append({
                "tmdb_id": s.tmdb_id or -s.id,
                "local_id": s.id,
                "title": s.title,
                "media_type": "tv",
                "poster_path": s.poster_path,
                "year": s.year,
                "in_library": True,
                "overview": s.overview
            })
            
    return {"results": results}

def add_to_library_logic(req: SearchAddRequest, background_tasks: BackgroundTasks, db: Session) -> Dict[str, Any]:
    try:
        session = get_session()
        if req.media_type == "movie":
            existing = db.query(models.Movie).filter_by(tmdb_id=req.tmdb_id).first()
            if not existing:
                new_movie = models.Movie(
                    uuid=str(uuid.uuid4()),
                    tmdb_id=req.tmdb_id,
                    title="Loading...",
                    is_watched=False,
                    is_favorite=False,
                    watched_count=0
                )
                db.add(new_movie)
                db.commit()
                
                background_tasks.add_task(background_sync, "movie", new_movie.id)
                    
                return {"status": "success", "local_id": new_movie.id}
            else:
                if existing.is_removed:
                    existing.is_removed = False
                    db.commit()
                    background_tasks.add_task(background_sync, "movie", existing.id)
                return {"status": "success", "local_id": existing.id}
                    
        elif req.media_type == "tv":
            existing = db.query(models.Show).filter_by(tmdb_id=req.tmdb_id).first()
            if not existing:
                new_show = models.Show(
                    uuid=str(uuid.uuid4()),
                    tmdb_id=req.tmdb_id,
                    title="Loading...",
                    status="not_started_yet",
                    is_favorite=False
                )
                db.add(new_show)
                db.commit()
                
                background_tasks.add_task(background_sync, "tv", new_show.id)
                    
                return {"status": "success", "local_id": new_show.id}
            else:
                if existing.is_removed:
                    existing.is_removed = False
                    db.commit()
                    background_tasks.add_task(background_sync, "tv", existing.id)
                return {"status": "success", "local_id": existing.id}
        else:
            raise HTTPException(status_code=400, detail="Invalid media type")
    except Exception as e:
        print(f"Error adding to library: {e}")
        raise HTTPException(status_code=500, detail=str(e))

async def refresh_failed_logic(db: Session) -> Dict[str, Any]:
    failed_movies = db.query(models.Movie).filter(models.Movie.title == "Loading...").all()
    failed_shows = db.query(models.Show).filter(models.Show.title == "Loading...").all()
    
    client = get_async_client()
    errors = []
    
    movies_synced = 0
    shows_synced = 0

    try:
        for m in failed_movies:
            if m.tmdb_id:
                try:
                    await sync_single_movie(m, client, db)
                    movies_synced += 1
                except Exception as e:
                    db.rollback()
                    errors.append({"tmdb_id": m.tmdb_id, "type": "movie", "error": str(e)})
                    
        for s in failed_shows:
            if s.tmdb_id:
                try:
                    await sync_single_show(s, client, db)
                    shows_synced += 1
                except Exception as e:
                    db.rollback()
                    errors.append({"tmdb_id": s.tmdb_id, "type": "tv", "error": str(e)})
    finally:
        await client.aclose()
                
    return {
        "status": "success" if not errors else "partial_success",
        "movies_synced": movies_synced,
        "shows_synced": shows_synced,
        "errors": errors
    }
