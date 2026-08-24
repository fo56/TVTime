"""
Provides endpoints for retrieving and interacting with TV shows in the user's library.
Includes nested resource fetching (seasons/episodes) and tracking interactions (watching/favoriting).
Does not handle fetching metadata from TMDB directly — see library.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.schemas import ShowResponse, ShowDetailResponse, WatchActionRequest
from app.services import shows_service

router = APIRouter(prefix="/shows", tags=["shows"])
episodes_router = APIRouter(prefix="/episodes", tags=["episodes"])

@router.get("", response_model=List[ShowResponse])
def get_shows(
    skip: int = 0,
    limit: int = Query(1000, le=5000),
    db: Session = Depends(get_db)
):
    return shows_service.get_shows(db, skip, limit)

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

@router.post("/{id}/favorite")
def toggle_show_favorite(id: int, db: Session = Depends(get_db)):
    try:
        res = shows_service.toggle_show_favorite(db, id)
        if not res:
            raise HTTPException(status_code=404, detail="Show not found")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail="Database error occurred while updating show favorite status")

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

