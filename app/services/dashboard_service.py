"""
Read-only queries behind the dashboard's "recently watched" strip.
Reads the watch logs (episode_watch_log / movie_watch_log), which are the source
of truth for watch history, not the cached last_watched_at fields on
episodes / movies.
Does not handle stats (see routers/stats.py) or the currently watching /
upcoming split (see shows_service.get_dashboard_shows).
"""
from typing import Any, Dict, List

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db import models

DEFAULT_RECENT_LIMIT = 12


def _recent_show_watches(db: Session, limit: int) -> List[Dict[str, Any]]:
    """
    One entry per show: its most recently watched episode. A window function
    picks each show's latest log row (ties broken by log id), so a binge of ten
    episodes shows up once, as the last episode watched.
    """
    latest = db.query(
        models.Season.show_id.label("show_id"),
        models.Season.season_number.label("season_number"),
        models.Episode.episode_number.label("episode_number"),
        models.EpisodeWatchLog.watched_at.label("watched_at"),
        func.row_number().over(
            partition_by=models.Season.show_id,
            order_by=(models.EpisodeWatchLog.watched_at.desc(), models.EpisodeWatchLog.id.desc()),
        ).label("rank"),
    ).join(models.Episode, models.EpisodeWatchLog.episode_id == models.Episode.id) \
     .join(models.Season, models.Episode.season_id == models.Season.id) \
     .subquery()

    rows = db.query(models.Show, latest.c.season_number, latest.c.episode_number, latest.c.watched_at) \
        .join(latest, latest.c.show_id == models.Show.id) \
        .filter(latest.c.rank == 1, models.Show.is_removed == False) \
        .order_by(latest.c.watched_at.desc()) \
        .limit(limit).all()

    return [{
        "type": "show",
        "id": show.id,
        "title": show.title,
        "poster_path": show.poster_path,
        "watched_at": watched_at,
        # Season 0 is specials in TMDB numbering
        "detail": f"Special {episode_number}" if season_number == 0 else f"S{season_number} E{episode_number}",
    } for show, season_number, episode_number, watched_at in rows]


def _recent_movie_watches(db: Session, limit: int) -> List[Dict[str, Any]]:
    """One entry per movie, at its most recent watch."""
    last_watch = func.max(models.MovieWatchLog.watched_at).label("watched_at")
    rows = db.query(models.Movie, last_watch) \
        .join(models.MovieWatchLog, models.MovieWatchLog.movie_id == models.Movie.id) \
        .filter(models.Movie.is_removed == False) \
        .group_by(models.Movie.id) \
        .order_by(last_watch.desc()) \
        .limit(limit).all()

    return [{
        "type": "movie",
        "id": movie.id,
        "title": movie.title,
        "poster_path": movie.poster_path,
        "watched_at": watched_at,
        "detail": "Movie",
    } for movie, watched_at in rows]


def get_recently_watched(db: Session, limit: int = DEFAULT_RECENT_LIMIT) -> List[Dict[str, Any]]:
    """
    Returns up to `limit` shows and movies, most recently watched first:
    [{type: "show"|"movie", id, title, poster_path, watched_at, detail}]
    where detail is the last episode watched ("S2 E3") or "Movie".
    Each side is limited first, then merged, so neither query scans more rows
    than the final list can hold.
    """
    merged = _recent_show_watches(db, limit) + _recent_movie_watches(db, limit)
    merged.sort(key=lambda item: item["watched_at"], reverse=True)
    return merged[:limit]
