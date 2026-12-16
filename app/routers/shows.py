"""
Provides endpoints for retrieving and interacting with TV shows in the user's library.
Includes nested resource fetching (seasons/episodes) and tracking interactions (watching/favoriting).
Does not handle fetching metadata from TMDB directly — see library.py.
"""
from fastapi import APIRouter, Depends, Query, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.db import models
from app import schemas
from app.schemas import ShowResponse, ShowDetailResponse, WatchActionRequest, RatingRequest, CommentRequest, ShowStatusRequest
from app.services import shows_service
from app.services.library_service import background_sync

router = APIRouter(prefix="/shows", tags=["shows"])
episodes_router = APIRouter(prefix="/episodes", tags=["episodes"])

# Saves a personal text review for a specific show
@router.post("/{id}/comment")
def add_show_comment(id: int, payload: CommentRequest, db: Session = Depends(get_db)):
    res = shows_service.add_show_comment(db, id, payload.comment)
    if not res:
        raise HTTPException(status_code=404, detail="Show not found")
    return res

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


@router.get("/dashboard", response_model=schemas.DashboardShowsResponse)
def get_dashboard_shows(db: Session = Depends(get_db)):
    return shows_service.get_dashboard_shows(db)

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
    res = shows_service.toggle_episode_watched(db, id, action)
    if not res:
        raise HTTPException(status_code=404, detail="Episode not found")
    return res

@episodes_router.post("/{id}/rating")
def rate_episode(id: int, payload: RatingRequest, db: Session = Depends(get_db)):
    """
    Submits a user rating (1-5) for an episode.
    """
    res = shows_service.rate_episode(db, id, payload.rating)
    if not res:
        raise HTTPException(status_code=404, detail="Episode not found")
    return res

# Toggles watch status for all episodes in a specific season
@router.post("/{id}/seasons/{season_id}/watched")
def toggle_season_watched(id: int, season_id: int, payload: WatchActionRequest = None, db: Session = Depends(get_db)):
    """
    Batch toggles the watched status for an entire season.
    """
    action = payload.action if payload else None
    res = shows_service.toggle_season_watched(db, id, season_id, action)
    if not res:
        raise HTTPException(status_code=404, detail="Season not found")
    if "error" in res:
        raise HTTPException(status_code=404, detail=res["error"])
    return res

# Toggles the favorite status of a show
# Marks an episode and every aired, unwatched episode before it as watched ("watched up to here")
@router.post("/{id}/episodes/{episode_id}/watch-up-to")
def watch_up_to_episode(id: int, episode_id: int, db: Session = Depends(get_db)):
    res = shows_service.watch_up_to_episode(db, id, episode_id)
    if res is None:
        raise HTTPException(status_code=404, detail="Episode not found in this show")
    return res


@router.post("/{id}/favorite")
def toggle_show_favorite(id: int, db: Session = Depends(get_db)):
    res = shows_service.toggle_show_favorite(db, id)
    if not res:
        raise HTTPException(status_code=404, detail="Show not found")
    return res

# Soft-deletes a show if watched, hard-deletes if unwatched
@router.delete("/{id}")
def delete_show(id: int, db: Session = Depends(get_db)):
    """
    Soft deletes a show from the user's library by setting is_removed=True.
    """
    res = shows_service.delete_show(db, id)
    if not res:
        raise HTTPException(status_code=404, detail="Show not found")
    return res

# Restores a removed show back to the library
@router.post("/{id}/restore")
def restore_show(id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    res = shows_service.restore_show(db, id)
    if not res:
        raise HTTPException(status_code=404, detail="Show not found")
    
    # Re-pull TMDB metadata in the background. background_sync opens its own db
    # session + async http client: the request-scoped `db` is closed by the time
    # background tasks run. (This used to pass a sync `requests` session into the
    # async sync function, so the re-sync always failed silently.)
    background_tasks.add_task(background_sync, "tv", id)

    return res
