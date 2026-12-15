"""Add app_user.is_private: only friends see a private profile.

0008 is taken by the albums branch. When both are merged, this one comes after it.

Revision ID: 20261215_0009
Revises: 20261215_0007
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0009"
down_revision = "20261215_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("is_private", sa.Boolean(), server_default=sa.text("false"), nullable=False))


def downgrade() -> None:
    op.drop_column("app_user", "is_private")
