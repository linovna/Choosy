"""The duels of each person by their own days, for the goal of the day and the days in a row.

Revision ID: 20261231_0040
Revises: 20261229_0038
Create Date: 2026-12-31
"""

import sqlalchemy as sa

from alembic import op

revision = "20261231_0040"
down_revision = "20261229_0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "played_day",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("nb_duels", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_played_day_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "day"),
    )
    # The past counts too. Its days are those of universal time, the only ones known.
    op.execute("INSERT INTO played_day SELECT user_id, day, nb_duels FROM activity WHERE nb_duels > 0")


def downgrade() -> None:
    op.drop_table("played_day")
