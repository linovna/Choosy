"""A skin chosen for the record of one ranking.

Revision ID: 20261218_0016
Revises: 20261217_0015
Create Date: 2026-12-18
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261218_0016"
down_revision = "20261217_0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist", sa.Column("record_skin", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("playlist", "record_skin")
