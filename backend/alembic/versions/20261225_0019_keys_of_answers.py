"""A key made by the device for each answer, so that one sent twice counts once.

Revision ID: 20261225_0019
Revises: 20261225_0018
Create Date: 2026-12-25
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261225_0019"
down_revision = "20261225_0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for table in ("comparison", "final_comparison"):
        op.add_column(table, sa.Column("key", sa.Text(), nullable=True))
        op.create_unique_constraint(f"uq_{table}_user_key", table, ["user_id", "key"])


def downgrade() -> None:
    for table in ("comparison", "final_comparison"):
        op.drop_constraint(f"uq_{table}_user_key", table, type_="unique")
        op.drop_column(table, "key")
