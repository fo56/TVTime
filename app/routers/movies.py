"""
Provides endpoints for retrieving and interacting with movies in the user's library.
Does not handle fetching metadata from TMDB directly — see library.py and tmdb_sync.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.schemas import MovieResponse, MovieDetailResponse, WatchActionRequest, RatingRequest, CommentRequest
from app.services import movies_service

router = APIRouter(prefix="/movies", tags=["movies"])

# Saves a personal text review for a specific movie
@router.post("/{id}/comment")
def add_movie_comment(id: int, payload: CommentRequest, db: Session = Depends(get_db)):
    try:
        res = movies_service.add_movie_comment(db, id, payload.comment)
        if not res:
            raise HTTPException(status_code=404, detail="Movie not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while adding comment")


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
    try:
        res = movies_service.toggle_movie_watched(db, id, action)
        if not res:
            raise HTTPException(status_code=404, detail="Movie not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating watch status")

# Saves a 1-10 rating for a movie
@router.post("/{id}/rating")
def rate_movie(id: int, payload: RatingRequest, db: Session = Depends(get_db)):
    """
    Submits a user rating (1-5) for a movie.
    """
    try:
        res = movies_service.rate_movie(db, id, payload.rating)
        if not res:
            raise HTTPException(status_code=404, detail="Movie not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating movie rating")

# Toggles the favorite status of a movie
@router.post("/{id}/favorite")
def toggle_movie_favorite(id: int, db: Session = Depends(get_db)):
    """
    Toggles the favorite status of a movie.
    """
    try:
        res = movies_service.toggle_movie_favorite(db, id)
        if not res:
            raise HTTPException(status_code=404, detail="Movie not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating favorite status")

# Soft-deletes a movie if watched, hard-deletes if unwatched
@router.delete("/{id}")
def delete_movie(id: int, db: Session = Depends(get_db)):
    """
    Soft deletes a movie from the user's library by setting is_removed=True.
    """
    try:
        res = movies_service.delete_movie(db, id)
        if not res:
            raise HTTPException(status_code=404, detail="Movie not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while deleting movie")
