"""From which countries and with which devices people come, as totals of each day.

Revision ID: 20261226_0022
Revises: 20261226_0021
Create Date: 2026-12-26
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261226_0022"
down_revision = "20261226_0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("activity", sa.Column("has_come", sa.Boolean(), server_default=sa.false(), nullable=False))
    op.create_table(
        "origin",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("kind", sa.String(length=8), nullable=False),
        sa.Column("name", sa.String(length=40), nullable=False),
        sa.Column("people", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("day", "kind", "name"),
    )


def downgrade() -> None:
    op.drop_table("origin")
    op.drop_column("activity", "has_come")
