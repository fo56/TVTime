"""put imported ratings on the 1-5 star scale

Revision ID: b8f2d6e41a07
Revises: aeb8fc61a669
Create Date: 2026-12-16 17:00:00

Why: TV Time's GDPR rating files don't store a score. vote_key ends in the id
of one of five wordings (1 bad, 27 ok, 28 good, 29 great, 3 wow), and the old
importer read that id as the score: "wow" became 3 stars, and depending on the
version 27-29 were skipped or saved as-is, so a show could average "10.0 / 5"
or worse. Every imported row keeps its vote_key, so the right stars can be
worked out again here (same table as TVTIME_VOTE_STARS in
app/services/import_service.py, copied so this migration never changes).

Rows without a vote_key were rated in the app (1-5) or restored from a
backup; any of those above 5 came from a 10-point scale and are halved, as the
backup importer does. Keyed rows whose id isn't one of the five wordings can't
be read as a rating and are deleted.

Data only, no schema change. Downgrade is a no-op: the old values were wrong.
"""
from typing import Sequence, Union

from alembic import op


revision: str = 'b8f2d6e41a07'
down_revision: Union[str, Sequence[str], None] = 'aeb8fc61a669'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

RATING_TABLES = ('episode_ratings', 'movie_ratings')

# TV Time wording id -> stars. Frozen copy; see the module docstring.
VOTE_STARS = {1: 1, 27: 2, 28: 3, 29: 4, 3: 5}


def upgrade() -> None:
    """Re-derive stars from vote keys, halve unkeyed 6-10 values, drop unreadable keyed rows."""
    cases = ' '.join(f"WHEN '{code}' THEN {stars}" for code, stars in VOTE_STARS.items())
    codes = ', '.join(f"'{code}'" for code in VOTE_STARS)
    suffix = "substring(source_vote_key from '-([0-9]+)$')"
    for table in RATING_TABLES:
        op.execute(f"UPDATE {table} SET rating_value = CASE {suffix} {cases} END "
                   f"WHERE source_vote_key IS NOT NULL AND {suffix} IN ({codes})")
        op.execute(f"DELETE FROM {table} WHERE source_vote_key IS NOT NULL "
                   f"AND ({suffix} IS NULL OR {suffix} NOT IN ({codes}))")
        op.execute(f"UPDATE {table} SET rating_value = rating_value / 2 "
                   f"WHERE source_vote_key IS NULL AND rating_value > 5 AND rating_value <= 10")


def downgrade() -> None:
    """Nothing to undo safely (see module docstring)."""
    pass
