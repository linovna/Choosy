"""Nobody has a photo any more: everyone is shown by their drawing.

Revision ID: 20261228_0036
Revises: 20261228_0035
Create Date: 2026-12-28
"""

import sqlalchemy as sa

from alembic import op

revision = "20261228_0036"
down_revision = "20261228_0035"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_table("user_photo")
    op.drop_column("app_user", "avatar_url")


def downgrade() -> None:
    op.add_column("app_user", sa.Column("avatar_url", sa.Text(), nullable=True))
    op.create_table(
        "user_photo",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("token", sa.Text(), nullable=False),
        sa.Column("content", sa.LargeBinary(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_user_photo_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("token"),
    )
