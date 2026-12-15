"""Initial schema for music rankings v1."""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy import Identity
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "20260324_0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "app_user",
        sa.Column("user_id", sa.Integer(), Identity(always=False), nullable=False),
        sa.Column("username", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("avatar_url", sa.Text(), nullable=True),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("username"),
        sa.UniqueConstraint("email"),
    )

    op.create_table(
        "track",
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("artist", sa.Text(), nullable=False),
        sa.Column("album", sa.Text(), nullable=False),
        sa.Column("duration_sec", sa.Integer(), nullable=False),
        sa.Column("preview_url", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("track_id"),
    )

    op.create_table(
        "playlist",
        sa.Column("playlist_id", sa.Integer(), Identity(always=False), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("deezer_playlist_id", sa.BigInteger(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("nb_tracks", sa.Integer(), nullable=False),
        sa.Column("duration_sec", sa.Integer(), nullable=False),
        sa.Column("picture_med", sa.Text(), nullable=True),
        sa.Column("picture_big", sa.Text(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("playlist_id"),
        sa.UniqueConstraint("user_id", "deezer_playlist_id", name="uq_playlist_user_deezer"),
    )
    op.create_index("idx_playlist_user_id", "playlist", ["user_id"], unique=False)

    op.create_table(
        "playlist_track",
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column(
            "elo_rating", postgresql.DOUBLE_PRECISION(precision=53), server_default=sa.text("800"), nullable=False
        ),
        sa.Column("matches_played", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("wins", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("losses", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("draws", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.CheckConstraint("elo_rating >= 0", name="chk_playlist_track_elo_nonnegative"),
        sa.CheckConstraint("wins + losses + draws = matches_played", name="chk_playlist_track_match_counts"),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_track_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["track_id"], ["track.track_id"], name="fk_playlist_track_track", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("playlist_id", "track_id"),
    )
    op.create_index("idx_playlist_track_playlist_id", "playlist_track", ["playlist_id"], unique=False)
    op.create_index("idx_playlist_track_track_id", "playlist_track", ["track_id"], unique=False)
    op.create_index(
        "idx_playlist_track_playlist_elo",
        "playlist_track",
        ["playlist_id", "elo_rating"],
        unique=False,
        postgresql_ops={"elo_rating": "DESC"},
    )

    op.create_table(
        "comparison",
        sa.Column("comparison_id", sa.Integer(), Identity(always=False), nullable=False),
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("track_a_id", sa.BigInteger(), nullable=False),
        sa.Column("track_b_id", sa.BigInteger(), nullable=False),
        sa.Column("result", sa.Text(), nullable=False),
        sa.Column("rating_a_before", postgresql.DOUBLE_PRECISION(precision=53), nullable=False),
        sa.Column("rating_b_before", postgresql.DOUBLE_PRECISION(precision=53), nullable=False),
        sa.Column("rating_a_after", postgresql.DOUBLE_PRECISION(precision=53), nullable=False),
        sa.Column("rating_b_after", postgresql.DOUBLE_PRECISION(precision=53), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False
        ),
        sa.CheckConstraint("result IN ('A', 'B', 'D')", name="chk_comparison_result"),
        sa.CheckConstraint("track_a_id <> track_b_id", name="chk_comparison_distinct_tracks"),
        sa.CheckConstraint(
            "rating_a_before >= 0 AND rating_b_before >= 0", name="chk_comparison_rating_before_nonnegative"
        ),
        sa.CheckConstraint(
            "rating_a_after >= 0 AND rating_b_after >= 0", name="chk_comparison_rating_after_nonnegative"
        ),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_comparison_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["track_a_id"], ["track.track_id"], name="fk_comparison_track_a", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["track_b_id"], ["track.track_id"], name="fk_comparison_track_b", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("comparison_id"),
    )
    op.create_index("idx_comparison_playlist_id", "comparison", ["playlist_id"], unique=False)
    op.create_index(
        "idx_comparison_playlist_created_at",
        "comparison",
        ["playlist_id", "created_at"],
        unique=False,
        postgresql_ops={"created_at": "DESC"},
    )


def downgrade() -> None:
    op.drop_index("idx_comparison_playlist_created_at", table_name="comparison")
    op.drop_index("idx_comparison_playlist_id", table_name="comparison")
    op.drop_table("comparison")

    op.drop_index("idx_playlist_track_playlist_elo", table_name="playlist_track")
    op.drop_index("idx_playlist_track_track_id", table_name="playlist_track")
    op.drop_index("idx_playlist_track_playlist_id", table_name="playlist_track")
    op.drop_table("playlist_track")

    op.drop_index("idx_playlist_user_id", table_name="playlist")
    op.drop_table("playlist")

    op.drop_table("track")
    op.drop_table("app_user")
