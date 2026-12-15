"""Choose who sees a profile for the whole account, and hide a playlist or an album one by one.

Revision ID: 20261215_0010
Revises: 20261215_0009
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0010"
down_revision = "20261215_0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("visibility", sa.Text(), server_default="public", nullable=False))
    op.create_check_constraint("chk_user_visibility", "app_user", "visibility IN ('private', 'friends', 'public')")
    op.add_column("playlist", sa.Column("is_hidden", sa.Boolean(), server_default=sa.text("false"), nullable=False))

    op.drop_column("app_user", "is_private")
    op.drop_constraint("chk_playlist_visibility", "playlist", type_="check")
    op.drop_column("playlist", "visibility")


def downgrade() -> None:
    op.add_column("playlist", sa.Column("visibility", sa.Text(), server_default="private", nullable=False))
    op.create_check_constraint("chk_playlist_visibility", "playlist", "visibility IN ('private', 'friends', 'public')")
    op.add_column("app_user", sa.Column("is_private", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    op.drop_column("playlist", "is_hidden")
    op.drop_constraint("chk_user_visibility", "app_user", type_="check")
    op.drop_column("app_user", "visibility")
