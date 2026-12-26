from typing import List, Dict, Any
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import func, case, and_, or_
from sqlalchemy.exc import SQLAlchemyError
from datetime import date, datetime, timezone

from app.db import models
from app.services.activity import latest_activity
from app.services.reviews import reviewed_ids

def _get_show_stats(db: Session, show_ids: List[int]) -> Dict[int, Dict[str, Any]]:
    """
    Computes episode counts and the average rating for a batch of shows.
    Specials (season 0, is_specials or is_special) are excluded entirely, the
    same rule as _is_counted_season. Uses database grouping rather than
    looping over episodes.

    Returns per show: total / watched (every regular episode), aired_total /
    aired_watched (only episodes aired today or earlier, or undated: these
    decide the status), is_rewatched, full_watches and user_rating.

    full_watches = how many times the *whole* show has been watched: the lowest
    watched_count across its episodes. It drives the xN poster badge, so a show
    only gets "x2" once every aired episode has been watched twice. Episodes
    dated in the future are skipped so an announced new season doesn't reset a
    finished rewatch to 0.

    is_rewatched = at least one episode has been watched more than once (highest
    watched_count > 1). It drives the Rewatched filter, which should list a show
    as soon as any episode of it is rewatched, not only after a full rewatch.

    NOTE: the rating average is a separate query. Joining ratings into the
    count query counted an episode once per rating row.
    """
    today = date.today()
    aired_or_undated = or_(models.Episode.air_date == None, models.Episode.air_date <= today)
    counted = and_(
        models.Season.show_id.in_(show_ids),
        models.Season.is_specials == False,
        models.Season.season_number != 0,
        models.Episode.is_special == False,
    )
    stats = db.query(
        models.Season.show_id,
        func.count(models.Episode.id).label("total"),
        func.sum(case((models.Episode.is_watched == True, 1), else_=0)).label("watched"),
        func.sum(case((aired_or_undated, 1), else_=0)).label("aired_total"),
        func.sum(case((and_(aired_or_undated, models.Episode.is_watched == True), 1), else_=0)).label("aired_watched"),
        func.min(case((aired_or_undated, models.Episode.watched_count), else_=None)).label("full_watches"),
        func.max(models.Episode.watched_count).label("max_watches"),
    ).select_from(models.Season).join(models.Episode, models.Season.id == models.Episode.season_id) \
     .filter(counted).group_by(models.Season.show_id).all()

    ratings = dict(db.query(
        models.Season.show_id,
        func.avg(models.EpisodeRating.rating_value),
    ).select_from(models.EpisodeRating).join(models.Episode, models.EpisodeRating.episode_id == models.Episode.id) \
     .join(models.Season, models.Episode.season_id == models.Season.id) \
     .filter(counted).group_by(models.Season.show_id).all())

    return {
        s.show_id: {
            "total": s.total,
            "watched": s.watched or 0,
            "aired_total": s.aired_total or 0,
            "aired_watched": s.aired_watched or 0,
            "is_rewatched": (s.max_watches or 0) > 1,
            "full_watches": s.full_watches or 0,
            "user_rating": float(ratings[s.show_id]) if ratings.get(s.show_id) else None
        } for s in stats
    }

