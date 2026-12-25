from typing import List, Dict, Any
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime, timezone

from app.db import models
from app.services.activity import latest_activity
from app.services.reviews import reviewed_ids

def _serialize_movie(movie: models.Movie) -> Dict[str, Any]:
    """
    Converts a Movie SQLAlchemy model into a dictionary mapping for Pydantic.
    Flattens the many-to-many genres association into a simple list of strings.
    """
    d = {c.name: getattr(movie, c.name) for c in movie.__table__.columns}
    d["genres"] = [g.name for g in movie.genres] if movie.genres else []
    
    if hasattr(movie, "ratings") and movie.ratings:
        latest_rating = max(movie.ratings, key=lambda r: r.voted_at)
        d["user_rating"] = float(latest_rating.rating_value)
    else:
        d["user_rating"] = None
        
    return d

def get_movies(db: Session, skip: int, limit: int) -> List[Dict[str, Any]]:
    movies = db.query(models.Movie).filter(
        models.Movie.is_removed == False
    ).options(
        selectinload(models.Movie.genres),
        selectinload(models.Movie.ratings)
    ).order_by(models.Movie.title).offset(skip).limit(limit).all()
    if not movies:
        return []

    # Latest watch per movie, from the watch log (source of truth), for the
    # "Recent Activity" sort — see app/services/activity.py.
    last_watched = dict(db.query(
        models.MovieWatchLog.movie_id, func.max(models.MovieWatchLog.watched_at)
    ).filter(models.MovieWatchLog.movie_id.in_([m.id for m in movies]))
     .group_by(models.MovieWatchLog.movie_id).all())

    reviewed = reviewed_ids(db, 'movie', [m.id for m in movies])

    result = []
    for movie in movies:
        data = _serialize_movie(movie)
        data["last_activity_at"] = latest_activity(movie.created_at, last_watched.get(movie.id))
        data["has_review"] = movie.id in reviewed
        result.append(data)
    return result

def get_movie_detail(db: Session, movie_id: int) -> Dict[str, Any]:
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).options(
        selectinload(models.Movie.genres),
        selectinload(models.Movie.ratings)
    ).first()
    
    if not movie:
        return None
        
    data = _serialize_movie(movie)
    comment = db.query(models.Comment).filter_by(movie_id=movie.id, comment_type='comment').order_by(models.Comment.created_at.desc()).first()
    data["user_comment"] = comment.message if comment else None
    data["has_review"] = bool(comment and comment.message and comment.message.strip())
    
    list_items = db.query(models.ListItem).options(selectinload(models.ListItem.list_parent)).filter_by(movie_id=movie.id).all()
    lists_data = []
    for item in list_items:
        if item.list_parent:
            lists_data.append({"id": item.list_parent.id, "name": item.list_parent.name})
    data["lists"] = lists_data
    
    return data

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

def restore_movie(db: Session, movie_id: int) -> Dict[str, Any]:
    """
    Restores a soft-deleted movie to the user's library by setting is_removed=False.
    """
    movie = db.query(models.Movie).filter(models.Movie.id == movie_id).first()
    if not movie:
        return None
        
    try:
        movie.is_removed = False
        db.commit()
        return {"status": "success", "message": "Movie added to library"}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def rate_movie(db: Session, movie_id: int, rating: float) -> Dict[str, Any]:
    movie = db.query(models.Movie).filter_by(id=movie_id).first()
    if not movie:
        return None
        
    try:
        now = datetime.now(timezone.utc)
        existing_rating = db.query(models.MovieRating).filter_by(movie_id=movie_id).order_by(models.MovieRating.voted_at.desc()).first()
        if rating == 0:
            if existing_rating:
                db.delete(existing_rating)
        else:
            if existing_rating:
                existing_rating.rating_value = rating
                existing_rating.voted_at = now
            else:
                new_rating = models.MovieRating(
                    movie_id=movie_id,
                    rating_value=rating,
                    voted_at=now
                )
                db.add(new_rating)
                
            if not movie.is_watched:
                movie.is_watched = True
                movie.watched_count = 1
                movie.last_watched_at = now
                log = models.MovieWatchLog(
                    movie_id=movie_id,
                    watched_at=now,
                    source='app',
                    is_rewatch=False
                )
                db.add(log)
        movie.updated_at = datetime.now(timezone.utc)
        db.commit()
        return {"status": "success", "rating": rating}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def add_movie_comment(db: Session, movie_id: int, message: str) -> Dict[str, Any]:
    movie = db.query(models.Movie).filter_by(id=movie_id).first()
    if not movie:
        return None
        
    comment = models.Comment(
        comment_type='comment',
        movie_id=movie_id,
        message=message,
        created_at=datetime.now(timezone.utc)
    )
    db.add(comment)
    movie.updated_at = datetime.now(timezone.utc)
    db.commit()
    
    return {"status": "success", "message": "Comment saved"}
