import uuid
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from fastapi import BackgroundTasks, HTTPException
from app.db import models
from app.db.database import SessionLocal
from app.schemas import SearchAddRequest
from app.services.tmdb_client import get_async_client, search_multi, fetch_genres_async, TMDB_API_KEY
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
                ok = await sync_single_movie(item, client, db)
                print(f"Background Sync: movie '{item.title}' {'synced' if ok else 'FAILED (stays Loading..., retry later)'}")
        elif media_type == "tv":
            item = db.query(models.Show).filter(models.Show.id == item_id).first()
            if item:
                ok = await sync_single_show(item, client, db)
                print(f"Background Sync: show '{item.title}' {'synced' if ok else 'FAILED (stays Loading..., retry later)'}")
    except Exception as e:
        print(f"Background sync failed for {media_type} {item_id}: {e}")
    finally:
        db.close()
        await client.aclose()

import threading
import time

_sync_lock = threading.Lock()

# NOTE: progress lives in memory, not the database: it only matters while the
# api process that runs the sync is up, and a restart ends the sync anyway.
_sync_progress: Dict[str, Any] = {
    "running": False,
    "done": 0,
    "total": 0,
    "failed": 0,
    "started_at": None,
    "finished_at": None,
}


def get_sync_status() -> Dict[str, Any]:
    """Snapshot of the current (or last) full sync: running, done, total, failed, timestamps."""
    return dict(_sync_progress)


async def background_sync_all():
    """
    Syncs every movie and show from TMDB, one title at a time, and keeps
    _sync_progress up to date for GET /library/sync-status.
    Skips the run if one is already going. Commits per title (inside
    sync_single_*); a failed title is counted and the run carries on.
    """
    if not _sync_lock.acquire(blocking=False):
        print("A background sync is already in progress. Skipping duplicate request.")
        return

    db = SessionLocal()
    client = get_async_client()
    try:
        movies = db.query(models.Movie).all()
        shows = db.query(models.Show).all()
        _sync_progress.update(running=True, done=0, failed=0, total=len(movies) + len(shows),
                              started_at=time.time(), finished_at=None)

        # Genre lists are static: fetch each once instead of once per title
        movie_genres = await fetch_genres_async(client, "movie")
        tv_genres = await fetch_genres_async(client, "tv")

        for movie in movies:
            try:
                ok = await sync_single_movie(movie, client, db, movie_genres)
            except Exception as e:
                db.rollback()
                ok = False
                print(f"Failed to sync movie {movie.id}: {e}")
            if not ok:
                _sync_progress["failed"] += 1
            _sync_progress["done"] += 1

        for show in shows:
            try:
                ok = await sync_single_show(show, client, db, tv_genres)
            except Exception as e:
                db.rollback()
                ok = False
                print(f"Failed to sync show {show.id}: {e}")
            if not ok:
                _sync_progress["failed"] += 1
            _sync_progress["done"] += 1

        print(f"Background Sync All: complete, {_sync_progress['failed']} failed.")
    except Exception as e:
        print(f"Background sync all failed: {e}")
    finally:
        _sync_progress.update(running=False, finished_at=time.time())
        db.close()
        await client.aclose()
        _sync_lock.release()


LOCAL_SEARCH_LIMIT = 8


