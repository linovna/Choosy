"""The Apple accounts that open an account here.

Revision ID: 20261226_0023
Revises: 20261226_0022
Create Date: 2026-12-26
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261226_0023"
down_revision = "20261226_0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "apple_account",
        sa.Column("sub", sa.Text(), primary_key=True),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("refresh_token", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_apple_account_user", ondelete="CASCADE"),
    )
    op.create_index("idx_apple_account_user_id", "apple_account", ["user_id"])


def downgrade() -> None:
    op.drop_table("apple_account")
