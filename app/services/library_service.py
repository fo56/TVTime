import uuid
from typing import Dict, Any
from sqlalchemy.orm import Session
from fastapi import BackgroundTasks, HTTPException
from app.db import models
from app.db.database import SessionLocal
from app.schemas import SearchAddRequest
from app.services.tmdb_client import get_session, TMDB_API_KEY
from app.services.tmdb_sync import sync_single_show, sync_single_movie

def background_sync(media_type: str, item_id: int):
    """
    Syncs a newly added item in the background to avoid blocking the UI.
    If it fails, the item remains in a 'Loading...' state, which can be retried later.
    """
    db = SessionLocal()
    session = get_session()
    try:
        if media_type == "movie":
            item = db.query(models.Movie).filter(models.Movie.id == item_id).first()
            if item:
                sync_single_movie(item, session, db)
        elif media_type == "tv":
            item = db.query(models.Show).filter(models.Show.id == item_id).first()
            if item:
                sync_single_show(item, session, db)
    except Exception as e:
        print(f"Background sync failed for {media_type} {item_id}: {e}")
    finally:
        db.close()

def background_sync_all():
    """
    Syncs all active movies and shows in the background.
    """
    db = SessionLocal()
    session = get_session()
    try:
        movies = db.query(models.Movie).filter(models.Movie.is_removed == False).all()
        for movie in movies:
            try:
                sync_single_movie(movie, session, db)
            except Exception as e:
                print(f"Failed to sync movie {movie.id}: {e}")
        
        shows = db.query(models.Show).filter(models.Show.is_removed == False).all()
        for show in shows:
            try:
                sync_single_show(show, session, db)
            except Exception as e:
                print(f"Failed to sync show {show.id}: {e}")
    except Exception as e:
        print(f"Background sync all failed: {e}")
    finally:
        db.close()

def search_tmdb_logic(q: str, db: Session) -> Dict[str, Any]:
    if not TMDB_API_KEY:
        return {"results": []}
    
    session = get_session()
    url = "https://api.themoviedb.org/3/search/multi"
    params = {"api_key": TMDB_API_KEY, "query": q, "language": "en-US", "page": 1}
    
    try:
        response = session.get(url, params=params)
        if response.status_code != 200:
            return {"results": []}
            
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

        results = []
        for r in filtered:
            tmdb_id = r.get("id")
            media_type = r.get("media_type")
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
            
        return {"results": results}
    except Exception as e:
        print(f"Search error: {e}")
        return {"results": []}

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
                return {"status": "success", "local_id": existing.id}
        else:
            raise HTTPException(status_code=400, detail="Invalid media type")
    except Exception as e:
        print(f"Error adding to library: {e}")
        raise HTTPException(status_code=500, detail=str(e))

def refresh_failed_logic(db: Session) -> Dict[str, Any]:
    failed_movies = db.query(models.Movie).filter(models.Movie.title == "Loading...").all()
    failed_shows = db.query(models.Show).filter(models.Show.title == "Loading...").all()
    
    session = get_session()
    errors = []
    
    movies_synced = 0
    shows_synced = 0

    for m in failed_movies:
        if m.tmdb_id:
            try:
                sync_single_movie(m, session, db)
                movies_synced += 1
            except Exception as e:
                db.rollback()
                errors.append({"tmdb_id": m.tmdb_id, "type": "movie", "error": str(e)})
                
    for s in failed_shows:
        if s.tmdb_id:
            try:
                sync_single_show(s, session, db)
                shows_synced += 1
            except Exception as e:
                db.rollback()
                errors.append({"tmdb_id": s.tmdb_id, "type": "tv", "error": str(e)})
                
    return {
        "status": "success" if not errors else "partial_success",
        "movies_synced": movies_synced,
        "shows_synced": shows_synced,
        "errors": errors
    }
