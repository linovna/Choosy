"""A ranking can be archived: nothing suggests it any more.

Revision ID: 20261231_0039
Revises: 20261229_0038
Create Date: 2026-12-31
"""

import sqlalchemy as sa

from alembic import op

revision = "20261231_0039"
down_revision = "20261229_0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist", sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column("playlist", "is_archived")
