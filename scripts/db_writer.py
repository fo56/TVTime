from datetime import datetime, timezone
import uuid

from app.db.models import (
    Show, Season, Episode, Movie, List, ListItem, 
    EpisodeWatchLog, MovieWatchLog, EpisodeRating
)

def safe_date(date_str):
    from dateutil.parser import parse as parse_date
    if not date_str: return None
    try: return parse_date(date_str)
    except Exception: return None

def safe_int(val):
    try: return int(val)
    except: return None

def write_movies(db, movies_data):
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
            db.add(movie)
            db.flush()
            
            if md.get("is_watched"):
                count = md.get("rewatch_count", 0) + 1
                watched_at = safe_date(md.get("watched_at")) or safe_date(md.get("created_at"))
                for i in range(count):
                    wl = MovieWatchLog(
                        movie_id=movie.id,
                        watched_at=watched_at,
                        is_rewatch=(i > 0),
                        is_backfilled=True,
                        source="json_export",
                        raw_key=f"export-movie-{m_uuid}-{i}"
                    )
                    db.add(wl)
        except Exception as e:
            print(f"Skipping movie {md.get('title') or m_uuid} due to error: {e}")
            db.rollback()
            continue
    db.commit()

def write_shows(db, shows_data):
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
                "watch_later": "watch_later"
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
            db.add(show)
            db.flush()
        except Exception as e:
            print(f"Skipping show {sd.get('title') or s_uuid} due to error: {e}")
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
                db.add(episode)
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
                            raw_key=f"export-ep-{e_id.get('tvdb')}-{i}"
                        )
                        db.add(wl)
    db.commit()

def write_lists(db, lists_data):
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
            
            if item_type == "movie":
                movie = db.query(Movie).filter_by(uuid=item.get("uuid")).first()
                if movie: movie_id = movie.id
            elif item_type == "series":
                item_type = "show"
                tvdb_id = item.get("tvdb_id")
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

def write_ratings(db, df):
    import pandas as pd
    for _, row in df.iterrows():
        tvdb_ep_id = safe_int(row.get('episode_id'))
        vote_key = str(row.get('vote_key'))
        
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
