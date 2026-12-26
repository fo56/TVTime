"""
The native JSON backup: building an export, restoring one, and keeping what
"Replace library" would otherwise lose.

Handles:
- export_library: every table we own as plain JSON rows, plus reviews and
  each title's genre names. TMDB metadata is left out, except the special
  flags, which the sync can't restore.
- restore_native_backup: merges a native backup back in (ids kept).
- snapshot_extras / restore_extras: reviews and genres saved before a
  replace, put back on the same titles (matched by uuid) when the file being
  imported doesn't carry its own. Older backups and TV Time exports carry
  neither, so without this a replace would wipe every review.
- reset_sequences: moves id sequences past the highest id, since rows merged
  with explicit ids don't advance them.

Doesn't parse TV Time exports (import_service.py) or call TMDB; the router
queues a sync after any import.
"""
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import models

# Bump when the export gains keys, so a restore can tell what a file holds.
# 1: original export (no reviews, no genres). 2: adds comments + genre names.
# 3: keeps the special flags (episodes.is_special, seasons.is_specials).
BACKUP_FORMAT_VERSION = 3

# Fields TMDB fills in on the next sync; left out to keep backups small.
# NOTE: is_special / is_specials are not here on purpose. The sync only sets
# them on rows it creates, and is_special comes from TV Time, so a restore
# without them would count specials as regular episodes.
# NOTE: genres are kept separately (show_genres / movie_genres) because a
# title TMDB no longer matches would otherwise come back without any.
TMDB_METADATA_FIELDS = (
    'overview', 'poster_path', 'year', 'language', 'country',
    'air_date', 'runtime', 'genres',
)

# Every table whose id comes from a sequence, for reset_sequences
SEQUENCED_TABLES = (
    'genres', 'shows', 'seasons', 'episodes', 'movies', 'episode_watch_log',
    'movie_watch_log', 'episode_ratings', 'movie_ratings', 'comments',
    'lists', 'list_items',
)

REPLACE_TRUNCATE_SQL = (
    "TRUNCATE TABLE comments, list_items, lists, episode_ratings, movie_ratings, "
    "episode_watch_log, movie_watch_log, episodes, seasons, shows, movies, "
    "show_genres, movie_genres, genres CASCADE;"
)


def serialize_row(row) -> Dict[str, Any]:
    """A model instance as a JSON-safe dict of its columns, minus TMDB metadata."""
    d = {**row.__dict__}
    d.pop('_sa_instance_state', None)
    for field in TMDB_METADATA_FIELDS:
        d.pop(field, None)
    for k, v in d.items():
        if isinstance(v, (datetime, date)):
            d[k] = v.isoformat()
        elif isinstance(v, UUID):
            d[k] = str(v)
        elif isinstance(v, Decimal):
            d[k] = float(v)
    return d


def _genre_rows(db: Session, link_table, owner_col: str) -> List[Dict[str, Any]]:
    """[{owner_col: id, "name": genre}] for one genre link table."""
    rows = db.query(getattr(link_table.c, owner_col), models.Genre.name) \
        .join(models.Genre, models.Genre.id == link_table.c.genre_id).all()
    return [{owner_col: owner_id, "name": name} for owner_id, name in rows]


def export_library(db: Session) -> Dict[str, Any]:
    """
    Everything the app owns, as one dict ready for json.dumps: titles,
    seasons, episodes, watch logs, ratings, reviews (comments), lists and
    each title's genre names. Read-only.
    """
    return {
        "format_version": BACKUP_FORMAT_VERSION,
        "exported_at": datetime.utcnow().isoformat(),
        "movies": [serialize_row(r) for r in db.query(models.Movie).all()],
        "shows": [serialize_row(r) for r in db.query(models.Show).all()],
        "seasons": [serialize_row(r) for r in db.query(models.Season).all()],
        "episodes": [serialize_row(r) for r in db.query(models.Episode).all()],
        "movie_watch_logs": [serialize_row(r) for r in db.query(models.MovieWatchLog).all()],
        "episode_watch_logs": [serialize_row(r) for r in db.query(models.EpisodeWatchLog).all()],
        "movie_ratings": [serialize_row(r) for r in db.query(models.MovieRating).all()],
        "episode_ratings": [serialize_row(r) for r in db.query(models.EpisodeRating).all()],
        "comments": [serialize_row(r) for r in db.query(models.Comment).all()],
        "show_genres": _genre_rows(db, models.show_genres, "show_id"),
        "movie_genres": _genre_rows(db, models.movie_genres, "movie_id"),
        "lists": [serialize_row(r) for r in db.query(models.List).all()],
        "list_items": [serialize_row(r) for r in db.query(models.ListItem).all()],
    }


def _normalise_rating(item: Dict[str, Any]) -> bool:
    """
    Brings a rating row to the 0-5 scale in place (old exports used 0-10).
    Returns False when the value can't be used and the row should be skipped.
    """
    rv = item.get("rating_value")
    if rv is None:
        return True
    try:
        rv = float(rv)
    except (TypeError, ValueError):
        return False
    if 5 < rv <= 10:
        rv = rv / 2.0
    elif rv < 0 or rv > 5:
        return False
    item["rating_value"] = rv
    return True


