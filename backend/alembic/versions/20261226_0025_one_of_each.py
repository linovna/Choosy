"""The skin of each record for whoever wears "One of each".

Revision ID: 20261226_0025
Revises: 20261226_0024
Create Date: 2026-12-26
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261226_0025"
down_revision = "20261226_0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Filled when its owner opens the app: `SkinService.give_one_of_each`.
    op.add_column("playlist", sa.Column("mixed_skin", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("playlist", "mixed_skin")
