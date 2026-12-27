"""The phones that agreed to be told what others did.

Revision ID: 20261226_0020
Revises: 20261225_0019
Create Date: 2026-12-26
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261226_0020"
down_revision = "20261225_0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "device",
        sa.Column("token", sa.Text(), primary_key=True),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("is_test", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_device_user", ondelete="CASCADE"),
    )
    op.create_index("idx_device_user_id", "device", ["user_id"])


def downgrade() -> None:
    op.drop_table("device")
