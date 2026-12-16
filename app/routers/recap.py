"""
Read-only endpoints for the yearly / monthly watch recaps (/recap page).
All the logic lives in services/recap_service.py; these routes only validate
input and pick the time zone. Does not handle all-time stats — see stats.py.
"""
from typing import Optional

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.services import recap_service

router = APIRouter(prefix="/recap", tags=["recap"])

# IANA time zone from the browser (e.g. "Asia/Kolkata"); unknown values fall back to UTC
TZ_QUERY = Query(None, max_length=64, description="IANA time zone used to bucket watches into days/months")
YEAR_PATH = Path(..., ge=1900, le=2999)


# Lists every year that has watch history, newest first, with headline numbers
@router.get("/years")
def get_recap_years(tz: Optional[str] = TZ_QUERY, db: Session = Depends(get_db)):
    return recap_service.get_years(db, recap_service.resolve_timezone(db, tz))


# Returns one year's totals, month-by-month breakdown and posters of everything watched, by month
@router.get("/{year}")
def get_year_recap(year: int = YEAR_PATH, tz: Optional[str] = TZ_QUERY, db: Session = Depends(get_db)):
    return recap_service.get_year_recap(db, recap_service.resolve_timezone(db, tz), year)


# Returns one month's totals and posters of everything watched
@router.get("/{year}/{month}")
def get_month_recap(
    year: int = YEAR_PATH,
    month: int = Path(..., ge=1, le=12),
    tz: Optional[str] = TZ_QUERY,
    db: Session = Depends(get_db),
):
    return recap_service.get_month_recap(db, recap_service.resolve_timezone(db, tz), year, month)
