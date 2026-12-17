"""The duels of the final, where the best tracks of all the rankings of someone meet.

Revision ID: 20261217_0006
Revises: 20261217_0005
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0006"
down_revision = "20261217_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "final_comparison",
        sa.Column("comparison_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("track_a_id", sa.BigInteger(), nullable=False),
        sa.Column("track_b_id", sa.BigInteger(), nullable=False),
        sa.Column("result", sa.Text(), nullable=False),
        sa.Column("is_last", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.CheckConstraint("result IN ('A+', 'A', 'D', 'B', 'B+', 'S')", name="chk_final_comparison_result"),
        sa.CheckConstraint("track_a_id <> track_b_id", name="chk_final_comparison_distinct_tracks"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_final_comparison_user", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["track_a_id"], ["track.track_id"], name="fk_final_comparison_track_a", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["track_b_id"], ["track.track_id"], name="fk_final_comparison_track_b", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("comparison_id"),
    )
    for column in ("user_id", "track_a_id", "track_b_id"):
        op.create_index(f"idx_final_comparison_{column}", "final_comparison", [column])


def downgrade() -> None:
    op.drop_table("final_comparison")
