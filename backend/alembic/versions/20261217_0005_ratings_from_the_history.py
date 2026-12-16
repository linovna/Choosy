"""Ratings refitted on the history: richer answers, a doubt per rating, one voice per person.

Revision ID: 20261217_0005
Revises: 20261217_0004
Create Date: 2026-12-16
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0005"
down_revision = "20261217_0004"
branch_labels = None
depends_on = None

ANSWERS = "result IN ('A+', 'A', 'D', 'B', 'B+', 'S')"


def upgrade() -> None:
    op.create_table(
        "playlist_voice",
        sa.Column("voice_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("strong_gap", sa.DOUBLE_PRECISION(), server_default="400", nullable=False),
        sa.Column("draw_gap", sa.DOUBLE_PRECISION(), server_default="0", nullable=False),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_voice_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_voice_user", ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("voice_id"),
        sa.UniqueConstraint("playlist_id", "user_id", name="uq_playlist_voice_user"),
    )
    op.execute("INSERT INTO playlist_voice (playlist_id, user_id) SELECT DISTINCT playlist_id, user_id FROM comparison")

    op.add_column("comparison", sa.Column("voice_id", sa.Integer(), nullable=True))
    op.execute(
        "UPDATE comparison SET voice_id = v.voice_id FROM playlist_voice v "
        "WHERE v.playlist_id = comparison.playlist_id AND v.user_id IS NOT DISTINCT FROM comparison.user_id"
    )
    op.alter_column("comparison", "voice_id", nullable=False)
    op.create_foreign_key(
        "fk_comparison_voice", "comparison", "playlist_voice", ["voice_id"], ["voice_id"], ondelete="CASCADE"
    )
    op.create_index("idx_comparison_voice_id", "comparison", ["voice_id"])
    op.add_column("comparison", sa.Column("first_heard", sa.Text(), nullable=True))
    op.create_check_constraint("chk_comparison_first_heard", "comparison", "first_heard IN ('A', 'B')")
    op.drop_constraint("chk_comparison_result", "comparison", type_="check")
    op.create_check_constraint("chk_comparison_result", "comparison", ANSWERS)

    op.add_column("playlist_track", sa.Column("doubt", sa.DOUBLE_PRECISION(), server_default="300", nullable=False))
    op.add_column("playlist_track", sa.Column("start_rating", sa.DOUBLE_PRECISION(), nullable=True))
    op.add_column("playlist_track", sa.Column("start_doubt", sa.DOUBLE_PRECISION(), nullable=True))

    op.add_column("playlist", sa.Column("since_refit", sa.Integer(), server_default="0", nullable=False))
    op.add_column("playlist", sa.Column("spread", sa.DOUBLE_PRECISION(), server_default="300", nullable=False))
    op.add_column("playlist", sa.Column("period_started_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("playlist", sa.Column("put_away_up_to", sa.Integer(), server_default="0", nullable=False))
    # The next answer then refits everything: the ratings of the former Elo are replaced.
    op.execute(
        "UPDATE playlist SET since_refit = c.duels, period_started_at = c.first_duel "
        "FROM (SELECT playlist_id, count(*) AS duels, min(created_at) AS first_duel FROM comparison "
        "GROUP BY playlist_id) c WHERE c.playlist_id = playlist.playlist_id"
    )


def downgrade() -> None:
    for column in ("put_away_up_to", "period_started_at", "spread", "since_refit"):
        op.drop_column("playlist", column)
    for column in ("start_doubt", "start_rating", "doubt"):
        op.drop_column("playlist_track", column)
    op.drop_constraint("chk_comparison_result", "comparison", type_="check")
    op.execute("DELETE FROM comparison WHERE result = 'S'")
    op.execute("UPDATE comparison SET result = left(result, 1)")
    op.create_check_constraint("chk_comparison_result", "comparison", "result IN ('A', 'B', 'D')")
    op.drop_column("comparison", "first_heard")
    op.drop_column("comparison", "voice_id")
    op.drop_table("playlist_voice")
