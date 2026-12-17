"""A link belongs to the person who sends it: each of those who rank a playlist together has their own.

Revision ID: 20261217_0011
Revises: 20261217_0010
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0011"
down_revision = "20261217_0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("invite", sa.Column("user_id", sa.Integer(), nullable=True))
    # Until now, only the owner could send one.
    op.execute(
        "UPDATE invite SET user_id = playlist.user_id FROM playlist WHERE playlist.playlist_id = invite.playlist_id"
    )
    op.alter_column("invite", "user_id", nullable=False)
    op.create_foreign_key("fk_invite_user", "invite", "app_user", ["user_id"], ["user_id"], ondelete="CASCADE")
    op.create_index("idx_invite_user_id", "invite", ["user_id"])
    op.drop_constraint("uq_invite_playlist_befriends", "invite", type_="unique")
    op.create_unique_constraint("uq_invite_playlist_user_befriends", "invite", ["playlist_id", "user_id", "befriends"])


def downgrade() -> None:
    op.execute(
        "DELETE FROM invite USING playlist"
        " WHERE playlist.playlist_id = invite.playlist_id AND playlist.user_id <> invite.user_id"
    )
    op.drop_constraint("uq_invite_playlist_user_befriends", "invite", type_="unique")
    op.create_unique_constraint("uq_invite_playlist_befriends", "invite", ["playlist_id", "befriends"])
    op.drop_index("idx_invite_user_id", table_name="invite")
    op.drop_constraint("fk_invite_user", "invite", type_="foreignkey")
    op.drop_column("invite", "user_id")
