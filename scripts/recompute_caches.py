import os
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import func, case
from app.db.database import SessionLocal
from app.db import models

def main():
    print("Recomputing caches for movies and episodes...")
    db: Session = SessionLocal()
    
    try:
        # Recompute movies
        print("Recomputing movies...")
        movie_stats = db.query(
            models.MovieWatchLog.movie_id,
            func.count(models.MovieWatchLog.id).label("watch_count"),
            func.max(models.MovieWatchLog.watched_at).label("last_watched")
        ).group_by(models.MovieWatchLog.movie_id).all()
        
        movies = db.query(models.Movie).all()
        movie_stats_dict = {stat.movie_id: {"count": stat.watch_count, "last": stat.last_watched} for stat in movie_stats}
        
        for m in movies:
            stats = movie_stats_dict.get(m.id, {"count": 0, "last": None})
            m.watched_count = stats["count"]
            m.last_watched_at = stats["last"]
            # Keep is_watched True if there's any watch log OR if it was already True (in case of manual marking without log)
            m.is_watched = stats["count"] > 0 or m.is_watched
            
        print("Recomputing episodes...")
        ep_stats = db.query(
            models.EpisodeWatchLog.episode_id,
            func.count(models.EpisodeWatchLog.id).label("watch_count"),
            func.max(models.EpisodeWatchLog.watched_at).label("last_watched")
        ).group_by(models.EpisodeWatchLog.episode_id).all()
        
        ep_stats_dict = {stat.episode_id: {"count": stat.watch_count, "last": stat.last_watched} for stat in ep_stats}
        
        # Batch update is faster, but there are thousands of episodes, so we'll fetch them in chunks or just all if it fits in memory
        episodes = db.query(models.Episode).all()
        for ep in episodes:
            stats = ep_stats_dict.get(ep.id, {"count": 0, "last": None})
            ep.watched_count = stats["count"]
            ep.last_watched_at = stats["last"]
            ep.is_watched = stats["count"] > 0 or ep.is_watched
            
        print("Recomputing show statuses...")
        shows = db.query(models.Show).all()
        for show in shows:
            # Count how many episodes are watched
            watched_eps = sum(1 for season in show.seasons for ep in season.episodes if ep.is_watched and not ep.is_special)
            total_eps = sum(1 for season in show.seasons for ep in season.episodes if not ep.is_special)
            
            if total_eps > 0 and watched_eps >= total_eps:
                show.status = 'up_to_date'
            elif watched_eps > 0:
                if show.status in ['up_to_date', 'not_started_yet', 'watch_later', 'not_started']:
                    show.status = 'continuing'
            else:
                if show.status not in ['watch_later']:
                    show.status = 'not_started_yet'
            
        db.commit()
        print("Done recomputing caches.")
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    main()
