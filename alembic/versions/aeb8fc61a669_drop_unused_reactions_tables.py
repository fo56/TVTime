"""drop unused reactions tables

Revision ID: aeb8fc61a669
Revises: e4b7c2a9d1f3
Create Date: 2026-12-16 15:32:08.054037

Why: show_reactions / movie_reactions held TVTime's emotion counts, but
nothing in the app read or wrote them, and import/export skip them. The
owner chose to drop them rather than build the feature (docs/notes.md).
Downgrade recreates them empty: the counts aren't kept anywhere.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'aeb8fc61a669'
down_revision: Union[str, Sequence[str], None] = 'e4b7c2a9d1f3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_index(op.f('ix_movie_reactions_movie_id'), table_name='movie_reactions')
    op.drop_table('movie_reactions')
    op.drop_index(op.f('ix_show_reactions_show_id'), table_name='show_reactions')
    op.drop_table('show_reactions')


def downgrade() -> None:
    """Downgrade schema."""
    op.create_table('show_reactions',
    sa.Column('id', sa.BIGINT(), autoincrement=True, nullable=False),
    sa.Column('show_id', sa.BIGINT(), autoincrement=False, nullable=False),
    sa.Column('emotion_id', sa.SMALLINT(), autoincrement=False, nullable=False),
    sa.Column('count', sa.INTEGER(), autoincrement=False, nullable=False),
    sa.ForeignKeyConstraint(['show_id'], ['shows.id'], name=op.f('show_reactions_show_id_fkey'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('show_reactions_pkey')),
    sa.UniqueConstraint('show_id', 'emotion_id', name=op.f('uq_show_reaction'))
    )
    op.create_index(op.f('ix_show_reactions_show_id'), 'show_reactions', ['show_id'], unique=False)
    op.create_table('movie_reactions',
    sa.Column('id', sa.BIGINT(), autoincrement=True, nullable=False),
    sa.Column('movie_id', sa.BIGINT(), autoincrement=False, nullable=False),
    sa.Column('emotion_id', sa.SMALLINT(), autoincrement=False, nullable=False),
    sa.Column('count', sa.INTEGER(), autoincrement=False, nullable=False),
    sa.ForeignKeyConstraint(['movie_id'], ['movies.id'], name=op.f('movie_reactions_movie_id_fkey'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('movie_reactions_pkey')),
    sa.UniqueConstraint('movie_id', 'emotion_id', name=op.f('uq_movie_reaction'))
    )
    op.create_index(op.f('ix_movie_reactions_movie_id'), 'movie_reactions', ['movie_id'], unique=False)
