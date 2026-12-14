"""
Provides endpoints for retrieving and interacting with movies in the user's library.
Does not handle fetching metadata from TMDB directly — see library.py and tmdb_sync.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.db import models
from app.schemas import MovieResponse, MovieDetailResponse, WatchActionRequest, RatingRequest, CommentRequest
from app.services import movies_service
from app.services.library_service import background_sync

router = APIRouter(prefix="/movies", tags=["movies"])

# Saves a personal text review for a specific movie
@router.post("/{id}/comment")
def add_movie_comment(id: int, payload: CommentRequest, db: Session = Depends(get_db)):
    res = movies_service.add_movie_comment(db, id, payload.comment)
    if not res:
        raise HTTPException(status_code=404, detail="Movie not found")
    return res


# Returns all tracked movies in the user's library
@router.get("", response_model=List[MovieResponse])
def get_movies(
    skip: int = 0,
    limit: int = Query(1000, le=5000),
    db: Session = Depends(get_db)
):
    return movies_service.get_movies(db, skip, limit)

# Returns detailed metadata for a single movie
@router.get("/{id}", response_model=MovieDetailResponse)
def get_movie_detail(id: int, db: Session = Depends(get_db)):
    data = movies_service.get_movie_detail(db, id)
    if not data:
        raise HTTPException(status_code=404, detail="Movie not found")
    return data

# Toggles watch status or adds a rewatch log for a movie
@router.post("/{id}/watched")
def toggle_movie_watched(id: int, payload: WatchActionRequest = None, db: Session = Depends(get_db)):
    """
    Toggles the watched status of a movie. Can accept an explicit action ("watch", "unwatch", "rewatch").
    """
    action = payload.action if payload else None
    res = movies_service.toggle_movie_watched(db, id, action)
    if not res:
        raise HTTPException(status_code=404, detail="Movie not found")
    return res

# Saves a 1-10 rating for a movie
@router.post("/{id}/rating")
def rate_movie(id: int, payload: RatingRequest, db: Session = Depends(get_db)):
    """
    Submits a user rating (1-5) for a movie.
    """
    res = movies_service.rate_movie(db, id, payload.rating)
    if not res:
        raise HTTPException(status_code=404, detail="Movie not found")
    return res

# Toggles the favorite status of a movie
@router.post("/{id}/favorite")
def toggle_movie_favorite(id: int, db: Session = Depends(get_db)):
    """
    Toggles the favorite status of a movie.
    """
    res = movies_service.toggle_movie_favorite(db, id)
    if not res:
        raise HTTPException(status_code=404, detail="Movie not found")
    return res

# Soft-deletes a movie if watched, hard-deletes if unwatched
@router.delete("/{id}")
def delete_movie(id: int, db: Session = Depends(get_db)):
    """
    Soft deletes a movie from the user's library by setting is_removed=True.
    """
    res = movies_service.delete_movie(db, id)
    if not res:
        raise HTTPException(status_code=404, detail="Movie not found")
    return res

# Restores a removed movie back to the library
@router.post("/{id}/restore")
def restore_movie(id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    res = movies_service.restore_movie(db, id)
    if not res:
        raise HTTPException(status_code=404, detail="Movie not found")
    
    # Re-pull TMDB metadata in the background. background_sync opens its own db
    # session + async http client: the request-scoped `db` is closed by the time
    # background tasks run. (This used to pass a sync `requests` session into the
    # async sync function, so the re-sync always failed silently.)
    background_tasks.add_task(background_sync, "movie", id)

    return res
