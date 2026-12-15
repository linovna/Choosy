"""Add playlist.creator: who made the playlist on Deezer.

Null for the playlists already here, until their next update.

Revision ID: 20261215_0012
Revises: 20261215_0011
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0012"
down_revision = "20261215_0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist", sa.Column("creator", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("playlist", "creator")
