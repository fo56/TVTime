"""
Provides read-only dashboard endpoints: high-level library statistics and the
recently watched strip.
Does not handle detailed show/movie listing — see library.py.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.db import models
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

# Returns high-level library statistics (counts, watch time) for the dashboard
@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    """
    Returns aggregated counts for shows, movies, and total watch events.
    Excludes items soft-deleted via is_removed=True.
    Note: 'episode_watches' counts distinct watched episodes (cache), not total rewatches.
    """
    show_count = db.query(models.Show).filter(models.Show.is_removed == False).count()
    movie_count = db.query(models.Movie).filter(models.Movie.is_removed == False).count()
    episode_watches = db.query(models.Episode).filter(models.Episode.is_watched == True).count()
    
    movie_watches_result = db.query(func.sum(models.Movie.watched_count)).filter(models.Movie.is_removed == False).scalar()
    movie_watches = movie_watches_result if movie_watches_result else 0
    
    return {
        "shows": show_count,
        "movies": movie_count,
        "total_episodes_watched": episode_watches,
        "total_movies_watched": movie_watches
    }

# Returns the most recently watched shows and movies (one entry per title) for the dashboard
@router.get("/recent")
def get_recently_watched(
    limit: int = Query(dashboard_service.DEFAULT_RECENT_LIMIT, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_recently_watched(db, limit)
