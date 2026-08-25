from typing import List, Dict, Any
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import func, case
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime, timezone

from app.db import models

def _get_show_stats(db: Session, show_ids: List[int]) -> Dict[int, Dict[str, Any]]:
    """
    Computes total and watched episode counts for a batch of shows.
    Excludes specials from the count entirely.
    Uses database grouping for efficiency rather than looping over episodes.
    """
    stats = db.query(
        models.Season.show_id,
        func.count(models.Episode.id).label("total"),
        func.sum(case((models.Episode.is_watched == True, 1), else_=0)).label("watched"),
        func.max(models.Episode.watched_count).label("max_watched"),
        func.avg(models.EpisodeRating.rating_value).label("avg_rating")
    ).select_from(models.Season).join(models.Episode, models.Season.id == models.Episode.season_id).outerjoin(models.EpisodeRating, models.Episode.id == models.EpisodeRating.episode_id) \
     .filter(
        models.Season.show_id.in_(show_ids),
        models.Episode.is_special == False
    ).group_by(models.Season.show_id).all()
    
    return {
        s.show_id: {
            "total": s.total, 
            "watched": s.watched or 0,
            "is_rewatched": (s.max_watched or 0) > 1,
            "max_watched": s.max_watched or 0,
            "user_rating": float(s.avg_rating) if s.avg_rating else None
        } for s in stats
    }

