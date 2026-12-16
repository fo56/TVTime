"""
Builds the yearly / monthly watch recaps behind the /recap page.

Everything is computed from the watch logs (episode_watch_log, movie_watch_log),
the source of truth for watch history: each log row is one sitting, so rewatches
count every time. Times are bucketed in the viewer's time zone (passed in by the
browser) so a 1 a.m. episode lands in the right day and month.

Excluded, to match the dashboard stats: specials (season 0 / is_special) and
titles removed from the library. Watch time uses runtimes from TMDB (minutes);
titles never synced have no runtime, so they count as 0 minutes and are
reported in `missing_runtime` so the UI can say the total is incomplete.

Does not handle all-time stats (routers/stats.py) or the dashboard grids
(dashboard_service.py).
"""
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import case, distinct, extract, func, text
from sqlalchemy.orm import Session

from app.db import models

DEFAULT_TIMEZONE = "UTC"
MONTHS_IN_YEAR = 12


# Old IANA names that browsers still report (Chromium says "Asia/Calcutta" for
# India) but that some Postgres builds don't ship, mapped to their current names.
# Without this the recap silently falls back to UTC for those users.
LEGACY_TIMEZONES = {
    "Asia/Calcutta": "Asia/Kolkata",
    "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Asia/Katmandu": "Asia/Kathmandu",
    "Asia/Rangoon": "Asia/Yangon",
    "Asia/Dacca": "Asia/Dhaka",
    "Asia/Thimbu": "Asia/Thimphu",
    "Asia/Ulan_Bator": "Asia/Ulaanbaatar",
    "Asia/Macao": "Asia/Macau",
    "Asia/Chongqing": "Asia/Shanghai",
    "Asia/Chungking": "Asia/Shanghai",
    "Asia/Harbin": "Asia/Shanghai",
    "Asia/Istanbul": "Europe/Istanbul",
    "Europe/Kiev": "Europe/Kyiv",
    "Europe/Uzhgorod": "Europe/Kyiv",
    "Europe/Zaporozhye": "Europe/Kyiv",
    "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
    "America/Indianapolis": "America/Indiana/Indianapolis",
    "America/Louisville": "America/Kentucky/Louisville",
    "America/Godthab": "America/Nuuk",
    "Atlantic/Faeroe": "Atlantic/Faroe",
    "Pacific/Truk": "Pacific/Chuuk",
    "Pacific/Ponape": "Pacific/Pohnpei",
    "Pacific/Enderbury": "Pacific/Kanton",
    "Africa/Asmera": "Africa/Asmara",
}


def resolve_timezone(db: Session, tz: Optional[str]) -> str:
    """
    Returns `tz` if Postgres knows it (IANA name like "Asia/Kolkata"); else its
    current name if it's a known legacy alias Postgres does know; else UTC.
    Checked against Postgres itself because that's where the conversion runs,
    and it keeps arbitrary strings out of the time zone function.
    """
    if not tz:
        return DEFAULT_TIMEZONE
    for candidate in (tz, LEGACY_TIMEZONES.get(tz)):
        if candidate and db.execute(
            text("SELECT 1 FROM pg_timezone_names WHERE name = :tz"), {"tz": candidate}
        ).first():
            return candidate
    return DEFAULT_TIMEZONE


def _local(column, tz: str):
    """A timestamptz column converted to the viewer's local wall-clock time."""
    return func.timezone(tz, column)


# ---- base queries: one row per watch-log entry, already filtered -------------

def _episode_watches(db: Session, tz: str, start: datetime, end: datetime, *columns):
    """Episode watch-log rows in [start, end) local time, non-special, show not removed."""
    local_time = _local(models.EpisodeWatchLog.watched_at, tz)
    return db.query(*columns) \
        .select_from(models.EpisodeWatchLog) \
        .join(models.Episode, models.EpisodeWatchLog.episode_id == models.Episode.id) \
        .join(models.Season, models.Episode.season_id == models.Season.id) \
        .join(models.Show, models.Season.show_id == models.Show.id) \
        .filter(
            models.Show.is_removed == False,
            models.Episode.is_special == False,
            models.Season.is_specials == False,
            models.Season.season_number != 0,
            local_time >= start,
            local_time < end,
        )


