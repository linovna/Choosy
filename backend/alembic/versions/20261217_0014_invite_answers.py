"""Who answered a link.

Revision ID: 20261217_0014
Revises: 20261217_0013
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0014"
down_revision = "20261217_0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "invite_answer",
        sa.Column("token", sa.Text(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.Column("answered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("seen_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["token"], ["invite.token"], name="fk_invite_answer_invite", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_invite_answer_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("token", "user_id"),
    )
    op.create_index("idx_invite_answer_user_id", "invite_answer", ["user_id"])


def downgrade() -> None:
    op.drop_table("invite_answer")
