"""The skin of the large eyes of the app, for whoever earned one. Those earned go in `user_skin` with the others.

Revision ID: 20261217_0013
Revises: 20261217_0012
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0013"
down_revision = "20261217_0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("eyes_skin", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("app_user", "eyes_skin")
