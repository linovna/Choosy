"""A pair that comes back counts for less, as much as the person repeats their answers.

The ratings already there follow at the next full refit of their playlist.

Revision ID: 20261217_0012
Revises: 20261217_0011
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0012"
down_revision = "20261217_0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist_voice", sa.Column("repeat", sa.DOUBLE_PRECISION(), server_default="0.5", nullable=False))


def downgrade() -> None:
    op.drop_column("playlist_voice", "repeat")
