"""Indexes: the duels of a track can be found, and the one on ratings, which slowed every duel down, goes.

Revision ID: 20261216_0003
Revises: 20261215_0002
Create Date: 2026-12-16
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261216_0003"
down_revision = "20261215_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("idx_comparison_track_a_id", "comparison", ["track_a_id"])
    op.create_index("idx_comparison_track_b_id", "comparison", ["track_b_id"])
    op.drop_index("idx_playlist_track_playlist_elo", table_name="playlist_track")


def downgrade() -> None:
    op.create_index(
        "idx_playlist_track_playlist_elo", "playlist_track", ["playlist_id", sa.literal_column("elo_rating DESC")]
    )
    op.drop_index("idx_comparison_track_b_id", table_name="comparison")
    op.drop_index("idx_comparison_track_a_id", table_name="comparison")
