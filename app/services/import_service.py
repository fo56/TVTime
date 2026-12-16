"""
Core logic for importing library data from external sources.
Handles TVTime GDPR ZIP archives and native JSON backups.
Responsible for parsing data, mapping legacy statuses to native schemas, and writing to the database.
Does not handle FastAPI route ingestion — see routers/export.py.
"""

import json
import zipfile
import io
import csv
from datetime import datetime, timezone
import uuid
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.db.models import (
    Show, Season, Episode, Movie, List, ListItem, 
    EpisodeWatchLog, MovieWatchLog, EpisodeRating, MovieRating
)

def safe_date(date_str):
    from dateutil.parser import parse as parse_date
    if not date_str: return None
    try: return parse_date(date_str)
    except Exception: return None

def safe_int(val):
    try: return int(val)
    except: return None

def import_movies(db: Session, movies_data: list):
    print(f"Importing {len(movies_data)} legacy movies...")
    for md in movies_data:
        m_id = md.get("id", {})
        m_uuid = md.get("uuid")
        
        try:
            is_watched = md.get("is_watched", False)
            movie = Movie(
                uuid=m_uuid,
                tvdb_id=m_id.get("tvdb"),
                imdb_id=m_id.get("imdb"),
                title=md.get("title"),
                year=md.get("year"),
                is_watched=is_watched,
                is_favorite=md.get("is_favorite", False),
                created_at=safe_date(md.get("created_at")),
                watched_count=(md.get("rewatch_count", 0) + 1) if is_watched else 0,
                last_watched_at=(safe_date(md.get("watched_at")) or safe_date(md.get("created_at"))) if is_watched else None
            )
            db.merge(movie)
            db.flush()
            
            if md.get("is_watched"):
                count = md.get("rewatch_count", 0) + 1
                watched_at = safe_date(md.get("watched_at")) or safe_date(md.get("created_at"))
                for i in range(count):
                    merged_movie = db.query(Movie).filter_by(uuid=m_uuid).first()
                    if merged_movie:
                        wl = MovieWatchLog(
                            movie_id=merged_movie.id,
                            watched_at=watched_at,
                            is_rewatch=(i > 0),
                            is_backfilled=True,
                            source="json_export",
                            raw_key=f"export-movie-{m_uuid}-{i}"
                        )
                        db.merge(wl)
        except Exception as e:
            print(f"Skipping movie {md.get('title') or m_uuid} due to error: {e}")
            continue
    db.commit()

def import_shows(db: Session, shows_data: list):
    print(f"Importing {len(shows_data)} legacy shows... This imports all seasons and episodes, so it may take a while.")
    for sd in shows_data:
        s_id = sd.get("id", {})
        s_uuid = sd.get("uuid")
        
        try:
            status_raw = sd.get("status", "unknown")
            status_map = {
                "continuing": "continuing",
                "up_to_date": "up_to_date",
                "stopped": "stopped",
                "not_started_yet": "not_started_yet",
                "watch_later": "not_started_yet" # Fallback mapping
            }
            status = status_map.get(status_raw, "not_started_yet")
            
            show = Show(
                uuid=s_uuid,
                tvdb_id=s_id.get("tvdb"),
                imdb_id=s_id.get("imdb"),
                title=sd.get("title"),
                status=status,
                is_favorite=sd.get("is_favorite", False),
                created_at=safe_date(sd.get("created_at"))
            )
            existing_show = db.query(Show).filter_by(uuid=s_uuid).first()
            if existing_show:
                show.id = existing_show.id
            show = db.merge(show)
            db.flush()
        except Exception as e:
            print(f"Skipping show {sd.get('title') or s_uuid} due to error: {e}")
            continue
        
        for s_data in sd.get("seasons", []):
            season_num = s_data.get("number")
            season = Season(
                show_id=show.id,
                season_number=season_num,
                is_specials=(season_num == 0)
            )
            existing_season = db.query(Season).filter_by(show_id=show.id, season_number=season_num).first()
            if existing_season:
                season.id = existing_season.id
            season = db.merge(season)
            db.flush()
            
            seen_eps = {}
            for ep_data in s_data.get("episodes", []):
                ep_number = ep_data.get("number")
                if ep_number in seen_eps:
                    episode = seen_eps[ep_number]
                    if ep_data.get("is_watched") and not episode.is_watched:
                        episode.is_watched = True
                        db.flush()
                        count = ep_data.get("watched_count", 1)
                        watched_at = safe_date(ep_data.get("watched_at"))
                        e_id = ep_data.get("id", {})
                        for i in range(count):
                            wl = EpisodeWatchLog(
                                episode_id=episode.id,
                                watched_at=watched_at,
                                is_rewatch=(i > 0),
                                is_backfilled=True,
                                source="json_export",
                                raw_key=f"export-ep-{s_uuid}-s{season_num}e{ep_number}-{i}"
                            )
                            db.merge(wl)
                    continue
                    
                e_id = ep_data.get("id", {})
                is_watched = ep_data.get("is_watched", False)
                episode = Episode(
                    season_id=season.id,
                    tvdb_id=e_id.get("tvdb"),
                    episode_number=ep_number,
                    name=ep_data.get("name"),
                    is_special=ep_data.get("special", False),
                    is_watched=is_watched,
                    watched_count=ep_data.get("watched_count", 1) if is_watched else 0,
                    last_watched_at=safe_date(ep_data.get("watched_at")) if is_watched else None
                )
                existing_ep = db.query(Episode).filter_by(season_id=season.id, episode_number=ep_number).first()
                if existing_ep:
                    episode.id = existing_ep.id
                episode = db.merge(episode)
                db.flush()
                seen_eps[ep_number] = episode
                
                if ep_data.get("is_watched"):
                    count = ep_data.get("watched_count", 1)
                    watched_at = safe_date(ep_data.get("watched_at"))
                    for i in range(count):
                        wl = EpisodeWatchLog(
                            episode_id=episode.id,
                            watched_at=watched_at,
                            is_rewatch=(i > 0),
                            is_backfilled=True,
                            source="json_export",
                            raw_key=f"export-ep-{s_uuid}-s{season_num}e{ep_number}-{i}"
                        )
                        db.merge(wl)
    db.commit()