def _movie_watches(db: Session, tz: str, start: datetime, end: datetime, *columns):
    """Movie watch-log rows in [start, end) local time, movie not removed."""
    local_time = _local(models.MovieWatchLog.watched_at, tz)
    return db.query(*columns) \
        .select_from(models.MovieWatchLog) \
        .join(models.Movie, models.MovieWatchLog.movie_id == models.Movie.id) \
        .filter(models.Movie.is_removed == False, local_time >= start, local_time < end)


# ---- building blocks ----------------------------------------------------------

def _totals(db: Session, tz: str, start: datetime, end: datetime) -> Dict[str, int]:
    """Headline numbers for a period. Minutes are runtime per sitting (rewatches included)."""
    ep = _episode_watches(
        db, tz, start, end,
        func.count(models.EpisodeWatchLog.id),
        func.coalesce(func.sum(models.Episode.runtime), 0),
        func.count(distinct(models.Season.show_id)),
        func.sum(case((models.EpisodeWatchLog.is_rewatch == True, 1), else_=0)),
        func.sum(case((models.Episode.runtime == None, 1), else_=0)),
    ).one()
    mv = _movie_watches(
        db, tz, start, end,
        func.count(models.MovieWatchLog.id),
        func.coalesce(func.sum(models.Movie.runtime), 0),
        func.count(distinct(models.MovieWatchLog.movie_id)),
        func.sum(case((models.MovieWatchLog.is_rewatch == True, 1), else_=0)),
        func.sum(case((models.Movie.runtime == None, 1), else_=0)),
    ).one()
    episodes, episode_minutes, shows, episode_rewatches, episodes_no_runtime = ep
    movies, movie_minutes, distinct_movies, movie_rewatches, movies_no_runtime = mv
    return {
        "episodes": episodes,
        "movies": movies,
        "shows": shows,
        "distinct_movies": distinct_movies,
        "episode_minutes": int(episode_minutes),
        "movie_minutes": int(movie_minutes),
        "minutes": int(episode_minutes) + int(movie_minutes),
        "rewatches": int(episode_rewatches or 0) + int(movie_rewatches or 0),
        "missing_runtime": int(episodes_no_runtime or 0) + int(movies_no_runtime or 0),
    }


def _month_titles(db: Session, tz: str, start: datetime, end: datetime) -> List[Dict[str, Any]]:
    """
    Everything watched in the period, as a poster wall grouped by month: one
    entry per title per month it was watched in (a show watched across three
    months appears in all three), ordered by its first watch that month.

    Returns [{month, titles: [{type, id, title, poster_path, episodes,
    watches, first_watched_at}]}] for months with any watches only, oldest
    month first. `episodes` is the show's episode sittings that month (0 for
    movies); `watches` is sittings of any kind, so a rewatched movie shows 2.
    """
    ep_local = _local(models.EpisodeWatchLog.watched_at, tz)
    ep_month = extract("month", ep_local).label("month")
    show_rows = _episode_watches(
        db, tz, start, end,
        ep_month, models.Show.id, models.Show.title, models.Show.poster_path,
        func.count(models.EpisodeWatchLog.id), func.min(ep_local),
    ).group_by(ep_month, models.Show.id).all()

    mv_local = _local(models.MovieWatchLog.watched_at, tz)
    mv_month = extract("month", mv_local).label("month")
    movie_rows = _movie_watches(
        db, tz, start, end,
        mv_month, models.Movie.id, models.Movie.title, models.Movie.poster_path,
        func.count(models.MovieWatchLog.id), func.min(mv_local),
    ).group_by(mv_month, models.Movie.id).all()

    months: Dict[int, List[Dict[str, Any]]] = {}
    for kind, rows in (("show", show_rows), ("movie", movie_rows)):
        for month, item_id, title, poster_path, count, first in rows:
            months.setdefault(int(month), []).append({
                "type": kind,
                "id": item_id,
                "title": title,
                "poster_path": poster_path,
                "episodes": count if kind == "show" else 0,
                "watches": count,
                # Local wall-clock time, no offset: only used for ordering and display
                "first_watched_at": first.isoformat() if first else None,
            })
    return [
        {"month": month, "titles": sorted(titles, key=lambda t: (t["first_watched_at"] or "", t["title"]))}
        for month, titles in sorted(months.items())
    ]


