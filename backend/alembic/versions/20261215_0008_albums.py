"""Add album, shared by everyone, and let a playlist row rank an album instead of a Deezer playlist.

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
    op.create_table(
        "album",
        sa.Column("album_id", sa.BigInteger(), autoincrement=False, nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("artist", sa.Text(), nullable=False),
        sa.Column("release_date", sa.Date(), nullable=True),
        sa.Column("cover_med", sa.Text(), nullable=True),
        sa.Column("cover_big", sa.Text(), nullable=True),
        sa.Column("synced_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("album_id"),
    )

    op.add_column("track", sa.Column("album_id", sa.BigInteger(), nullable=True))
    op.add_column("track", sa.Column("album_position", sa.Integer(), nullable=True))
    op.create_foreign_key("fk_track_album", "track", "album", ["album_id"], ["album_id"], ondelete="SET NULL")
    op.create_index("idx_track_album_id", "track", ["album_id"])

    op.add_column("playlist", sa.Column("album_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key("fk_playlist_album", "playlist", "album", ["album_id"], ["album_id"])
    op.create_index("idx_playlist_album_id", "playlist", ["album_id"])
    op.create_unique_constraint("uq_playlist_user_album", "playlist", ["user_id", "album_id"])
    op.alter_column("playlist", "deezer_playlist_id", nullable=True)
    op.alter_column("playlist", "title", nullable=True)
    op.create_check_constraint(
        "chk_playlist_source", "playlist", "(album_id IS NULL) = (deezer_playlist_id IS NOT NULL)"
    )
    op.create_check_constraint("chk_playlist_title", "playlist", "(album_id IS NULL) = (title IS NOT NULL)")


def downgrade() -> None:
    # The rankings of albums cannot exist without the table.
    op.execute("DELETE FROM playlist WHERE album_id IS NOT NULL")
    op.drop_constraint("chk_playlist_title", "playlist", type_="check")
    op.drop_constraint("chk_playlist_source", "playlist", type_="check")
    op.alter_column("playlist", "title", nullable=False)
    op.alter_column("playlist", "deezer_playlist_id", nullable=False)
    op.drop_constraint("uq_playlist_user_album", "playlist", type_="unique")
    op.drop_index("idx_playlist_album_id", table_name="playlist")
    op.drop_constraint("fk_playlist_album", "playlist", type_="foreignkey")
    op.drop_column("playlist", "album_id")
    op.drop_index("idx_track_album_id", table_name="track")
    op.drop_constraint("fk_track_album", "track", type_="foreignkey")
    op.drop_column("track", "album_position")
    op.drop_column("track", "album_id")
    op.drop_table("album")
