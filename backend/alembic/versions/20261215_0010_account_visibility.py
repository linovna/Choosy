"""Choose who sees a profile for the whole account, and hide a playlist or an album one by one.

Nothing becomes visible to more people than before.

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

    op.execute("UPDATE app_user SET visibility = 'friends' WHERE is_private")
    # Someone who shows nothing gets a private account, rather than everything hidden one by one.
    op.execute(
        """
        UPDATE app_user SET visibility = 'private'
        WHERE NOT is_guest
          AND EXISTS (SELECT 1 FROM playlist p WHERE p.user_id = app_user.user_id)
          AND NOT EXISTS (
              SELECT 1 FROM playlist p WHERE p.user_id = app_user.user_id AND p.visibility <> 'private'
          )
        """
    )
    op.execute(
        """
        UPDATE playlist SET is_hidden = true
        FROM app_user u
        WHERE u.user_id = playlist.user_id AND NOT u.is_guest
          AND ((u.visibility = 'public' AND playlist.visibility <> 'public')
               OR (u.visibility = 'friends' AND playlist.visibility = 'private'))
        """
    )

    op.drop_column("app_user", "is_private")
    op.drop_constraint("chk_playlist_visibility", "playlist", type_="check")
    op.drop_column("playlist", "visibility")


def downgrade() -> None:
    op.add_column("playlist", sa.Column("visibility", sa.Text(), server_default="private", nullable=False))
    op.create_check_constraint("chk_playlist_visibility", "playlist", "visibility IN ('private', 'friends', 'public')")
    op.add_column("app_user", sa.Column("is_private", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    op.execute("UPDATE app_user SET is_private = true WHERE visibility <> 'public'")
    op.execute(
        "UPDATE playlist SET visibility = u.visibility FROM app_user u "
        "WHERE u.user_id = playlist.user_id AND NOT playlist.is_hidden"
    )
    op.drop_column("playlist", "is_hidden")
    op.drop_constraint("chk_user_visibility", "app_user", type_="check")
    op.drop_column("app_user", "visibility")
