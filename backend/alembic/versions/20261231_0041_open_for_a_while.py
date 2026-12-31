"""A closed profile can be opened to everyone for a while.

Revision ID: 20261231_0041
Revises: 20261229_0038
Create Date: 2026-12-31
"""

import sqlalchemy as sa

from alembic import op

revision = "20261231_0041"
down_revision = "20261229_0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("open_until", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("app_user", "open_until")
