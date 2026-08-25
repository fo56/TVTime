"""remove watch_later from shows status

Revision ID: c79c14d48efb
Revises: 5f67dfe889e1
Create Date: 2026-08-25 12:17:30.868564

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c79c14d48efb'
down_revision: Union[str, Sequence[str], None] = '5f67dfe889e1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_check_constraint('chk_show_status', 'shows', "status IN ('up_to_date', 'continuing', 'stopped', 'not_started_yet')")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('chk_show_status', 'shows', type_='check')
    op.create_check_constraint('chk_show_status', 'shows', "status IN ('up_to_date', 'continuing', 'stopped', 'not_started_yet', 'watch_later')")
