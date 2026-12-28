"""Several members may manage a group.

Those that exist need nothing: without a named manager, the oldest member manages.

Revision ID: 20261227_0028
Revises: 20261227_0027
Create Date: 2026-12-27
"""

import sqlalchemy as sa

from alembic import op

revision = "20261227_0028"
down_revision = "20261227_0027"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "people_group_member", sa.Column("is_manager", sa.Boolean(), server_default=sa.false(), nullable=False)
    )


def downgrade() -> None:
    op.drop_column("people_group_member", "is_manager")
