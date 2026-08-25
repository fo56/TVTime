"""
Handles search and ingestion for the TVTime library.
Provides endpoints for searching TMDB and adding items to the local database.
Does not handle retrieving the user's existing library — see shows.py and movies.py.
"""
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.schemas import SearchAddRequest
from app.services import library_service

router = APIRouter(tags=["library"])

# Triggers a background job to sync all missing metadata for the entire library from TMDB
@router.post("/sync-all")
def sync_all_tmdb(background_tasks: BackgroundTasks):
    """
    Triggers a background task to sync all active movies and shows.
    """
    background_tasks.add_task(library_service.background_sync_all)
    return {"status": "success", "message": "Full sync started in background"}

# Searches TMDB for new shows or movies to add to the library
@router.get("/search")
def search_tmdb(q: str, db: Session = Depends(get_db)):
    """
    Searches TMDB for movies and TV shows matching the query.
    Annotates the results with `in_library` by checking against our local database.
    """
    return library_service.search_tmdb_logic(q, db)

# Adds a new show or movie from TMDB to the local library
@router.post("/add")
def add_to_library(req: SearchAddRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """
    Creates an entry for a movie or show in the local database.
    Kicks off a background task to fetch the full metadata from TMDB.
    """
    return library_service.add_to_library_logic(req, background_tasks, db)

# Triggers a background job to retry fetching metadata for titles that previously failed
@router.post("/refresh-failed")
async def refresh_failed(db: Session = Depends(get_db)):
    """
    Finds items stuck in the 'Loading...' state (e.g., if a previous sync failed)
    and synchronously attempts to re-sync them from TMDB.
    Returns any failures directly to the caller.
    """
    return await library_service.refresh_failed_logic(db)