def _serialize_show(show: models.Show, stats_map: Dict[int, Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Converts a Show SQLAlchemy model into a dictionary mapping for Pydantic.
    Injects the dynamically computed watch statistics.
    """
    d = {c.name: getattr(show, c.name) for c in show.__table__.columns}
    d["genres"] = [g.name for g in show.genres] if show.genres else []
    if stats_map:
        d["watched_episode_count"] = stats_map.get(show.id, {}).get("watched", 0)
        d["total_episode_count"] = stats_map.get(show.id, {}).get("total", 0)
        d["is_rewatched"] = stats_map.get(show.id, {}).get("is_rewatched", False)
        d["watched_count"] = stats_map.get(show.id, {}).get("max_watched", 0)
        d["user_rating"] = stats_map.get(show.id, {}).get("user_rating", None)
    return d

def _update_show_status(show_id: int, db: Session):
    """
    Re-evaluates and updates a show's top-level status based on episode watched metrics.
    Commits changes if the status transitions (e.g. continuing -> up_to_date).
    """
    show = db.query(models.Show).filter_by(id=show_id).first()
    if not show: return
    
    stats_map = _get_show_stats(db, [show_id])
    stats = stats_map.get(show_id, {"total": 0, "watched": 0})
    
    total_eps = stats["total"]
    watched_eps = stats["watched"]
    
    if total_eps > 0 and watched_eps >= total_eps:
        show.status = 'up_to_date'
    elif watched_eps > 0:
        if show.status in ['up_to_date', 'not_started_yet', 'not_started', 'stopped']:
            show.status = 'continuing'
    else:
        # watched_eps == 0
        show.status = 'not_started_yet'
        
    try:
        db.commit()
    except SQLAlchemyError as e:
        db.rollback()
        print(f"Error updating show status: {e}")

def get_shows(db: Session, skip: int, limit: int) -> List[Dict[str, Any]]:
    shows = db.query(models.Show).filter(
        models.Show.is_removed == False
    ).options(
        selectinload(models.Show.genres)
    ).order_by(models.Show.title).offset(skip).limit(limit).all()
    
    if not shows:
        return []
        
    show_ids = [s.id for s in shows]
    stats_map = _get_show_stats(db, show_ids)
    
    return [_serialize_show(show, stats_map) for show in shows]

def get_show_detail(db: Session, show_id: int) -> Dict[str, Any]:
    show = db.query(models.Show).filter(
        models.Show.id == show_id
    ).options(
        selectinload(models.Show.genres),
        selectinload(models.Show.seasons).selectinload(models.Season.episodes).selectinload(models.Episode.ratings)
    ).first()
    
    if not show:
        return None
    
    stats_map = _get_show_stats(db, [show.id])
    base_data = _serialize_show(show, stats_map)
    
    comment = db.query(models.Comment).filter_by(show_id=show.id, comment_type='comment').order_by(models.Comment.created_at.desc()).first()
    base_data["user_comment"] = comment.message if comment else None
    
    seasons_data = []
    for season in show.seasons:
        season_dict = {c.name: getattr(season, c.name) for c in season.__table__.columns}
        episodes_data = []
        for episode in season.episodes:
            ep_dict = {c.name: getattr(episode, c.name) for c in episode.__table__.columns}
            ep_dict["season_number"] = season.season_number
            
            if hasattr(episode, "ratings") and episode.ratings:
                latest_rating = max(episode.ratings, key=lambda r: r.voted_at)
                ep_dict["user_rating"] = float(latest_rating.rating_value)
            else:
                ep_dict["user_rating"] = None
                
            episodes_data.append(ep_dict)
            
        episodes_data.sort(key=lambda x: x["episode_number"])
        season_dict["episodes"] = episodes_data
        seasons_data.append(season_dict)
        
    seasons_data.sort(key=lambda x: x["season_number"])
    base_data["seasons"] = seasons_data
    
    return base_data

def toggle_episode_watched(db: Session, episode_id: int, action: str = None):
    episode = db.query(models.Episode).options(selectinload(models.Episode.season)).filter_by(id=episode_id).first()
    if not episode:
        return None
        
    try:
        now = datetime.now(timezone.utc)
        
        if action == "unwatch":
            db.query(models.EpisodeWatchLog).filter_by(episode_id=episode.id).delete()
            episode.is_watched = False
            episode.watched_count = 0
            episode.last_watched_at = None
        else:
            if action is None:
                new_state = not episode.is_watched
            else:
                new_state = True
                
            if new_state:
                episode.is_watched = True
                episode.watched_count += 1
                episode.last_watched_at = now
                log = models.EpisodeWatchLog(
                    episode_id=episode.id,
                    watched_at=now,
                    source='app',
                    is_rewatch=(episode.watched_count > 1)
                )
                db.add(log)
            else:
                # Legacy toggle off
                db.query(models.EpisodeWatchLog).filter_by(episode_id=episode.id).delete()
                episode.is_watched = False
                episode.watched_count = 0
                episode.last_watched_at = None
            
        db.commit()
        
        show_id = episode.season.show_id
        _update_show_status(show_id, db)
        show = db.query(models.Show).filter_by(id=show_id).first()
        return {"status": "success", "is_watched": episode.is_watched, "show_status": show.status if show else None}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def toggle_season_watched(db: Session, show_id: int, season_id: int):
    season = db.query(models.Season).filter_by(id=season_id, show_id=show_id).first()
    if not season:
        return None
        
    episodes = db.query(models.Episode).filter_by(season_id=season_id).all()
    if not episodes:
        return {"error": "No episodes in season"}
    
    try:
        all_watched = all(ep.is_watched for ep in episodes)
        now = datetime.now(timezone.utc)
        for ep in episodes:
            if ep.is_watched == all_watched:
                ep.is_watched = not all_watched
                if not all_watched:
                    ep.watched_count += 1
                    ep.last_watched_at = now
                    log = models.EpisodeWatchLog(
                        episode_id=ep.id,
                        watched_at=now,
                        source='app'
                    )
                    db.add(log)
                    
        db.commit()
        _update_show_status(show_id, db)
        show = db.query(models.Show).filter_by(id=show_id).first()
        return {"status": "success", "is_watched": not all_watched, "show_status": show.status if show else None}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def toggle_show_favorite(db: Session, show_id: int):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        show.is_favorite = not show.is_favorite
        db.commit()
        return {"status": "success", "is_favorite": show.is_favorite}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def delete_show(db: Session, show_id: int):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        show.is_removed = True
        db.commit()
        return {"status": "success", "message": "Show removed from library"}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def restore_show(db: Session, show_id: int):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        show.is_removed = False
        db.commit()
        return {"status": "success", "message": "Show added to library"}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def set_show_status(db: Session, show_id: int, status: str):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        if status == 'continuing':
            show.status = status
            db.commit()
            _update_show_status(show_id, db)
        else:
            show.status = status
            db.commit()
        return {"status": "success", "show_status": show.status}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def rate_episode(db: Session, episode_id: int, rating: float) -> Dict[str, Any]:
    episode = db.query(models.Episode).filter_by(id=episode_id).first()
    if not episode:
        return None
        
    try:
        now = datetime.now(timezone.utc)
        existing_rating = db.query(models.EpisodeRating).filter_by(episode_id=episode_id).order_by(models.EpisodeRating.voted_at.desc()).first()
        if rating == 0:
            if existing_rating:
                db.delete(existing_rating)
        else:
            if existing_rating:
                existing_rating.rating_value = rating
                existing_rating.voted_at = now
            else:
                new_rating = models.EpisodeRating(
                    episode_id=episode_id,
                    rating_value=rating,
                    voted_at=now
                )
                db.add(new_rating)
                
            if not episode.is_watched:
                episode.is_watched = True
                episode.watched_count = 1
                episode.last_watched_at = now
                log = models.EpisodeWatchLog(
                    episode_id=episode_id,
                    watched_at=now,
                    source='app',
                    is_rewatch=False
                )
                db.add(log)
        db.commit()
        
        show_id = episode.season.show_id
        stats_map = _get_show_stats(db, [show_id])
        new_show_rating = stats_map.get(show_id, {}).get("user_rating", None)
        
        return {"status": "success", "rating": rating, "show_rating": new_show_rating}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def add_show_comment(db: Session, show_id: int, message: str) -> Dict[str, Any]:
    show = db.query(models.Show).filter_by(id=show_id).first()
    if not show:
        return None
        
    comment = models.Comment(
        comment_type='comment',
        show_id=show_id,
        message=message,
        created_at=datetime.now(timezone.utc)
    )
    db.add(comment)
    db.commit()
    
    return {"status": "success", "message": "Comment saved"}
