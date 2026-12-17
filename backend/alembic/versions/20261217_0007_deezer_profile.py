"""The Deezer profile someone imports from.

Revision ID: 20261217_0007
Revises: 20261217_0006
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0007"
down_revision = "20261217_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("deezer_profile_id", sa.BigInteger(), nullable=True))


def downgrade() -> None:
    op.drop_column("app_user", "deezer_profile_id")
