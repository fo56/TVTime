"""
Which titles have a written review, for the dogear on poster cards.

A review is the newest 'comment' row in `comments` for a show or movie
(saving a review adds a row; clearing it saves an empty one). A title counts
as reviewed when that newest message has any text.

Doesn't save or read the review text itself: see add_*_comment and
get_*_detail in shows_service / movies_service.
"""
from typing import Iterable, Set

from sqlalchemy.orm import Session

from app.db import models

REVIEW_TYPE = 'comment'


def reviewed_ids(db: Session, media_type: str, ids: Iterable[int]) -> Set[int]:
    """
    Ids among `ids` whose newest review has text. `media_type` is 'show' or
    'movie'. Returns a set; one query, no writes.
    """
    id_list = list({i for i in ids if i is not None})
    if not id_list:
        return set()
    column = models.Comment.show_id if media_type == 'show' else models.Comment.movie_id
    rows = db.query(column, models.Comment.message).filter(
        column.in_(id_list),
        models.Comment.comment_type == REVIEW_TYPE,
    ).order_by(models.Comment.created_at.asc(), models.Comment.id.asc()).all()

    # Oldest first, so the last row seen per title is its newest review
    latest = {}
    for owner_id, message in rows:
        latest[owner_id] = message
    return {owner_id for owner_id, message in latest.items() if message and message.strip()}
