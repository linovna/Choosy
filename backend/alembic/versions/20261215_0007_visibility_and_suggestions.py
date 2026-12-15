"""Add playlist.visibility and app_user.is_suggested.

Revision ID: 20261215_0007
Revises: 20261215_0006
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0007"
down_revision = "20261215_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Playlists imported before visibility existed stay private.
    op.add_column("playlist", sa.Column("visibility", sa.Text(), server_default="private", nullable=False))
    op.create_check_constraint("chk_playlist_visibility", "playlist", "visibility IN ('private', 'friends', 'public')")
    op.add_column("app_user", sa.Column("is_suggested", sa.Boolean(), server_default=sa.text("true"), nullable=False))


def downgrade() -> None:
    op.drop_column("app_user", "is_suggested")
    op.drop_constraint("chk_playlist_visibility", "playlist", type_="check")
    op.drop_column("playlist", "visibility")
