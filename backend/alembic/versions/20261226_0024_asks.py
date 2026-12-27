"""Asking a friend to rank an album, and what each person was told on their phone.

Revision ID: 20261226_0024
Revises: 20261226_0023
Create Date: 2026-12-26
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261226_0024"
down_revision = "20261226_0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "invite_ask",
        sa.Column("token", sa.Text(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("asked_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.Column("taken_back_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("put_away_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("token", "user_id"),
        sa.ForeignKeyConstraint(["token"], ["invite.token"], name="fk_invite_ask_invite", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_invite_ask_user", ondelete="CASCADE"),
    )
    op.create_index("idx_invite_ask_user_id", "invite_ask", ["user_id"])
    op.create_table(
        "told_notice",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("key", sa.Text(), nullable=False),
        sa.Column("thread", sa.Text(), nullable=False),
        sa.Column("told_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.PrimaryKeyConstraint("user_id", "key"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_told_notice_user", ondelete="CASCADE"),
    )
    op.add_column("device", sa.Column("utc_offset", sa.SmallInteger(), nullable=True))


def downgrade() -> None:
    op.drop_column("device", "utc_offset")
    op.drop_table("told_notice")
    op.drop_table("invite_ask")
