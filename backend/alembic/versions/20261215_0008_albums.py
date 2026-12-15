"""Add playlist.kind and playlist.artist: an album is ranked like a playlist.

Revision ID: 20261215_0008
Revises: 20261215_0007
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0008"
down_revision = "20261215_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist", sa.Column("kind", sa.Text(), server_default="playlist", nullable=False))
    op.add_column("playlist", sa.Column("artist", sa.Text(), nullable=True))
    op.create_check_constraint("chk_playlist_kind", "playlist", "kind IN ('playlist', 'album')")
    # On Deezer, an album and a playlist can have the same number.
    op.drop_constraint("uq_playlist_user_deezer", "playlist", type_="unique")
    op.create_unique_constraint("uq_playlist_user_deezer", "playlist", ["user_id", "kind", "deezer_playlist_id"])


def downgrade() -> None:
    # Without its kind, an album would pass for the playlist that has the same number.
    op.execute("DELETE FROM playlist WHERE kind = 'album'")
    op.drop_constraint("uq_playlist_user_deezer", "playlist", type_="unique")
    op.create_unique_constraint("uq_playlist_user_deezer", "playlist", ["user_id", "deezer_playlist_id"])
    op.drop_constraint("chk_playlist_kind", "playlist", type_="check")
    op.drop_column("playlist", "artist")
    op.drop_column("playlist", "kind")
