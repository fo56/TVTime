"""
Handles search and ingestion for the TVTime library.
Provides endpoints for searching TMDB and adding items to the local database.
Does not handle retrieving the user's existing library — see shows.py and movies.py.
"""
import uuid
from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from app.db.database import get_db, SessionLocal
from app.db import models
from app.schemas import SearchAddRequest
from app.services.tmdb_client import get_session, fetch_genres, TMDB_API_KEY
from app.services.tmdb_sync import sync_single_show, sync_single_movie

router = APIRouter(tags=["library"])

# Background sync function removed in favor of synchronous execution to return errors to caller

@router.get("/search")
def search_tmdb(q: str, db: Session = Depends(get_db)):
    """
    Searches TMDB for movies and TV shows matching the query.
    Annotates the results with `in_library` by checking against our local database.
    """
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
        
        results = []
        for r in filtered:
            tmdb_id = r.get("id")
            media_type = r.get("media_type")
            in_library = False
            
            local_id = None
            if media_type == "movie":
                exists = db.query(models.Movie).filter(models.Movie.tmdb_id == tmdb_id, models.Movie.is_removed == False).first()
                if exists:
                    in_library = True
                    local_id = exists.id
            else:
                exists = db.query(models.Show).filter(models.Show.tmdb_id == tmdb_id, models.Show.is_removed == False).first()
                if exists:
                    in_library = True
                    local_id = exists.id
                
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

@router.post("/library/add")
def add_to_library(req: SearchAddRequest, db: Session = Depends(get_db)):
    """
    Creates an entry for a movie or show in the local database.
    Synchronously fetches and syncs the full metadata from TMDB so errors can be returned.
    """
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
                
                try:
                    sync_single_movie(new_movie, session, db)
                except Exception as sync_err:
                    db.delete(new_movie)
                    db.commit()
                    raise sync_err
                    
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
                
                try:
                    sync_single_show(new_show, session, db)
                except Exception as sync_err:
                    db.delete(new_show)
                    db.commit()
                    raise sync_err
        else:
            raise HTTPException(status_code=400, detail="Invalid media type")
            
        return {"status": "success"}
    except Exception as e:
        print(f"Error adding to library: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/library/refresh-failed")
def refresh_failed(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """
    Finds items stuck in the 'Loading...' state (e.g., if the background task failed)
    and re-queues them for a TMDB sync.
    """
    failed_movies = db.query(models.Movie).filter(models.Movie.title == "Loading...").all()
    for m in failed_movies:
        if m.tmdb_id:
            background_tasks.add_task(background_sync_item, m.tmdb_id, "movie")
            
    failed_shows = db.query(models.Show).filter(models.Show.title == "Loading...").all()
    for s in failed_shows:
        if s.tmdb_id:
            background_tasks.add_task(background_sync_item, s.tmdb_id, "tv")
            
    return {"status": "success", "movies_queued": len(failed_movies), "shows_queued": len(failed_shows)}
