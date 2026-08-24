from typing import List, Dict, Any
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime, timezone

from app.db import models

def _serialize_movie(movie: models.Movie) -> Dict[str, Any]:
    """
    Converts a Movie SQLAlchemy model into a dictionary mapping for Pydantic.
    Flattens the many-to-many genres association into a simple list of strings.
    """
    d = {c.name: getattr(movie, c.name) for c in movie.__table__.columns}
    d["genres"] = [g.name for g in movie.genres] if movie.genres else []
    return d

def get_movies(db: Session, skip: int, limit: int) -> List[Dict[str, Any]]:
    movies = db.query(models.Movie).filter(
        models.Movie.is_removed == False
    ).options(
        selectinload(models.Movie.genres)
    ).order_by(models.Movie.title).offset(skip).limit(limit).all()
    
    return [_serialize_movie(movie) for movie in movies]

def get_movie_detail(db: Session, movie_id: int) -> Dict[str, Any]:
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id,
        models.Movie.is_removed == False
    ).options(
        selectinload(models.Movie.genres)
    ).first()
    
    if not movie:
        return None
        
    return _serialize_movie(movie)

def toggle_movie_watched(db: Session, movie_id: int, action: str = None) -> Dict[str, Any]:
    """
    Toggles or explicitly sets the watched status of a movie.
    action: 'watch', 'rewatch', or 'unwatch'
    If marked as watched, it generates a MovieWatchLog entry to persist the event.
    Updates cached fields (is_watched, watched_count, last_watched_at) on the Movie record.
    """
    movie = db.query(models.Movie).filter_by(id=movie_id).first()
    if not movie:
        return None
        
    try:
        now = datetime.now(timezone.utc)
        
        if action == "unwatch":
            # Unwatch: remove all watch logs to match tvtime behavior or just remove the latest?
            # We'll remove all logs to fully reset it, which makes sense for "Unwatch this entirely"
            db.query(models.MovieWatchLog).filter_by(movie_id=movie.id).delete()
            movie.is_watched = False
            movie.watched_count = 0
            movie.last_watched_at = None
        else:
            # action == "watch" or "rewatch" or None (legacy toggle)
            if action is None:
                new_state = not movie.is_watched
            else:
                new_state = True
                
            if new_state:
                movie.is_watched = True
                movie.watched_count += 1
                movie.last_watched_at = now
                
                log = models.MovieWatchLog(
                    movie_id=movie.id,
                    watched_at=now,
                    source='app',
                    is_rewatch=(movie.watched_count > 1)
                )
                db.add(log)
            else:
                # Legacy toggle off
                db.query(models.MovieWatchLog).filter_by(movie_id=movie.id).delete()
                movie.is_watched = False
                movie.watched_count = 0
                movie.last_watched_at = None
            
        db.commit()
        return {"status": "success", "is_watched": movie.is_watched}
        
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def toggle_movie_favorite(db: Session, movie_id: int) -> Dict[str, Any]:
    """
    Toggles the favorite status of a movie.
    """
    movie = db.query(models.Movie).filter(models.Movie.id == movie_id).first()
    if not movie:
        return None
        
    try:
        movie.is_favorite = not movie.is_favorite
        db.commit()
        return {"status": "success", "is_favorite": movie.is_favorite}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def delete_movie(db: Session, movie_id: int) -> Dict[str, Any]:
    """
    Soft deletes a movie from the user's library by setting is_removed=True.
    """
    movie = db.query(models.Movie).filter(models.Movie.id == movie_id).first()
    if not movie:
        return None
        
    try:
        movie.is_removed = True
        db.commit()
        return {"status": "success", "message": "Movie removed from library"}
    except SQLAlchemyError as e:
        db.rollback()
        raise e