def search_local_logic(q: str, db: Session) -> Dict[str, Any]:
    """
    Finds titles in the library (not removed) whose title contains `q`.
    A plain database query, so it answers in milliseconds and the search bar
    can show "In your library" before TMDB replies. Returns {"results": [...]}
    in the same shape as the TMDB search, every row with in_library=True.
    """
    q = q.strip()
    if not q:
        return {"results": []}
    pattern = f"%{q}%"
    movies = db.query(models.Movie).filter(models.Movie.title.ilike(pattern), models.Movie.is_removed == False) \
        .order_by(models.Movie.title).limit(LOCAL_SEARCH_LIMIT).all()
    shows = db.query(models.Show).filter(models.Show.title.ilike(pattern), models.Show.is_removed == False) \
        .order_by(models.Show.title).limit(LOCAL_SEARCH_LIMIT).all()

    def row(item, media_type: str) -> Dict[str, Any]:
        return {
            # Negative ids stand in for titles imported without a TMDB match
            "tmdb_id": item.tmdb_id or -item.id,
            "local_id": item.id,
            "title": item.title,
            "media_type": media_type,
            "poster_path": item.poster_path,
            "year": item.year,
            "in_library": True,
            "overview": item.overview,
        }

    results = [row(s_, "tv") for s_ in shows] + [row(m, "movie") for m in movies]
    # Titles that start with the query first, then alphabetical
    results.sort(key=lambda r: (not (r["title"] or "").lower().startswith(q.lower()), (r["title"] or "").lower()))
    return {"results": results[:LOCAL_SEARCH_LIMIT]}


def _year_from(date_str) -> Optional[int]:
    if not date_str:
        return None
    try:
        return int(str(date_str).split("-")[0])
    except ValueError:
        return None


def search_tmdb_logic(q: str, db: Session) -> Dict[str, Any]:
    """
    Searches TMDB for movies and shows matching `q` and marks the ones already
    in the library (in_library + local_id).
    Returns {"results": [...], "tmdb_available": bool}; tmdb_available is
    False when there's no API key or TMDB didn't answer, so the UI can say so
    instead of showing an empty list.
    """
    if not TMDB_API_KEY:
        return {"results": [], "tmdb_available": False}
    try:
        raw_results = search_multi(q)
    except Exception as e:
        print(f"TMDB search failed ({e!r})")
        return {"results": [], "tmdb_available": False}

    filtered = [r for r in raw_results if r.get("media_type") in ["movie", "tv"]]
    movie_ids = [r.get("id") for r in filtered if r.get("media_type") == "movie"]
    show_ids = [r.get("id") for r in filtered if r.get("media_type") == "tv"]

    existing_movies = {}
    if movie_ids:
        rows = db.query(models.Movie.tmdb_id, models.Movie.id).filter(models.Movie.tmdb_id.in_(movie_ids), models.Movie.is_removed == False).all()
        existing_movies = {m.tmdb_id: m.id for m in rows}
    existing_shows = {}
    if show_ids:
        rows = db.query(models.Show.tmdb_id, models.Show.id).filter(models.Show.tmdb_id.in_(show_ids), models.Show.is_removed == False).all()
        existing_shows = {s_.tmdb_id: s_.id for s_ in rows}

    results = []
    seen = set()
    for r in filtered:
        tmdb_id = r.get("id")
        media_type = r.get("media_type")
        if (media_type, tmdb_id) in seen:
            continue
        seen.add((media_type, tmdb_id))
        local_id = existing_movies.get(tmdb_id) if media_type == "movie" else existing_shows.get(tmdb_id)
        results.append({
            "tmdb_id": tmdb_id,
            "local_id": local_id,
            "title": r.get("title") or r.get("name"),
            "media_type": media_type,
            "poster_path": r.get("poster_path"),
            "year": _year_from(r.get("release_date") or r.get("first_air_date")),
            "in_library": local_id is not None,
            "overview": r.get("overview"),
        })
    return {"results": results, "tmdb_available": True}


def add_to_library_logic(req: SearchAddRequest, background_tasks: BackgroundTasks, db: Session) -> Dict[str, Any]:
    try:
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
                    if await sync_single_movie(m, client, db):
                        movies_synced += 1
                    else:
                        errors.append({"tmdb_id": m.tmdb_id, "type": "movie", "error": "TMDB sync failed"})
                except Exception as e:
                    db.rollback()
                    errors.append({"tmdb_id": m.tmdb_id, "type": "movie", "error": str(e)})
                    
        for s in failed_shows:
            if s.tmdb_id:
                try:
                    if await sync_single_show(s, client, db):
                        shows_synced += 1
                    else:
                        errors.append({"tmdb_id": s.tmdb_id, "type": "tv", "error": "TMDB sync failed"})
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
