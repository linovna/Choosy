"""Photos of people, and the drawings they choose.

Revision ID: 20261217_0004
Revises: 20261216_0003
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0004"
down_revision = "20261216_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_photo",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("token", sa.Text(), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_user_photo_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("token"),
    )
    op.add_column("app_user", sa.Column("avatar_design", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("app_user", "avatar_design")
    op.execute("UPDATE app_user SET avatar_url = NULL")
    op.drop_table("user_photo")
