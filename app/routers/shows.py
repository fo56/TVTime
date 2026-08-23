"""
Provides endpoints for retrieving and interacting with TV shows in the user's library.
Includes nested resource fetching (seasons/episodes) and tracking interactions (watching/favoriting).
Does not handle fetching metadata from TMDB directly — see library.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import func, case
from typing import List
from app.db.database import get_db
from app.db import models
from app.schemas import ShowResponse, ShowDetailResponse, SeasonResponse, EpisodeResponse
from datetime import datetime

router = APIRouter(tags=["shows"])

def _get_show_stats(db: Session, show_ids: List[int]):
    """
    Computes total and watched episode counts for a batch of shows.
    Excludes specials from the count entirely.
    Uses database grouping for efficiency rather than looping over episodes.
    """
    stats = db.query(
        models.Season.show_id,
        func.count(models.Episode.id).label("total"),
        func.sum(case((models.Episode.is_watched == True, 1), else_=0)).label("watched"),
        func.max(models.Episode.watched_count).label("max_watched")
    ).join(models.Episode).filter(
        models.Season.show_id.in_(show_ids),
        models.Episode.is_special == False
    ).group_by(models.Season.show_id).all()
    
    return {
        s.show_id: {
            "total": s.total, 
            "watched": s.watched or 0,
            "is_rewatched": (s.max_watched or 0) > 1
        } for s in stats
    }

def _serialize_show(show, stats_map=None):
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
    elif show.status == 'up_to_date':
        show.status = 'continuing'
        
    try:
        db.commit()
    except SQLAlchemyError as e:
        db.rollback()
        # Log the error internally and return early without blowing up the request,
        # as this is often a background update side-effect.
        print(f"Error updating show status: {e}")

@router.get("/shows", response_model=List[ShowResponse])
def get_shows(
    skip: int = 0,
    limit: int = Query(1000, le=5000),
    db: Session = Depends(get_db)
):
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

@router.get("/shows/{show_id}", response_model=ShowDetailResponse)
def get_show_detail(show_id: int, db: Session = Depends(get_db)):
    show = db.query(models.Show).filter(
        models.Show.id == show_id,
        models.Show.is_removed == False
    ).options(
        selectinload(models.Show.genres),
        selectinload(models.Show.seasons).selectinload(models.Season.episodes)
    ).first()
    
    if not show:
        raise HTTPException(status_code=404, detail="Show not found")
    
    stats_map = _get_show_stats(db, [show.id])
    base_data = _serialize_show(show, stats_map)
    
    # Serialize seasons and episodes
    seasons_data = []
    for season in show.seasons:
        season_dict = {c.name: getattr(season, c.name) for c in season.__table__.columns}
        episodes_data = []
        for episode in season.episodes:
            ep_dict = {c.name: getattr(episode, c.name) for c in episode.__table__.columns}
            ep_dict["season_number"] = season.season_number
            episodes_data.append(ep_dict)
            
        # Sort episodes by episode_number
        episodes_data.sort(key=lambda x: x["episode_number"])
        season_dict["episodes"] = episodes_data
        seasons_data.append(season_dict)
        
    # Sort seasons by season_number
    seasons_data.sort(key=lambda x: x["season_number"])
    base_data["seasons"] = seasons_data
    
    return base_data

@router.post("/episodes/{episode_id}/watched")
def toggle_episode_watched(episode_id: int, db: Session = Depends(get_db)):
    """
    Toggles the watched status of a specific episode.
    If marked as watched, it creates an EpisodeWatchLog entry.
    Also recomputes the parent show's status (e.g. reaching 'up_to_date').
    """
    episode = db.query(models.Episode).options(selectinload(models.Episode.season)).filter_by(id=episode_id).first()
    if not episode:
        raise HTTPException(status_code=404, detail="Episode not found")
        
    try:
        episode.is_watched = not episode.is_watched
        if episode.is_watched:
            episode.watched_count += 1
            episode.last_watched_at = datetime.utcnow()
            
            # Log it
            log = models.EpisodeWatchLog(
                episode_id=episode.id,
                watched_at=datetime.utcnow(),
                source='app'
            )
            db.add(log)
            
        db.commit()
        
        show_id = episode.season.show_id
        _update_show_status(show_id, db)
        show = db.query(models.Show).filter_by(id=show_id).first()
        return {"status": "success", "is_watched": episode.is_watched, "show_status": show.status if show else None}
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Database error occurred while updating episode watch status")

@router.post("/shows/{show_id}/seasons/{season_id}/watched")
def toggle_season_watched(show_id: int, season_id: int, db: Session = Depends(get_db)):
    """
    Batch toggles the watched status for an entire season.
    Creates an EpisodeWatchLog entry for every episode being marked watched.
    """
    season = db.query(models.Season).filter_by(id=season_id, show_id=show_id).first()
    if not season:
        raise HTTPException(status_code=404, detail="Season not found")
        
    episodes = db.query(models.Episode).filter_by(season_id=season_id).all()
    if not episodes:
        raise HTTPException(status_code=404, detail="No episodes in season")
    
    try:
        all_watched = all(ep.is_watched for ep in episodes)
        now = datetime.utcnow()
        for ep in episodes:
            if ep.is_watched == all_watched: # if all_watched, set to false. if not all_watched, set to true.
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
        raise HTTPException(status_code=500, detail="Database error occurred while updating season watch status")

@router.post("/shows/{id}/favorite")
def toggle_show_favorite(id: int, db: Session = Depends(get_db)):
    show = db.query(models.Show).filter(models.Show.id == id).first()
    if not show:
        raise HTTPException(status_code=404, detail="Show not found")
        
    try:
        show.is_favorite = not show.is_favorite
        db.commit()
        return {"status": "success", "is_favorite": show.is_favorite}
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Database error occurred while updating show favorite status")

# We'll leave rewatch for later since it involves inserting a specific log entry and maybe we don't need it right now or we can implement it simply.