def _get_or_create_genre(db: Session, name: str, cache: Dict[str, models.Genre]) -> models.Genre:
    """The Genre row called `name`, created (and flushed) if missing."""
    if name not in cache:
        genre = db.query(models.Genre).filter_by(name=name).first()
        if not genre:
            genre = models.Genre(name=name)
            db.add(genre)
            db.flush()
        cache[name] = genre
    return cache[name]


def _link_genres(db: Session, model, rows, owner_col: str, cache) -> None:
    """Adds genre links from [{owner_col: id, name}] rows, skipping missing titles."""
    by_owner: Dict[int, List[str]] = {}
    for row in rows:
        if row.get(owner_col) is not None and row.get("name"):
            by_owner.setdefault(row[owner_col], []).append(row["name"])
    for owner_id, names in by_owner.items():
        item = db.get(model, owner_id)
        if not item:
            continue
        for name in names:
            genre = _get_or_create_genre(db, name, cache)
            if genre not in item.genres:
                item.genres.append(genre)


def restore_native_backup(db: Session, data: Dict[str, Any]) -> None:
    """
    Merges a native backup (any format version) into the session, keeping
    its ids. Doesn't commit; the caller commits (and should call
    reset_sequences first).
    """
    plain_tables = [
        ("movies", models.Movie), ("shows", models.Show), ("seasons", models.Season),
        ("episodes", models.Episode), ("movie_watch_logs", models.MovieWatchLog),
        ("episode_watch_logs", models.EpisodeWatchLog),
    ]
    for key, model in plain_tables:
        for item in data.get(key) or []:
            if key == "shows" and item.get("status") == "watch_later":
                item["status"] = "not_started_yet"  # status from before the rename
            db.merge(model(**item))

    for key, model in (("movie_ratings", models.MovieRating), ("episode_ratings", models.EpisodeRating)):
        for item in data.get(key) or []:
            if _normalise_rating(item):
                db.merge(model(**item))

    # Comment has no ORM relationship to its title, so the unit of work won't
    # order it after shows/movies by itself: flush the titles first
    db.flush()
    for key, model in (("comments", models.Comment), ("lists", models.List), ("list_items", models.ListItem)):
        for item in data.get(key) or []:
            db.merge(model(**item))

    db.flush()
    cache: Dict[str, models.Genre] = {}
    _link_genres(db, models.Show, data.get("show_genres") or [], "show_id", cache)
    _link_genres(db, models.Movie, data.get("movie_genres") or [], "movie_id", cache)


def snapshot_extras(db: Session) -> Dict[str, Any]:
    """
    Reviews and genre names of every title, keyed by title uuid (which stays
    the same across exports and TV Time re-imports, unlike ids). Read-only;
    take it before a replace truncates the tables.
    """
    comments = []
    rows = db.query(models.Comment, models.Show.uuid, models.Movie.uuid) \
        .outerjoin(models.Show, models.Show.id == models.Comment.show_id) \
        .outerjoin(models.Movie, models.Movie.id == models.Comment.movie_id).all()
    for comment, show_uuid, movie_uuid in rows:
        comments.append({
            "show_uuid": show_uuid, "movie_uuid": movie_uuid,
            "comment_type": comment.comment_type, "message": comment.message,
            "created_at": comment.created_at,
        })

    def genres_by_uuid(model) -> Dict[Any, List[str]]:
        return {item.uuid: [g.name for g in item.genres] for item in db.query(model).all() if item.genres}

    return {"comments": comments, "show_genres": genres_by_uuid(models.Show),
            "movie_genres": genres_by_uuid(models.Movie)}


def restore_extras(db: Session, snapshot: Dict[str, Any], data: Any) -> Dict[str, int]:
    """
    Puts snapshot reviews and genres back on titles that came back after a
    replace, matched by uuid. Skips whatever the imported file carries itself
    (a v2 backup has its own comments / genres). Flushes, doesn't commit.
    Returns {"reviews": n, "genres": n}: how many reviews and titles were kept.
    """
    carried = data if isinstance(data, dict) else {}
    shows = {s.uuid: s for s in db.query(models.Show).all()}
    movies = {m.uuid: m for m in db.query(models.Movie).all()}
    kept = {"reviews": 0, "genres": 0}

    if "comments" not in carried:
        for c in snapshot["comments"]:
            show = shows.get(c["show_uuid"]) if c["show_uuid"] else None
            movie = movies.get(c["movie_uuid"]) if c["movie_uuid"] else None
            if not show and not movie:
                continue
            db.add(models.Comment(
                comment_type=c["comment_type"], message=c["message"], created_at=c["created_at"],
                show_id=show.id if show else None, movie_id=movie.id if movie else None,
            ))
            kept["reviews"] += 1

    cache: Dict[str, models.Genre] = {}
    for key, titles in (("show_genres", shows), ("movie_genres", movies)):
        if key in carried:
            continue
        for title_uuid, names in snapshot[key].items():
            item = titles.get(title_uuid)
            if not item or item.genres:
                continue
            item.genres = [_get_or_create_genre(db, n, cache) for n in names]
            kept["genres"] += 1

    db.flush()
    return kept


def reset_sequences(db: Session) -> None:
    """
    Moves each table's id sequence past its highest id. Rows merged with
    explicit ids (a native backup) don't advance the sequence, so without this
    the next row added after restoring into a fresh database collides with an
    imported id. No commit.
    """
    for table in SEQUENCED_TABLES:
        db.execute(text(
            f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
            f"COALESCE((SELECT MAX(id) FROM {table}), 0) + 1, false)"
        ))
