"""Usernames unique whatever the case, rate limits, covers sent by people.

Revision ID: 20261215_0002
Revises: 20261215_0001
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0002"
down_revision = "20261215_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("app_user_username_key", "app_user", type_="unique")
    op.create_index("uq_app_user_username_lower", "app_user", [sa.literal_column("lower(username)")], unique=True)

    # Elo has no floor: a track that keeps losing made the duel fail.
    op.drop_constraint("chk_playlist_track_elo_nonnegative", "playlist_track", type_="check")
    op.drop_constraint("chk_comparison_rating_before_nonnegative", "comparison", type_="check")
    op.drop_constraint("chk_comparison_rating_after_nonnegative", "comparison", type_="check")

    op.create_table(
        "rate_limit",
        sa.Column("key", sa.Text(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("hits", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("key"),
    )
    op.create_table(
        "playlist_cover",
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("token", sa.Text(), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_cover_playlist", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("playlist_id"),
        sa.UniqueConstraint("token"),
    )
    op.add_column("playlist", sa.Column("cover_url", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("playlist", "cover_url")
    op.drop_table("playlist_cover")
    op.drop_table("rate_limit")
    op.create_check_constraint(
        "chk_comparison_rating_after_nonnegative", "comparison", "rating_a_after >= 0 AND rating_b_after >= 0"
    )
    op.create_check_constraint(
        "chk_comparison_rating_before_nonnegative", "comparison", "rating_a_before >= 0 AND rating_b_before >= 0"
    )
    op.create_check_constraint("chk_playlist_track_elo_nonnegative", "playlist_track", "elo_rating >= 0")
    op.drop_index("uq_app_user_username_lower", table_name="app_user")
    op.create_unique_constraint("app_user_username_key", "app_user", ["username"])
