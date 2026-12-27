"""Groups of people who put their rankings together, and how often Deezer is opened from here.

Revision ID: 20261227_0027
Revises: 20261226_0026
Create Date: 2026-12-27
"""

import sqlalchemy as sa

from alembic import op

revision = "20261227_0027"
down_revision = "20261226_0026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    now = sa.func.current_timestamp()
    op.create_table(
        "people_group",
        sa.Column("group_id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.Text(), nullable=False, unique=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("plain_name", sa.Text(), nullable=False),
        sa.Column("is_open", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("kind", sa.String(8), nullable=True),
        sa.Column("deezer_id", sa.BigInteger(), nullable=True),
        sa.Column("title", sa.Text(), nullable=True),
        sa.Column("artist", sa.Text(), nullable=True),
        sa.Column("picture_med", sa.Text(), nullable=True),
        sa.Column("picture_big", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
        sa.CheckConstraint("(kind IS NULL) = (deezer_id IS NULL)", name="ck_people_group_music"),
    )
    op.create_index("idx_people_group_plain_name", "people_group", ["plain_name"])
    op.create_table(
        "people_group_member",
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=now, nullable=False),
        sa.Column("removed_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("group_id", "user_id"),
        sa.ForeignKeyConstraint(
            ["group_id"], ["people_group.group_id"], name="fk_people_group_member_group", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["app_user.user_id"], name="fk_people_group_member_user", ondelete="CASCADE"
        ),
    )
    op.create_index("idx_people_group_member_user_id", "people_group_member", ["user_id"])
    op.create_table(
        "deezer_opening",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("kind", sa.String(8), nullable=False),
        sa.Column("times", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("day", "kind"),
    )


def downgrade() -> None:
    op.drop_table("deezer_opening")
    op.drop_table("people_group_member")
    op.drop_table("people_group")