def import_lists(db: Session, lists_data: list):
    print(f"Importing {len(lists_data)} legacy lists...")
    for ld in lists_data:
        lst = List(
            tv_time_list_id=ld.get("id"),
            name=ld.get("name"),
            description=ld.get("description"),
            is_public=ld.get("is_public", False),
            created_at=safe_date(ld.get("created_at"))
        )
        existing_lst = db.query(List).filter_by(tv_time_list_id=ld.get("id")).first()
        if existing_lst:
            lst.id = existing_lst.id
        lst = db.merge(lst)
        db.flush()
        
        for item in ld.get("items", []):
            item_type = item.get("type")
            ext_title = item.get("name")
            custom_order = item.get("custom_order", 0)
            
            movie_id, show_id = None, None
            tv_time_uuid = item.get("uuid")
            
            if item_type == "movie":
                movie = db.query(Movie).filter_by(uuid=item.get("uuid")).first()
                if movie: 
                    movie_id = movie.id
                else:
                    new_movie = Movie(
                        uuid=tv_time_uuid,
                        title=ext_title,
                        is_removed=True,
                        is_watched=False
                    )
                    db.add(new_movie)
                    db.flush()
                    movie_id = new_movie.id
            elif item_type == "series":
                item_type = "show"
                tvdb_id = item.get("tvdb_id")
                tv_time_uuid = str(uuid.uuid4())
                
                show = db.query(Show).filter_by(tvdb_id=tvdb_id).first()
                if show: 
                    show_id = show.id
                else:
                    new_show = Show(
                        uuid=tv_time_uuid,
                        tvdb_id=tvdb_id,
                        title=ext_title,
                        status='not_started_yet',
                        is_removed=True
                    )
                    db.add(new_show)
                    db.flush()
                    show_id = new_show.id
                
            li = ListItem(
                list_id=lst.id,
                item_type=item_type,
                tv_time_uuid=tv_time_uuid,
                external_title=ext_title,
                show_id=show_id,
                movie_id=movie_id,
                custom_order=custom_order
            )
            db.merge(li)
    db.commit()

def parse_csv_rows(csv_bytes: bytes) -> list[dict]:
    """
    Parses CSV bytes into a list of {column: value} dicts (all values are strings;
    empty cells are "").
    NOTE: stdlib csv instead of pandas on purpose — this is the only CSV we read,
    and pandas + numpy added ~125 MB to the venv/docker image for it.
    utf-8-sig strips the BOM some exporters put at the start of the file.
    """
    return list(csv.DictReader(io.StringIO(csv_bytes.decode("utf-8-sig"))))

