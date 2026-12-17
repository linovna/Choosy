"""The skins of the records: those each person earned, and the one they chose.

Revision ID: 20261217_0008
Revises: 20261217_0007
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0008"
down_revision = "20261217_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("record_skin", sa.Text(), nullable=True))
    op.create_table(
        "user_skin",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("skin", sa.Text(), nullable=False),
        sa.Column("is_seen", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("earned_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_user_skin_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "skin"),
    )


def downgrade() -> None:
    op.drop_table("user_skin")
    op.drop_column("app_user", "record_skin")
