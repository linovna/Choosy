"""Add playlist_track.hidden (tracks out of the ranking, kept in the database).

Revision ID: 20261215_0003
Revises: 20261214_0002
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0003"
down_revision = "20261214_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist_track", sa.Column("hidden", sa.Text(), nullable=True))
    op.create_check_constraint("chk_playlist_track_hidden", "playlist_track", "hidden IN ('gone', 'removed')")


def downgrade() -> None:
    op.drop_constraint("chk_playlist_track_hidden", "playlist_track", type_="check")
    op.drop_column("playlist_track", "hidden")
