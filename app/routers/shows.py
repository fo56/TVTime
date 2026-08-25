"""
Provides endpoints for retrieving and interacting with TV shows in the user's library.
Includes nested resource fetching (seasons/episodes) and tracking interactions (watching/favoriting).
Does not handle fetching metadata from TMDB directly — see library.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.schemas import ShowResponse, ShowDetailResponse, WatchActionRequest, RatingRequest, CommentRequest, ShowStatusRequest
from app.services import shows_service

router = APIRouter(prefix="/shows", tags=["shows"])
episodes_router = APIRouter(prefix="/episodes", tags=["episodes"])

# Saves a personal text review for a specific show
@router.post("/{id}/comment")
def add_show_comment(id: int, payload: CommentRequest, db: Session = Depends(get_db)):
    try:
        res = shows_service.add_show_comment(db, id, payload.comment)
        if not res:
            raise HTTPException(status_code=404, detail="Show not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while adding comment")

# Updates the tracking status (e.g. continuing, stopped) of a show
@router.post("/{id}/status")
def set_show_status(id: int, payload: ShowStatusRequest, db: Session = Depends(get_db)):
    try:
        res = shows_service.set_show_status(db, id, payload.status)
        if not res:
            raise HTTPException(status_code=404, detail="Show not found")
        return res
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while setting status")


# Returns all tracked shows in the user's library
@router.get("", response_model=List[ShowResponse])
def get_shows(
    skip: int = 0,
    limit: int = Query(1000, le=5000),
    db: Session = Depends(get_db)
):
    return shows_service.get_shows(db, skip, limit)

# Returns detailed metadata, seasons, and episodes for a single show
@router.get("/{id}", response_model=ShowDetailResponse)
def get_show_detail(id: int, db: Session = Depends(get_db)):
    data = shows_service.get_show_detail(db, id)
    if not data:
        raise HTTPException(status_code=404, detail="Show not found")
    return data

@episodes_router.post("/{id}/watched")
def toggle_episode_watched(id: int, payload: WatchActionRequest = None, db: Session = Depends(get_db)):
    """
    Toggles the watched status of a specific episode, or explicitly marks unwatch/rewatch.
    """
    action = payload.action if payload else None
    try:
        res = shows_service.toggle_episode_watched(db, id, action)
        if not res:
            raise HTTPException(status_code=404, detail="Episode not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating episode watch status")

@episodes_router.post("/{id}/rating")
def rate_episode(id: int, payload: RatingRequest, db: Session = Depends(get_db)):
    """
    Submits a user rating (1-5) for an episode.
    """
    try:
        res = shows_service.rate_episode(db, id, payload.rating)
        if not res:
            raise HTTPException(status_code=404, detail="Episode not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating episode rating")

# Toggles watch status for all episodes in a specific season
@router.post("/{id}/seasons/{season_id}/watched")
def toggle_season_watched(id: int, season_id: int, db: Session = Depends(get_db)):
    """
    Batch toggles the watched status for an entire season.
    """
    try:
        res = shows_service.toggle_season_watched(db, id, season_id)
        if not res:
            raise HTTPException(status_code=404, detail="Season not found")
        if "error" in res:
            raise HTTPException(status_code=404, detail=res["error"])
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating season watch status")

# Toggles the favorite status of a show
@router.post("/{id}/favorite")
def toggle_show_favorite(id: int, db: Session = Depends(get_db)):
    try:
        res = shows_service.toggle_show_favorite(db, id)
        if not res:
            raise HTTPException(status_code=404, detail="Show not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating show favorite status")

# Soft-deletes a show if watched, hard-deletes if unwatched
@router.delete("/{id}")
def delete_show(id: int, db: Session = Depends(get_db)):
    """
    Soft deletes a show from the user's library by setting is_removed=True.
    """
    try:
        res = shows_service.delete_show(db, id)
        if not res:
            raise HTTPException(status_code=404, detail="Show not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while deleting show")

