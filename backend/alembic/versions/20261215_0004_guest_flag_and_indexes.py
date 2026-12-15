"""Add app_user.is_guest, drop three indexes already covered by another one.

Revision ID: 20261215_0004
Revises: 20261215_0003
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0004"
down_revision = "20261215_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("is_guest", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    # Guests were recognised by their email until now.
    op.execute("UPDATE app_user SET is_guest = true WHERE email LIKE '%@guest.invalid'")
    op.drop_index("idx_playlist_user_id", table_name="playlist")
    op.drop_index("idx_playlist_track_playlist_id", table_name="playlist_track")
    op.drop_index("idx_comparison_playlist_id", table_name="comparison")


def downgrade() -> None:
    op.create_index("idx_comparison_playlist_id", "comparison", ["playlist_id"])
    op.create_index("idx_playlist_track_playlist_id", "playlist_track", ["playlist_id"])
    op.create_index("idx_playlist_user_id", "playlist", ["user_id"])
    op.drop_column("app_user", "is_guest")
