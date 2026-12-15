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
    op.add_column("playlist_track", sa.Column("position", sa.Integer(), nullable=True))
    # The order of an album is known. That of a playlist comes with its next update from Deezer.
    op.execute(
        """
        UPDATE playlist_track SET position = t.album_position
        FROM playlist p, track t
        WHERE p.playlist_id = playlist_track.playlist_id AND t.track_id = playlist_track.track_id
          AND t.album_id = p.album_id
        """
    )


def downgrade() -> None:
    op.drop_column("playlist_track", "position")