def _serialize_show(show: models.Show, stats_map: Dict[int, Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Converts a Show SQLAlchemy model into a dictionary mapping for Pydantic.
    Injects the dynamically computed watch statistics.
    """
    d = {c.name: getattr(show, c.name) for c in show.__table__.columns}
    d["genres"] = [g.name for g in show.genres] if show.genres else []
    if stats_map:
        d["watched_episode_count"] = stats_map.get(show.id, {}).get("watched", 0)
        d["total_episode_count"] = stats_map.get(show.id, {}).get("total", 0)
        d["is_rewatched"] = stats_map.get(show.id, {}).get("is_rewatched", False)
        d["watched_count"] = stats_map.get(show.id, {}).get("full_watches", 0)
        d["user_rating"] = stats_map.get(show.id, {}).get("user_rating", None)
    return d

# Statuses that follow what you've watched. 'stopped' is the only one a person sets.
AUTO_STATUSES = ('continuing', 'up_to_date', 'not_started_yet', 'not_started')


def _derive_status(stats: Dict[str, Any]) -> str:
    """
    The status a show's watch history implies: up_to_date when every aired
    regular episode is watched (episodes announced for later don't hold it
    back), continuing when some are, not_started_yet when none are.
    """
    if stats.get("aired_total", 0) > 0 and stats.get("aired_watched", 0) >= stats["aired_total"]:
        return 'up_to_date'
    if stats.get("watched", 0) > 0:
        return 'continuing'
    return 'not_started_yet'


def _update_show_status(show_id: int, db: Session):
    """
    Re-evaluates a show's status after a watch change and commits it.
    NOTE: watching an episode of a stopped show resumes it, so this also
    overrides 'stopped' (unlike refresh_show_statuses).
    """
    show = db.query(models.Show).filter_by(id=show_id).first()
    if not show: return

    stats = _get_show_stats(db, [show_id]).get(show_id, {})
    show.status = _derive_status(stats)
    show.updated_at = datetime.now(timezone.utc)
    try:
        db.commit()
    except SQLAlchemyError as e:
        db.rollback()
        print(f"Error updating show status: {e}")


def refresh_show_statuses(db: Session, shows: List[models.Show], stats_map: Dict[int, Dict[str, Any]]) -> None:
    """
    Brings the cached status column up to date for shows read from the db.
    Needed because "aired" moves with the calendar (a new episode airing makes
    an up-to-date show "Watching" again) and older rows were saved under
    rules that counted specials. Stopped shows are left alone. Commits only
    when something changed.
    """
    changed = False
    for show in shows:
        if show.status not in AUTO_STATUSES:
            continue
        status = _derive_status(stats_map.get(show.id, {}))
        if status != show.status:
            show.status = status
            changed = True
    if changed:
        try:
            db.commit()
        except SQLAlchemyError as e:
            db.rollback()
            print(f"Error refreshing show statuses: {e}")

def get_shows(db: Session, skip: int, limit: int) -> List[Dict[str, Any]]:
    shows = db.query(models.Show).filter(
        models.Show.is_removed == False
    ).options(
        selectinload(models.Show.genres)
    ).order_by(models.Show.title).offset(skip).limit(limit).all()
    
    if not shows:
        return []
        
    show_ids = [s.id for s in shows]
    stats_map = _get_show_stats(db, show_ids)
    refresh_show_statuses(db, shows, stats_map)

    # Latest episode watch per show, from the watch log (source of truth), for
    # the "Recent Activity" sort — see app/services/activity.py.
    last_watched = dict(db.query(
        models.Season.show_id, func.max(models.EpisodeWatchLog.watched_at)
    ).join(models.Episode, models.EpisodeWatchLog.episode_id == models.Episode.id)
     .join(models.Season, models.Episode.season_id == models.Season.id)
     .filter(models.Season.show_id.in_(show_ids))
     .group_by(models.Season.show_id).all())

    reviewed = reviewed_ids(db, 'show', show_ids)

    result = []
    for show in shows:
        data = _serialize_show(show, stats_map)
        data["last_activity_at"] = latest_activity(show.created_at, last_watched.get(show.id))
        data["has_review"] = show.id in reviewed
        result.append(data)
    return result

# Shows the user has given up on never appear on the dashboard.
DASHBOARD_STATUSES = ('continuing', 'up_to_date')


def _get_air_date_counts(db: Session, show_ids: List[int]) -> Dict[int, Dict[str, int]]:
    """
    Per show, counts the non-special episodes the dashboard split depends on:
      - dated:             episodes with any air_date (0 = never synced from TMDB)
      - unwatched_aired:   unwatched, air_date today or earlier
      - unwatched_pending: unwatched, air_date in the future or not announced yet

    NOTE: air_date only comes from TMDB sync (imports don't carry it), so a show
    with dated == 0 has no air-date information at all — callers must not read
    its NULL air dates as "upcoming". Specials are excluded because TMDB often
    leaves their air dates empty forever.
    """
    today = date.today()
    not_watched = models.Episode.is_watched == False
    rows = db.query(
        models.Season.show_id,
        func.count(models.Episode.air_date).label("dated"),
        func.sum(case((and_(not_watched, models.Episode.air_date <= today), 1), else_=0)).label("unwatched_aired"),
        func.sum(case((and_(not_watched, or_(models.Episode.air_date == None, models.Episode.air_date > today)), 1), else_=0)).label("unwatched_pending"),
    ).join(models.Episode, models.Season.id == models.Episode.season_id).filter(
        models.Season.show_id.in_(show_ids),
        models.Season.is_specials == False,
        models.Season.season_number != 0,
        models.Episode.is_special == False,
    ).group_by(models.Season.show_id).all()
    return {
        r.show_id: {"dated": r.dated or 0, "unwatched_aired": r.unwatched_aired or 0, "unwatched_pending": r.unwatched_pending or 0}
        for r in rows
    }


def get_dashboard_shows(db: Session) -> Dict[str, List[Dict[str, Any]]]:
    """
    Splits active shows into the dashboard's two columns:

    - currently_watching: continuing shows with aired episodes left to watch,
      most recently watched first. Never-synced shows (no air dates at all) are
      judged on status alone, as before, since there's nothing better to go on.
    - upcoming: continuing / up-to-date shows where every aired episode is
      watched but there are unwatched episodes dated in the future or announced
      without a date — i.e. you're caught up and waiting on new episodes.

    A show is in at most one column. Stopped / not started / removed shows are
    in neither.
    """
    # Every status that can move on its own is read, so a show that just
    # became up to date (or fell behind) lands in the right column today
    candidates = db.query(models.Show).filter(
        models.Show.is_removed == False,
        models.Show.status.in_(AUTO_STATUSES),
    ).options(selectinload(models.Show.genres)).all()
    stats_map = _get_show_stats(db, [s.id for s in candidates]) if candidates else {}
    refresh_show_statuses(db, candidates, stats_map)
    shows = [s for s in candidates if s.status in DASHBOARD_STATUSES]
    if not shows:
        return {"currently_watching": [], "upcoming": []}

    show_ids = [s.id for s in shows]
    air_counts = _get_air_date_counts(db, show_ids)
    empty_counts = {"dated": 0, "unwatched_aired": 0, "unwatched_pending": 0}

    watching, upcoming = [], []
    for show in shows:
        counts = air_counts.get(show.id, empty_counts)
        if counts["dated"] == 0:
            # No air-date info yet: fall back to the status alone.
            if show.status == 'continuing':
                watching.append(show)
        elif counts["unwatched_aired"] > 0:
            if show.status == 'continuing':
                watching.append(show)
        elif counts["unwatched_pending"] > 0:
            upcoming.append(show)

    # Most recently watched episode first. Comes from episode_watch_log, the
    # source of truth, not the cached last_watched_at on episodes.
    last_watched_map = {}
    if watching:
        latest_watches = db.query(
            models.Season.show_id,
            func.max(models.EpisodeWatchLog.watched_at).label('max_watched_at')
        ).join(models.Episode, models.EpisodeWatchLog.episode_id == models.Episode.id)\
         .join(models.Season, models.Episode.season_id == models.Season.id)\
         .filter(models.Season.show_id.in_([s.id for s in watching]))\
         .group_by(models.Season.show_id).all()
        last_watched_map = {row.show_id: row.max_watched_at for row in latest_watches}
    never = datetime.min.replace(tzinfo=timezone.utc)
    watching.sort(key=lambda s: last_watched_map.get(s.id) or never, reverse=True)

    return {
        "currently_watching": [_serialize_show(s, stats_map) for s in watching],
        "upcoming": [_serialize_show(s, stats_map) for s in upcoming],
    }

def get_show_detail(db: Session, show_id: int) -> Dict[str, Any]:
    show = db.query(models.Show).filter(
        models.Show.id == show_id
    ).options(
        selectinload(models.Show.genres),
        selectinload(models.Show.seasons).selectinload(models.Season.episodes).selectinload(models.Episode.ratings)
    ).first()
    
    if not show:
        return None
    
    stats_map = _get_show_stats(db, [show.id])
    refresh_show_statuses(db, [show], stats_map)
    base_data = _serialize_show(show, stats_map)
    
    comment = db.query(models.Comment).filter_by(show_id=show.id, comment_type='comment').order_by(models.Comment.created_at.desc()).first()
    base_data["user_comment"] = comment.message if comment else None
    base_data["has_review"] = bool(comment and comment.message and comment.message.strip())
    
    today = date.today()
    seasons_data = []
    for season in show.seasons:
        season_dict = {c.name: getattr(season, c.name) for c in season.__table__.columns}
        episodes_data = []
        for episode in season.episodes:
            ep_dict = {c.name: getattr(episode, c.name) for c in episode.__table__.columns}
            ep_dict["season_number"] = season.season_number
            # Episodes with no date count as aired: TMDB leaves old ones undated
            ep_dict["is_aired"] = episode.air_date is None or episode.air_date <= today
            
            if hasattr(episode, "ratings") and episode.ratings:
                latest_rating = max(episode.ratings, key=lambda r: r.voted_at)
                ep_dict["user_rating"] = float(latest_rating.rating_value)
            else:
                ep_dict["user_rating"] = None
                
            episodes_data.append(ep_dict)
            
        episodes_data.sort(key=lambda x: x["episode_number"])
        season_dict["episodes"] = episodes_data
        seasons_data.append(season_dict)
        
    seasons_data.sort(key=lambda x: x["season_number"])
    base_data["seasons"] = seasons_data
    base_data["next_episode_id"] = _next_episode_id(seasons_data)
    
    list_items = db.query(models.ListItem).options(selectinload(models.ListItem.list_parent)).filter_by(show_id=show.id).all()
    lists_data = []
    for item in list_items:
        if item.list_parent:
            lists_data.append({"id": item.list_parent.id, "name": item.list_parent.name})
    base_data["lists"] = lists_data
    
    return base_data

def _is_counted_season(season_number: int, is_specials: bool) -> bool:
    """Specials (season 0) never count towards progress, stats or "next up"."""
    return not is_specials and season_number != 0


def _next_episode_id(seasons_data: List[Dict[str, Any]]):
    """
    The episode to watch next: the first aired, unwatched, non-special episode
    in season/episode order. None when the show is caught up (or has nothing
    aired). Expects seasons_data already sorted, as get_show_detail builds it.
    """
    for season in seasons_data:
        if not _is_counted_season(season["season_number"], season["is_specials"]):
            continue
        for ep in season["episodes"]:
            if not ep["is_watched"] and not ep["is_special"] and ep["is_aired"]:
                return ep["id"]
    return None


def watch_up_to_episode(db: Session, show_id: int, episode_id: int):
    """
    Marks the given episode and every aired, unwatched, non-special episode
    before it as watched, writing one watch-log row per episode (the log is
    the source of truth; is_watched / watched_count are caches).
    Episodes already watched are left alone, so this never adds rewatches.
    Commits inside. Returns {"status", "show_status", "episode_ids"} or None
    when the episode isn't part of this show.
    """
    target = db.query(models.Episode).join(models.Season).filter(
        models.Episode.id == episode_id, models.Season.show_id == show_id
    ).options(selectinload(models.Episode.season)).first()
    if not target:
        return None

    today = date.today()
    target_key = (target.season.season_number, target.episode_number)
    candidates = db.query(models.Episode).join(models.Season).filter(
        models.Season.show_id == show_id,
        models.Season.is_specials == False,
        models.Season.season_number != 0,
        models.Episode.is_special == False,
        models.Episode.is_watched == False,
        or_(models.Episode.air_date == None, models.Episode.air_date <= today),
    ).options(selectinload(models.Episode.season)).all()

    to_mark = [ep for ep in candidates if (ep.season.season_number, ep.episode_number) <= target_key]
    # The chosen episode itself is marked even if it hasn't aired: the person asked for it
    if not target.is_watched and target not in to_mark:
        to_mark.append(target)

    try:
        now = datetime.now(timezone.utc)
        for ep in to_mark:
            ep.is_watched = True
            ep.watched_count += 1
            ep.last_watched_at = now
            db.add(models.EpisodeWatchLog(episode_id=ep.id, watched_at=now, source='app', is_rewatch=False))
        db.commit()
        _update_show_status(show_id, db)
        show = db.query(models.Show).filter_by(id=show_id).first()
        return {"status": "success", "show_status": show.status if show else None, "episode_ids": [ep.id for ep in to_mark]}
    except SQLAlchemyError as e:
        db.rollback()
        raise e


def toggle_episode_watched(db: Session, episode_id: int, action: str = None):
    episode = db.query(models.Episode).options(selectinload(models.Episode.season)).filter_by(id=episode_id).first()
    if not episode:
        return None
        
    try:
        now = datetime.now(timezone.utc)
        
        if action == "unwatch":
            db.query(models.EpisodeWatchLog).filter_by(episode_id=episode.id).delete()
            episode.is_watched = False
            episode.watched_count = 0
            episode.last_watched_at = None
        else:
            if action is None:
                new_state = not episode.is_watched
            else:
                new_state = True
                
            if new_state and action == "watch" and episode.is_watched:
                # Already watched: "watch" is a no-op, only "rewatch" logs another
                pass
            elif new_state:
                episode.is_watched = True
                episode.watched_count += 1
                episode.last_watched_at = now
                log = models.EpisodeWatchLog(
                    episode_id=episode.id,
                    watched_at=now,
                    source='app',
                    is_rewatch=(episode.watched_count > 1)
                )
                db.add(log)
            else:
                # Legacy toggle off
                db.query(models.EpisodeWatchLog).filter_by(episode_id=episode.id).delete()
                episode.is_watched = False
                episode.watched_count = 0
                episode.last_watched_at = None
            
        db.commit()
        
        show_id = episode.season.show_id
        _update_show_status(show_id, db)
        show = db.query(models.Show).filter_by(id=show_id).first()
        return {"status": "success", "is_watched": episode.is_watched, "show_status": show.status if show else None}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def _season_watch_targets(episodes: List[models.Episode], today: date) -> List[models.Episode]:
    """
    The episodes a season-wide watch or rewatch acts on: the aired ones (no
    air date counts as aired, same as is_aired in get_show_detail). A season
    with nothing aired yet falls back to every episode, because the only way
    to reach that is the person asking for it explicitly.
    """
    aired = [ep for ep in episodes if ep.air_date is None or ep.air_date <= today]
    return aired or list(episodes)


def toggle_season_watched(db: Session, show_id: int, season_id: int, action: str = None):
    """
    Season-wide watch actions. Writes one watch-log row per episode it marks
    (the log is the source of truth; is_watched / watched_count are caches).

    - "watch": marks the aired episodes that aren't watched yet. Episodes
      already watched get no extra log row, so this never adds rewatches.
    - "rewatch": logs one more watch of every aired episode.
    - "unwatch": deletes every watch of every episode in the season.
    - None (legacy toggle): "unwatch" when every aired episode is watched,
      else "watch".

    Commits inside. Returns {"status", "is_watched", "show_status",
    "episode_ids"} (episode_ids: the episodes whose state changed), None when
    the season isn't part of this show, or {"error"} when it has no episodes.
    """
    season = db.query(models.Season).filter_by(id=season_id, show_id=show_id).first()
    if not season:
        return None

    episodes = db.query(models.Episode).filter_by(season_id=season_id).all()
    if not episodes:
        return {"error": "No episodes in season"}

    targets = _season_watch_targets(episodes, date.today())
    if action is None:
        action = "unwatch" if all(ep.is_watched for ep in targets) else "watch"

    try:
        now = datetime.now(timezone.utc)

        if action == "unwatch":
            changed = episodes
            db.query(models.EpisodeWatchLog).filter(
                models.EpisodeWatchLog.episode_id.in_([e.id for e in episodes])
            ).delete(synchronize_session=False)
            for ep in episodes:
                ep.is_watched = False
                ep.watched_count = 0
                ep.last_watched_at = None
            is_watched_result = False
        else:
            # "watch" skips what's already watched; "rewatch" logs them all again
            changed = targets if action == "rewatch" else [ep for ep in targets if not ep.is_watched]
            for ep in changed:
                ep.is_watched = True
                ep.watched_count += 1
                ep.last_watched_at = now
                db.add(models.EpisodeWatchLog(
                    episode_id=ep.id,
                    watched_at=now,
                    source='app',
                    is_rewatch=(ep.watched_count > 1)
                ))
            is_watched_result = True

        db.commit()
        _update_show_status(show_id, db)
        show = db.query(models.Show).filter_by(id=show_id).first()
        return {
            "status": "success",
            "is_watched": is_watched_result,
            "show_status": show.status if show else None,
            "episode_ids": [ep.id for ep in changed],
        }
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def toggle_show_favorite(db: Session, show_id: int):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        show.is_favorite = not show.is_favorite
        db.commit()
        return {"status": "success", "is_favorite": show.is_favorite}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def delete_show(db: Session, show_id: int):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        show.is_removed = True
        db.commit()
        return {"status": "success", "message": "Show removed from library"}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def restore_show(db: Session, show_id: int):
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        show.is_removed = False
        db.commit()
        return {"status": "success", "message": "Show added to library"}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

# The values chk_show_status allows; anything else would fail the db constraint
SHOW_STATUSES = ('up_to_date', 'continuing', 'stopped', 'not_started_yet')


def set_show_status(db: Session, show_id: int, status: str):
    """
    Sets a show's status. 'continuing' is re-derived from its watches right
    away (so it may land on up_to_date). Commits inside. Returns
    {"status", "show_status"}, None when the show doesn't exist; raises
    ValueError for a status outside SHOW_STATUSES (the router answers 400).
    """
    if status not in SHOW_STATUSES:
        raise ValueError(f"Unknown status '{status}'. Use one of: {', '.join(SHOW_STATUSES)}")
    show = db.query(models.Show).filter(models.Show.id == show_id).first()
    if not show:
        return None
        
    try:
        if status == 'continuing':
            show.status = status
            db.commit()
            _update_show_status(show_id, db)
        else:
            show.status = status
            db.commit()
        return {"status": "success", "show_status": show.status}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def rate_episode(db: Session, episode_id: int, rating: float) -> Dict[str, Any]:
    episode = db.query(models.Episode).filter_by(id=episode_id).first()
    if not episode:
        return None
        
    try:
        now = datetime.now(timezone.utc)
        existing_rating = db.query(models.EpisodeRating).filter_by(episode_id=episode_id).order_by(models.EpisodeRating.voted_at.desc()).first()
        if rating == 0:
            if existing_rating:
                db.delete(existing_rating)
        else:
            if existing_rating:
                existing_rating.rating_value = rating
                existing_rating.voted_at = now
            else:
                new_rating = models.EpisodeRating(
                    episode_id=episode_id,
                    rating_value=rating,
                    voted_at=now
                )
                db.add(new_rating)
                
            if not episode.is_watched:
                episode.is_watched = True
                episode.watched_count = 1
                episode.last_watched_at = now
                log = models.EpisodeWatchLog(
                    episode_id=episode_id,
                    watched_at=now,
                    source='app',
                    is_rewatch=False
                )
                db.add(log)
        
        show_id = episode.season.show_id
        show = db.query(models.Show).filter_by(id=show_id).first()
        if show:
            show.updated_at = datetime.now(timezone.utc)
            
        db.commit()
        
        show_id = episode.season.show_id
        stats_map = _get_show_stats(db, [show_id])
        new_show_rating = stats_map.get(show_id, {}).get("user_rating", None)
        
        return {"status": "success", "rating": rating, "show_rating": new_show_rating}
    except SQLAlchemyError as e:
        db.rollback()
        raise e

def add_show_comment(db: Session, show_id: int, message: str) -> Dict[str, Any]:
    show = db.query(models.Show).filter_by(id=show_id).first()
    if not show:
        return None
        
    comment = models.Comment(
        comment_type='comment',
        show_id=show_id,
        message=message,
        created_at=datetime.now(timezone.utc)
    )
    db.add(comment)
    show.updated_at = datetime.now(timezone.utc)
    db.commit()
    
    return {"status": "success", "message": "Comment saved"}
