"""
Shared definition of a title's "last activity" time, used to sort the Shows and
Movies pages: the later of when it was added and when it was last watched.

NOTE: deliberately not `updated_at`. That column changes on *any* row update,
including a TMDB sync rewriting posters/overviews, so sorting by it pushed
freshly synced titles to the top even though nothing was watched or added.
Does not query anything itself — callers pass in the last-watched times they
read from the watch logs (the source of truth).
"""
from datetime import datetime
from typing import Optional


def latest_activity(added_at: Optional[datetime], last_watched_at: Optional[datetime]) -> Optional[datetime]:
    """Returns the later of the two timestamps, ignoring missing ones (None if both are)."""
    candidates = [t for t in (added_at, last_watched_at) if t is not None]
    return max(candidates) if candidates else None
