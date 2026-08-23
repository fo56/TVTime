"""
Handles the monolithic import of user library data from TVTime GDPR/JSON exports into the local 16-table schema.
Does not handle schema migrations or database resets — see alembic and reset_db.py.
"""
import json
import os
import pandas as pd
from datetime import datetime, timezone
from dateutil.parser import parse as parse_date
from sqlalchemy.dialects.postgresql import insert
from app.db.database import SessionLocal
from app.db.models import (
    Show, Season, Episode, Movie, List, ListItem, 
    EpisodeWatchLog, MovieWatchLog, EpisodeRating, MovieRating, Comment
)

def safe_date(date_str):
    """
    Parses a string into a datetime object, suppressing exceptions.
    Returns None if the string is empty or unparseable.
    """
    if not date_str: return None
    try: return parse_date(date_str)
    except Exception: return None

def safe_int(val):
    """
    Parses a value into an integer, suppressing exceptions.
    Returns None if the value is unparseable.
    """
    try: return int(val)
    except: return None

def import_movies(db):
    """
    Parses tvtime-movies-*.json to insert movies into the database.
    
    Side effects:
    - Commits inside this function — caller should not commit again for movies.
    - Also writes to movie_watch_log to infer historical watches based on rewatch_count.
    """
    print("Importing Movies...")
    movies_path = os.path.join("export", "tvtime-movies-2026-07-13.json")
    if not os.path.exists(movies_path):
        print(f"File not found: {movies_path}")
        return
        
    with open(movies_path, 'r', encoding='utf-8') as f:
        movies_data = json.load(f)
        
    for md in movies_data:
        m_id = md.get("id", {})
        uuid = md.get("uuid")
        
        try:
            # is_watched is technically a derived/cached field on the Movie model in the new schema,
            # but we seed it here directly from the export JSON. The true source of truth is movie_watch_log.
            movie = Movie(
                uuid=uuid,
                tvdb_id=m_id.get("tvdb"),
                imdb_id=m_id.get("imdb"),
                title=md.get("title"),
                year=md.get("year"),
                is_watched=md.get("is_watched", False),
                is_favorite=md.get("is_favorite", False),
                created_at=safe_date(md.get("created_at"))
            )
            db.add(movie)
            db.flush() # Flush to get movie.id for the watch logs
            
            if md.get("is_watched"):
                # We reconstruct the historical movie_watch_log based on the scalar rewatch_count from the JSON.
                # This ensures our normalized watch_log tables are populated correctly without needing the CSVs.
                count = md.get("rewatch_count", 0) + 1
                watched_at = safe_date(md.get("watched_at")) or safe_date(md.get("created_at"))
                for i in range(count):
                    wl = MovieWatchLog(
                        movie_id=movie.id,
                        watched_at=watched_at,
                        is_rewatch=(i > 0),
                        is_backfilled=True,
                        source="json_export",
                        raw_key=f"export-movie-{uuid}-{i}"
                    )
                    db.add(wl)
        except Exception as e:
            print(f"Skipping movie {md.get('title') or uuid} due to error: {e}")
            db.rollback() # Rollback the current transaction segment
            continue
    db.commit()
    print("Movies imported.")

def import_shows(db):
    """
    Parses tvtime-series-*.json to insert the full Show -> Season -> Episode hierarchy.
    
    Side effects:
    - Commits inside this function — caller should not commit again for shows.
    - Also writes to episode_watch_log to infer historical watches based on watched_count.
    """
    print("Importing Shows...")
    shows_path = os.path.join("export", "tvtime-series-2026-07-13.json")
    if not os.path.exists(shows_path):
        print(f"File not found: {shows_path}")
        return
        
    with open(shows_path, 'r', encoding='utf-8') as f:
        shows_data = json.load(f)
        
    for sd in shows_data:
        s_id = sd.get("id", {})
        uuid = sd.get("uuid")
        
        try:
            status_raw = sd.get("status", "unknown")
            # Map TVTime's status strings to our DB constraint strictly
            status_map = {
                "continuing": "continuing",
                "up_to_date": "up_to_date",
                "stopped": "stopped",
                "not_started_yet": "not_started_yet",
                "watch_later": "watch_later"
            }
            status = status_map.get(status_raw, "not_started_yet")
            
            show = Show(
                uuid=uuid,
                tvdb_id=s_id.get("tvdb"),
                imdb_id=s_id.get("imdb"),
                title=sd.get("title"),
                status=status,
                is_favorite=sd.get("is_favorite", False),
                created_at=safe_date(sd.get("created_at"))
            )
            db.add(show)
            db.flush()
        except Exception as e:
            print(f"Skipping show {sd.get('title') or uuid} due to error: {e}")
            db.rollback()
            continue
        
        for s_data in sd.get("seasons", []):
            season_num = s_data.get("number")
            season = Season(
                show_id=show.id,
                season_number=season_num,
                is_specials=(season_num == 0)
            )
            db.add(season)
            db.flush()
            
            seen_eps = {}
            for ep_data in s_data.get("episodes", []):
                ep_number = ep_data.get("number")
                if ep_number in seen_eps:
                    episode = seen_eps[ep_number]
                    if ep_data.get("is_watched") and not episode.is_watched:
                        episode.is_watched = True
                        db.flush()
                        # Only insert watch log if the duplicate has the watch info but the original didn't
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
                                raw_key=f"export-ep-{e_id.get('tvdb')}-{i}"
                            )
                            db.add(wl)
                    continue
                    
                e_id = ep_data.get("id", {})
                
                # is_watched and watched_count are cached fields on Episode.
                # Seeded here, but real source of truth is episode_watch_log.
                episode = Episode(
                    season_id=season.id,
                    tvdb_id=e_id.get("tvdb"),
                    episode_number=ep_number,
                    name=ep_data.get("name"),
                    is_special=ep_data.get("special", False),
                    is_watched=ep_data.get("is_watched", False)
                )
                db.add(episode)
                db.flush()
                seen_eps[ep_number] = episode
                
                if ep_data.get("is_watched"):
                    # Generate the watch log records directly from the episode watched_count.
                    count = ep_data.get("watched_count", 1)
                    watched_at = safe_date(ep_data.get("watched_at"))
                    for i in range(count):
                        wl = EpisodeWatchLog(
                            episode_id=episode.id,
                            watched_at=watched_at,
                            is_rewatch=(i > 0),
                            is_backfilled=True,
                            source="json_export",
                            raw_key=f"export-ep-{e_id.get('tvdb')}-{i}"
                        )
                        db.add(wl)
    db.commit()
    print("Shows imported.")

