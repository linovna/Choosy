"""Initial schema.

Revision ID: 20261215_0001
Revises:
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0001"
down_revision = None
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
    op.create_table(
        "app_user",
        sa.Column("user_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("username", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("avatar_url", sa.Text(), nullable=True),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("is_suggested", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("visibility", sa.Text(), server_default="public", nullable=False),
        sa.Column("is_guest", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.CheckConstraint("visibility IN ('private', 'friends', 'public')", name="chk_user_visibility"),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("email"),
        sa.UniqueConstraint("username"),
    )
    op.create_table(
        "friendship",
        sa.Column("user_low_id", sa.Integer(), nullable=False),
        sa.Column("user_high_id", sa.Integer(), nullable=False),
        sa.Column("requested_by_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("requested_by_id IN (user_low_id, user_high_id)", name="chk_friendship_requester"),
        sa.CheckConstraint("user_low_id < user_high_id", name="chk_friendship_order"),
        sa.ForeignKeyConstraint(
            ["requested_by_id"], ["app_user.user_id"], name="fk_friendship_requested_by", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_high_id"], ["app_user.user_id"], name="fk_friendship_user_high", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_low_id"], ["app_user.user_id"], name="fk_friendship_user_low", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("user_low_id", "user_high_id"),
    )
    op.create_index("idx_friendship_user_high_id", "friendship", ["user_high_id"])
    op.create_table(
        "playlist",
        sa.Column("playlist_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("album_id", sa.BigInteger(), nullable=True),
        sa.Column("deezer_playlist_id", sa.BigInteger(), nullable=True),
        sa.Column("title", sa.Text(), nullable=True),
        sa.Column("creator", sa.Text(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("nb_tracks", sa.Integer(), nullable=False),
        sa.Column("duration_sec", sa.Integer(), nullable=False),
        sa.Column("picture_med", sa.Text(), nullable=True),
        sa.Column("picture_big", sa.Text(), nullable=True),
        sa.Column("is_hidden", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.Column("synced_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("(album_id IS NULL) = (deezer_playlist_id IS NOT NULL)", name="chk_playlist_source"),
        sa.CheckConstraint("(album_id IS NULL) = (title IS NOT NULL)", name="chk_playlist_title"),
        sa.ForeignKeyConstraint(["album_id"], ["album.album_id"], name="fk_playlist_album"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("playlist_id"),
        sa.UniqueConstraint("user_id", "album_id", name="uq_playlist_user_album"),
        sa.UniqueConstraint("user_id", "deezer_playlist_id", name="uq_playlist_user_deezer"),
    )
    op.create_index("idx_playlist_album_id", "playlist", ["album_id"])
    op.create_table(
        "track",
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("artist", sa.Text(), nullable=False),
        sa.Column("album", sa.Text(), nullable=False),
        sa.Column("album_id", sa.BigInteger(), nullable=True),
        sa.Column("album_position", sa.Integer(), nullable=True),
        sa.Column("duration_sec", sa.Integer(), nullable=False),
        sa.Column("preview_url", sa.Text(), nullable=True),
        sa.Column("cover_url", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["album_id"], ["album.album_id"], name="fk_track_album", ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("track_id"),
    )
    op.create_index("idx_track_album_id", "track", ["album_id"])
    op.create_table(
        "comparison",
        sa.Column("comparison_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("track_a_id", sa.BigInteger(), nullable=False),
        sa.Column("track_b_id", sa.BigInteger(), nullable=False),
        sa.Column("result", sa.Text(), nullable=False),
        sa.Column("rating_a_before", sa.DOUBLE_PRECISION(), nullable=False),
        sa.Column("rating_b_before", sa.DOUBLE_PRECISION(), nullable=False),
        sa.Column("rating_a_after", sa.DOUBLE_PRECISION(), nullable=False),
        sa.Column("rating_b_after", sa.DOUBLE_PRECISION(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.CheckConstraint("result IN ('A', 'B', 'D')", name="chk_comparison_result"),
        sa.CheckConstraint(
            "rating_a_after >= 0 AND rating_b_after >= 0", name="chk_comparison_rating_after_nonnegative"
        ),
        sa.CheckConstraint(
            "rating_a_before >= 0 AND rating_b_before >= 0", name="chk_comparison_rating_before_nonnegative"
        ),
        sa.CheckConstraint("track_a_id <> track_b_id", name="chk_comparison_distinct_tracks"),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_comparison_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["track_a_id"], ["track.track_id"], name="fk_comparison_track_a", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["track_b_id"], ["track.track_id"], name="fk_comparison_track_b", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_comparison_user", ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("comparison_id"),
    )
    op.create_index(
        "idx_comparison_playlist_created_at", "comparison", ["playlist_id", sa.literal_column("created_at DESC")]
    )
    op.create_index("idx_comparison_user_id", "comparison", ["user_id"])
    op.create_table(
        "playlist_member",
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_member_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_member_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("playlist_id", "user_id"),
    )
    op.create_index("idx_playlist_member_user_id", "playlist_member", ["user_id"])
    op.create_table(
        "playlist_track",
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("elo_rating", sa.DOUBLE_PRECISION(), server_default="800", nullable=False),
        sa.Column("matches_played", sa.Integer(), server_default="0", nullable=False),
        sa.Column("wins", sa.Integer(), server_default="0", nullable=False),
        sa.Column("losses", sa.Integer(), server_default="0", nullable=False),
        sa.Column("draws", sa.Integer(), server_default="0", nullable=False),
        sa.Column("hidden", sa.Text(), nullable=True),
        sa.CheckConstraint("hidden IN ('gone', 'removed')", name="chk_playlist_track_hidden"),
        sa.CheckConstraint("elo_rating >= 0", name="chk_playlist_track_elo_nonnegative"),
        sa.CheckConstraint("wins + losses + draws = matches_played", name="chk_playlist_track_match_counts"),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_track_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["track_id"], ["track.track_id"], name="fk_playlist_track_track", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("playlist_id", "track_id"),
    )
    op.create_index(
        "idx_playlist_track_playlist_elo", "playlist_track", ["playlist_id", sa.literal_column("elo_rating DESC")]
    )
    op.create_index("idx_playlist_track_track_id", "playlist_track", ["track_id"])


def downgrade() -> None:
    op.drop_table("playlist_track")
    op.drop_table("playlist_member")
    op.drop_table("comparison")
    op.drop_table("track")
    op.drop_table("playlist")
    op.drop_table("friendship")
    op.drop_table("app_user")
    op.drop_table("album")
