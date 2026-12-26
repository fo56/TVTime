"""
Provides the read-only dashboard endpoint for the recently watched strip.
Library totals come from routers/stats.py (GET /api/stats).
Does not handle detailed show/movie listing — see library.py.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

# Returns the most recently watched shows and movies (one entry per title) for the dashboard
@router.get("/recent")
def get_recently_watched(
    limit: int = Query(dashboard_service.DEFAULT_RECENT_LIMIT, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_recently_watched(db, limit)
