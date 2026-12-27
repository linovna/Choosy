"""The home page keeps the duel and the song it chose for the day.

Revision ID: 20261227_0031
Revises: 20261227_0030
Create Date: 2026-12-27
"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "20261227_0031"
down_revision = "20261227_0030"
branch_labels = None
depends_on = None


def upgrade() -> None:
    kept = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")
    op.create_table(
        "home_day",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("duel", kept, nullable=True),
        sa.Column("song", kept, nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_home_day_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
    )


def downgrade() -> None:
    op.drop_table("home_day")
