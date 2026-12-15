"""Add friendship, playlist_member, and comparison.user_id (who played each duel).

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
    now = sa.text("CURRENT_TIMESTAMP")
    op.create_table(
        "friendship",
        sa.Column("user_low_id", sa.Integer(), nullable=False),
        sa.Column("user_high_id", sa.Integer(), nullable=False),
        sa.Column("requested_by_id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("user_low_id", "user_high_id"),
        sa.ForeignKeyConstraint(
            ["user_low_id"], ["app_user.user_id"], name="fk_friendship_user_low", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_high_id"], ["app_user.user_id"], name="fk_friendship_user_high", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["requested_by_id"], ["app_user.user_id"], name="fk_friendship_requested_by", ondelete="CASCADE"
        ),
        sa.CheckConstraint("user_low_id < user_high_id", name="chk_friendship_order"),
        sa.CheckConstraint("requested_by_id IN (user_low_id, user_high_id)", name="chk_friendship_requester"),
    )
    op.create_index("idx_friendship_user_high_id", "friendship", ["user_high_id"])

    op.create_table(
        "playlist_member",
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
        sa.PrimaryKeyConstraint("playlist_id", "user_id"),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_member_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_member_user", ondelete="CASCADE"),
    )
    op.create_index("idx_playlist_member_user_id", "playlist_member", ["user_id"])

    op.add_column("comparison", sa.Column("user_id", sa.Integer(), nullable=True))
    # Until now, only the owner of a playlist could rank it.
    op.execute(
        "UPDATE comparison SET user_id = playlist.user_id FROM playlist "
        "WHERE playlist.playlist_id = comparison.playlist_id"
    )
    op.create_foreign_key("fk_comparison_user", "comparison", "app_user", ["user_id"], ["user_id"], ondelete="SET NULL")
    op.create_index("idx_comparison_user_id", "comparison", ["user_id"])


def downgrade() -> None:
    op.drop_index("idx_comparison_user_id", table_name="comparison")
    op.drop_constraint("fk_comparison_user", "comparison", type_="foreignkey")
    op.drop_column("comparison", "user_id")
    op.drop_table("playlist_member")
    op.drop_table("friendship")