def _period_summary(db: Session, tz: str, start: datetime, end: datetime) -> Dict[str, Any]:
    """Totals + the month-by-month poster wall for any period; shared by the year and month views."""
    return {
        "totals": _totals(db, tz, start, end),
        "poster_months": _month_titles(db, tz, start, end),
    }


def _year_bounds(year: int):
    return datetime(year, 1, 1), datetime(year + 1, 1, 1)


def _month_bounds(year: int, month: int):
    end = datetime(year + 1, 1, 1) if month == MONTHS_IN_YEAR else datetime(year, month + 1, 1)
    return datetime(year, month, 1), end


# ---- public API -----------------------------------------------------------------

def get_years(db: Session, tz: str) -> List[Dict[str, int]]:
    """Every year with at least one watch, newest first, with its headline numbers."""
    ep_year = extract("year", _local(models.EpisodeWatchLog.watched_at, tz)).label("year")
    mv_year = extract("year", _local(models.MovieWatchLog.watched_at, tz)).label("year")
    # Unbounded range: the year bucketing does the work here
    lo, hi = datetime(1, 1, 1), datetime(9999, 1, 1)
    years: Dict[int, Dict[str, int]] = {}
    for year, count, minutes in _episode_watches(
        db, tz, lo, hi, ep_year, func.count(models.EpisodeWatchLog.id), func.coalesce(func.sum(models.Episode.runtime), 0)
    ).group_by(ep_year).all():
        years.setdefault(int(year), {"year": int(year), "episodes": 0, "movies": 0, "minutes": 0})
        years[int(year)]["episodes"] = count
        years[int(year)]["minutes"] += int(minutes)
    for year, count, minutes in _movie_watches(
        db, tz, lo, hi, mv_year, func.count(models.MovieWatchLog.id), func.coalesce(func.sum(models.Movie.runtime), 0)
    ).group_by(mv_year).all():
        years.setdefault(int(year), {"year": int(year), "episodes": 0, "movies": 0, "minutes": 0})
        years[int(year)]["movies"] = count
        years[int(year)]["minutes"] += int(minutes)
    return sorted(years.values(), key=lambda y: y["year"], reverse=True)


def get_year_recap(db: Session, tz: str, year: int) -> Dict[str, Any]:
    """
    The year's totals and poster wall, plus all 12 months (empty months included,
    so the chart always has 12 columns) with their own counts and minutes.
    """
    start, end = _year_bounds(year)
    months = {m: {"month": m, "episodes": 0, "movies": 0, "episode_minutes": 0, "movie_minutes": 0}
              for m in range(1, MONTHS_IN_YEAR + 1)}

    ep_month = extract("month", _local(models.EpisodeWatchLog.watched_at, tz)).label("month")
    for month, count, minutes in _episode_watches(
        db, tz, start, end, ep_month, func.count(models.EpisodeWatchLog.id), func.coalesce(func.sum(models.Episode.runtime), 0)
    ).group_by(ep_month).all():
        months[int(month)]["episodes"] = count
        months[int(month)]["episode_minutes"] = int(minutes)

    mv_month = extract("month", _local(models.MovieWatchLog.watched_at, tz)).label("month")
    for month, count, minutes in _movie_watches(
        db, tz, start, end, mv_month, func.count(models.MovieWatchLog.id), func.coalesce(func.sum(models.Movie.runtime), 0)
    ).group_by(mv_month).all():
        months[int(month)]["movies"] = count
        months[int(month)]["movie_minutes"] = int(minutes)

    return {"year": year, "timezone": tz, "months": list(months.values()), **_period_summary(db, tz, start, end)}


def get_month_recap(db: Session, tz: str, year: int, month: int) -> Dict[str, Any]:
    """One month's totals and poster wall (a single entry in poster_months, or none)."""
    start, end = _month_bounds(year, month)
    return {"year": year, "month": month, "timezone": tz, **_period_summary(db, tz, start, end)}
