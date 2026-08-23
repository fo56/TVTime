"""
Provides endpoints for retrieving and interacting with movies in the user's library.
Does not handle fetching metadata from TMDB directly — see library.py and tmdb_sync.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload
from typing import List
from app.db.database import get_db
from app.db import models
from app.schemas import MovieResponse, MovieDetailResponse
from datetime import datetime

router = APIRouter(prefix="/movies", tags=["movies"])

def _serialize_movie(movie):
    """
    Converts a Movie SQLAlchemy model into a dictionary mapping for Pydantic.
    Flattens the many-to-many genres association into a simple list of strings.
    """
    d = {c.name: getattr(movie, c.name) for c in movie.__table__.columns}
    d["genres"] = [g.name for g in movie.genres] if movie.genres else []
    return d

@router.get("", response_model=List[MovieResponse])
def get_movies(
    skip: int = 0,
    limit: int = Query(1000, le=5000),
    db: Session = Depends(get_db)
):
    movies = db.query(models.Movie).filter(
        models.Movie.is_removed == False
    ).options(
        selectinload(models.Movie.genres)
    ).order_by(models.Movie.title).offset(skip).limit(limit).all()
    
    return [_serialize_movie(movie) for movie in movies]

@router.get("/{movie_id}", response_model=MovieDetailResponse)
def get_movie_detail(movie_id: int, db: Session = Depends(get_db)):
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id,
        models.Movie.is_removed == False
    ).options(
        selectinload(models.Movie.genres)
    ).first()
    
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")
        
    return _serialize_movie(movie)

@router.post("/{movie_id}/watched")
def toggle_movie_watched(movie_id: int, db: Session = Depends(get_db)):
    """
    Toggles the watched status of a movie.
    If marked as watched, it generates a MovieWatchLog entry to persist the event.
    Updates cached fields (is_watched, watched_count, last_watched_at) on the Movie record.
    """
    movie = db.query(models.Movie).filter_by(id=movie_id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")
        
    try:
        movie.is_watched = not movie.is_watched
        if movie.is_watched:
            movie.watched_count += 1
            movie.last_watched_at = datetime.utcnow()
            
            log = models.MovieWatchLog(
                movie_id=movie.id,
                watched_at=datetime.utcnow(),
                source='app'
            )
            db.add(log)
            
        db.commit()
        return {"status": "success", "is_watched": movie.is_watched}
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Database error occurred while updating watch status")

@router.post("/{id}/favorite")
def toggle_movie_favorite(id: int, db: Session = Depends(get_db)):
    """
    Toggles the favorite status of a movie.
    """
    movie = db.query(models.Movie).filter(models.Movie.id == id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")
        
    try:
        movie.is_favorite = not movie.is_favorite
        db.commit()
        return {"status": "success", "is_favorite": movie.is_favorite}
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Database error occurred while updating favorite status")
