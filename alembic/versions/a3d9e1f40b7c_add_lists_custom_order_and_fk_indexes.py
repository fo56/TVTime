"""add lists.custom_order and missing fk indexes

Revision ID: a3d9e1f40b7c
Revises: c79c14d48efb
Create Date: 2026-12-14 11:00:00

Why: `lists.custom_order` (used to order lists on the lists page) and the
index=True foreign-key indexes below were added to app/db/models.py without a
migration, so a fresh database (e.g. the docker setup) crashed on /api/lists.
Databases that already got these some other way (manual ALTER / create_all) must
not fail, so every step checks for existence first — this migration is idempotent.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a3d9e1f40b7c'
down_revision: Union[str, Sequence[str], None] = 'c79c14d48efb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# (index name, table, column) — mirrors the index=True columns in app/db/models.py
FK_INDEXES = [
    ('ix_episode_ratings_episode_id', 'episode_ratings', 'episode_id'),
    ('ix_episodes_season_id', 'episodes', 'season_id'),
    ('ix_list_items_list_id', 'list_items', 'list_id'),
    ('ix_movie_ratings_movie_id', 'movie_ratings', 'movie_id'),
    ('ix_movie_reactions_movie_id', 'movie_reactions', 'movie_id'),
    ('ix_seasons_show_id', 'seasons', 'show_id'),
    ('ix_show_reactions_show_id', 'show_reactions', 'show_id'),
]


def upgrade() -> None:
    """Add lists.custom_order (backfilled by id) and the fk indexes, skipping any that exist."""
    inspector = sa.inspect(op.get_bind())

    list_columns = {c['name'] for c in inspector.get_columns('lists')}
    if 'custom_order' not in list_columns:
        op.add_column('lists', sa.Column('custom_order', sa.Integer(), nullable=False, server_default='0'))
        # Give existing lists a stable starting order (creation order) instead of all 0s,
        # otherwise the first drag-to-reorder has nothing meaningful to swap.
        op.execute("""
            UPDATE lists SET custom_order = ordered.pos
            FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 AS pos FROM lists) AS ordered
            WHERE lists.id = ordered.id
        """)

    for name, table, column in FK_INDEXES:
        op.execute(f'CREATE INDEX IF NOT EXISTS {name} ON {table} ({column})')


def downgrade() -> None:
    """Drop the fk indexes and lists.custom_order."""
    for name, _table, _column in FK_INDEXES:
        op.execute(f'DROP INDEX IF EXISTS {name}')
    op.drop_column('lists', 'custom_order')
