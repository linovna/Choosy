"""Add playlist_track.position: tracks with the same rating follow the order they have on Deezer.

Revision ID: 20261215_0011
Revises: 20261215_0010
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0011"
down_revision = "20261215_0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist_track", sa.Column("position", sa.Integer(), nullable=False))


def downgrade() -> None:
    op.drop_column("playlist_track", "position")