# TV Time's GDPR rating files don't hold a score: vote_key ends in the id of
# one of five wordings (its "stars_wording_scalev2" set), bad → wow. Mapped
# here onto our 1-5 stars. Other ids aren't ratings and are skipped.
# NOTE: alembic b8f2d6e41a07 repeats this table to fix ratings already stored.
TVTIME_VOTE_STARS = {1: 1, 27: 2, 28: 3, 29: 4, 3: 5}


def vote_key_stars(vote_key: str) -> int | None:
    """Stars (1-5) for a TV Time vote_key like "8905680-51462036-28", or None."""
    try:
        return TVTIME_VOTE_STARS.get(int(vote_key.rsplit('-', 1)[-1]))
    except ValueError:
        return None


def _upsert_rating(db: Session, model, owner_field: str, owner_id: int, stars: int, vote_key: str, voted_at):
    """Insert or update one rating keyed by its vote_key, so re-importing is safe."""
    rating = db.query(model).filter_by(source_vote_key=vote_key).first()
    if rating:
        rating.rating_value = stars
        return
    db.add(model(**{owner_field: owner_id}, rating_value=stars, voted_at=voted_at, source_vote_key=vote_key))


def import_ratings_csv(db: Session, rows: list[dict]):
    """
    Imports episode ratings from the GDPR `ratings-3-prod-episode_votes.csv`
    rows, matched to episodes by TVDB id. See TVTIME_VOTE_STARS for the
    scale. Commits at the end.
    """
    print(f"Importing {len(rows)} episode ratings from CSV...")
    for row in rows:
        vote_key = (row.get('vote_key') or "").strip()
        stars = vote_key_stars(vote_key) if vote_key else None
        if stars is None:
            continue
        ep = db.query(Episode).filter_by(tvdb_id=safe_int(row.get('episode_id'))).first()
        if ep:
            voted_at = safe_date(row.get('created_at', None)) or datetime.now(timezone.utc)
            _upsert_rating(db, EpisodeRating, 'episode_id', ep.id, stars, vote_key, voted_at)
    db.commit()


def import_movie_ratings_csv(db: Session, rows: list[dict]):
    """
    Imports movie ratings from the GDPR `ratings-live-votes.csv` rows. Each
    row's uuid is the movie's TV Time uuid (the same one the movies JSON
    export carries). Same scale as episodes. Commits at the end.
    NOTE: `emotions-live-votes.csv` has the same columns but holds emoji
    reactions, not ratings: never read it here.
    """
    print(f"Importing {len(rows)} movie ratings from CSV...")
    for row in rows:
        vote_key = (row.get('vote_key') or "").strip()
        stars = vote_key_stars(vote_key) if vote_key else None
        movie_uuid = (row.get('uuid') or "").strip()
        if stars is None or not movie_uuid:
            continue
        try:
            movie = db.query(Movie).filter_by(uuid=uuid.UUID(movie_uuid)).first()
        except ValueError:
            continue
        if movie:
            voted_at = safe_date(row.get('created_at', None)) or datetime.now(timezone.utc)
            _upsert_rating(db, MovieRating, 'movie_id', movie.id, stars, vote_key, voted_at)
    db.commit()

def handle_tvtime_zip_import(db: Session, zip_bytes: bytes):
    """
    Parses a zip file containing legacy TVTime JSON exports and GDPR CSV files.
    """
    movies_data = []
    shows_data = []
    lists_data = []
    rating_rows = None
    movie_rating_rows = None

    print("Extracting and parsing TVTime GDPR ZIP archive...")

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z:
        for filename in z.namelist():
            if filename.endswith('.json'):
                data = json.loads(z.read(filename))
                # Detect what kind of JSON this is based on filename or content
                if 'movies' in filename.lower() and isinstance(data, list):
                    movies_data = data
                elif 'series' in filename.lower() and isinstance(data, list):
                    shows_data = data
                elif 'lists' in filename.lower() and isinstance(data, list):
                    lists_data = data
            elif filename.endswith('ratings-3-prod-episode_votes.csv'):
                rating_rows = parse_csv_rows(z.read(filename))
            elif filename.endswith('ratings-live-votes.csv'):
                movie_rating_rows = parse_csv_rows(z.read(filename))
                
    if movies_data:
        import_movies(db, movies_data)
    if shows_data:
        import_shows(db, shows_data)
    if lists_data:
        import_lists(db, lists_data)
    if rating_rows is not None:
        import_ratings_csv(db, rating_rows)
    if movie_rating_rows is not None:
        import_movie_ratings_csv(db, movie_rating_rows)
