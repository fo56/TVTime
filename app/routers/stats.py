"""
GET /stats: the dashboard's library counts and watch times.
Specials never count (see _counted_episodes). Doesn't build the recap
(services/recap_service.py) or the recent reel (dashboard_service.py).
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.db import models

router = APIRouter(tags=["stats"])


def _counted_episodes():
    """
    Filters every episode stat shares: the show is in the library, and the
    episode isn't a special (season 0, a specials season, or flagged), the same
    rule as show progress and the recap.
    """
    return (
        models.Show.is_removed == False,
        models.Season.is_specials == False,
        models.Season.season_number != 0,
        models.Episode.is_special == False,
    )


@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    # Shows
    total_shows = db.query(func.count(models.Show.id)).filter(models.Show.is_removed == False).scalar()
    shows_status_counts = db.query(models.Show.status, func.count(models.Show.id)).filter(models.Show.is_removed == False).group_by(models.Show.status).all()
    show_counts = {k: v for k, v in shows_status_counts}
    
    # Episodes
    total_episodes = db.query(func.count(models.Episode.id)).join(models.Season, models.Episode.season_id == models.Season.id).join(models.Show, models.Season.show_id == models.Show.id).filter(*_counted_episodes()).scalar()
    watched_episodes = db.query(func.count(models.Episode.id)).join(
        models.Season, models.Episode.season_id == models.Season.id
    ).join(
        models.Show, models.Season.show_id == models.Show.id
    ).filter(
        *_counted_episodes(),
        models.Episode.is_watched == True
    ).scalar() or 0
    
    ep_watch_time = db.query(func.sum(models.Episode.runtime)).join(
        models.Season, models.Episode.season_id == models.Season.id
    ).join(
        models.Show, models.Season.show_id == models.Show.id
    ).filter(
        *_counted_episodes(),
        models.Episode.is_watched == True
    ).scalar() or 0
    
    ep_rewatch_time = db.query(func.sum(models.Episode.runtime * (models.Episode.watched_count - 1))).join(
        models.Season, models.Episode.season_id == models.Season.id
    ).join(
        models.Show, models.Season.show_id == models.Show.id
    ).filter(
        *_counted_episodes(),
        models.Episode.watched_count > 1
    ).scalar() or 0
    
    # Movies
    total_movies = db.query(func.count(models.Movie.id)).filter(models.Movie.is_removed == False).scalar()
    watched_movies = db.query(func.count(models.Movie.id)).filter(
        models.Movie.is_removed == False,
        models.Movie.is_watched == True
    ).scalar() or 0
    
    movie_watch_time = db.query(func.sum(models.Movie.runtime)).filter(
        models.Movie.is_removed == False,
        models.Movie.is_watched == True
    ).scalar() or 0
    
    movie_rewatch_time = db.query(func.sum(models.Movie.runtime * (models.Movie.watched_count - 1))).filter(
        models.Movie.is_removed == False,
        models.Movie.watched_count > 1
    ).scalar() or 0
    watchlist_movies = db.query(func.count(models.Movie.id)).filter(models.Movie.is_removed == False, models.Movie.is_watched == False).scalar()
    # Remaining time to complete unwatched episodes for non-stopped shows
    time_to_complete = db.query(func.sum(models.Episode.runtime)).join(
        models.Season, models.Episode.season_id == models.Season.id
    ).join(
        models.Show, models.Season.show_id == models.Show.id
    ).filter(
        *_counted_episodes(),
        models.Show.status != 'stopped',
        models.Episode.is_watched == False
    ).scalar() or 0

    # Earliest logged watch across shows and movies, so the dashboard can put
    # the total watch time in context ("about 1h 50m a day since March 2022")
    first_episode = db.query(func.min(models.EpisodeWatchLog.watched_at)).scalar()
    first_movie = db.query(func.min(models.MovieWatchLog.watched_at)).scalar()
    first_watched_at = min((t for t in (first_episode, first_movie) if t is not None), default=None)

    return {
        "first_watched_at": first_watched_at.isoformat() if first_watched_at else None,
        "shows": {
            "total": total_shows,
            "up_to_date": show_counts.get("up_to_date", 0),
            "continuing": show_counts.get("continuing", 0),
            "stopped": show_counts.get("stopped", 0),
            "not_started": show_counts.get("not_started_yet", 0),
        },
        "episodes": {
            "total": total_episodes,
            "watched": watched_episodes,
            "watch_time": int(ep_watch_time),
            "rewatch_time": int(ep_rewatch_time),
            "time_to_complete": int(time_to_complete)
        },
        "movies": {
            "total": total_movies,
            "watched": watched_movies,
            "watch_time": int(movie_watch_time),
            "rewatch_time": int(movie_rewatch_time),
            "watchlist": watchlist_movies
        }
    }
