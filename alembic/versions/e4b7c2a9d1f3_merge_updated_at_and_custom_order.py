"""merge updated_at and custom_order branches

Revision ID: e4b7c2a9d1f3
Revises: 19a5b443eadb, a3d9e1f40b7c
Create Date: 2026-12-14 12:00:00

Why: 19a5b443eadb (updated_at + check constraints) and a3d9e1f40b7c
(lists.custom_order + fk indexes) were written in parallel off the same parent,
leaving two heads — `alembic upgrade head` refuses to run with two heads, and the
api container runs exactly that on start. This no-op revision joins them back
into one line. A db already at either side just gets the other one applied.
"""
from typing import Sequence, Union


revision: str = 'e4b7c2a9d1f3'
down_revision: Union[str, Sequence[str], None] = ('19a5b443eadb', 'a3d9e1f40b7c')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """No schema changes — merge point only."""
    pass


def downgrade() -> None:
    """No schema changes — merge point only."""
    pass