def import_lists(db):
    """
    Parses tvtime-lists-*.json to insert custom user lists and their list_items.
    
    Side effects:
    - Commits inside this function — caller should not commit again for lists.
    - Looks up existing Movie/Show records to properly link foreign keys.
    """
    print("Importing Lists...")
    lists_path = os.path.join("export", "tvtime-lists-2026-07-13.json")
    if not os.path.exists(lists_path):
        print(f"File not found: {lists_path}")
        return
        
    with open(lists_path, 'r', encoding='utf-8') as f:
        lists_data = json.load(f)
        
    for ld in lists_data:
        lst = List(
            tv_time_list_id=ld.get("id"),
            name=ld.get("name"),
            description=ld.get("description"),
            is_public=ld.get("is_public", False),
            created_at=safe_date(ld.get("created_at"))
        )
        db.add(lst)
        db.flush()
        
        for item in ld.get("items", []):
            item_type = item.get("type")
            ext_title = item.get("name")
            custom_order = item.get("custom_order", 0)
            
            movie_id, show_id = None, None
            tv_time_uuid = item.get("uuid")
            
            # Map foreign keys by querying the DB.
            # If the item wasn't tracked in the library export, we still insert it as an orphaned list item
            # via external_title and the fallback uuid.
            if item_type == "movie":
                movie = db.query(Movie).filter_by(uuid=item.get("uuid")).first()
                if movie: movie_id = movie.id
            elif item_type == "series":
                item_type = "show"
                tvdb_id = item.get("tvdb_id")
                # Generate a dummy UUID for the list item if not provided in the export,
                # to satisfy the non-null constraint on list_items.tv_time_uuid
                import uuid
                tv_time_uuid = str(uuid.uuid4())
                
                show = db.query(Show).filter_by(tvdb_id=tvdb_id).first()
                if show: show_id = show.id
                
            li = ListItem(
                list_id=lst.id,
                item_type=item_type,
                tv_time_uuid=tv_time_uuid,
                external_title=ext_title,
                show_id=show_id,
                movie_id=movie_id,
                custom_order=custom_order
            )
            db.add(li)
    db.commit()
    print("Lists imported.")

def import_ratings(db):
    """
    Parses ratings-3-prod-episode_votes.csv to insert 5-star ratings for episodes.
    
    Side effects:
    - Commits inside this function — caller should not commit again for ratings.
    """
    print("Importing Ratings from GDPR CSVs...")
    gdpr_dir = "gdpr"
    
    ep_ratings_path = os.path.join(gdpr_dir, "ratings-3-prod-episode_votes.csv")
    if os.path.exists(ep_ratings_path):
        df = pd.read_csv(ep_ratings_path)
        for _, row in df.iterrows():
            tvdb_ep_id = safe_int(row.get('episode_id'))
            vote_key = str(row.get('vote_key'))
            
            # vote_key is formatted like 'some-prefix-5', where the last segment is the 1-5 rating
            if pd.isna(vote_key) or vote_key == "nan": continue
            try: rating_val = int(vote_key.split('-')[-1])
            except: continue
            
            ep = db.query(Episode).filter_by(tvdb_id=tvdb_ep_id).first()
            if ep:
                rating = EpisodeRating(
                    episode_id=ep.id,
                    rating_value=rating_val,
                    voted_at=safe_date(row.get('created_at', None)) or datetime.now(timezone.utc),
                    source_vote_key=vote_key
                )
                db.add(rating)
        db.commit()
        
    print("Ratings imported.")

def main():
    """
    Main orchestrator for wiping and ingesting the full TVTime dataset.
    Dependencies: export/*.json and gdpr/*.csv files must exist in the root dir.
    """
    print("Starting Data Import into 16-Table Schema...")
    db = SessionLocal()
    
    try:
        import_movies(db)
        import_shows(db)
        import_lists(db)
        import_ratings(db)
        print("Data Import Completed Successfully.")
    except Exception as e:
        print(f"Error during import: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    main()
