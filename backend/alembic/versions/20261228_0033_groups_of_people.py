"""A group is about people: a music is proposed to it, and friends are invited inside the app.

A group about one music becomes one like the others, to which this music is proposed.

Revision ID: 20261228_0033
Revises: 20261227_0032
Create Date: 2026-12-28
"""

import sqlalchemy as sa

from alembic import op

revision = "20261228_0033"
down_revision = "20261227_0032"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "people_group_music",
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=8), nullable=False),
        sa.Column("deezer_id", sa.BigInteger(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("artist", sa.Text(), nullable=True),
        sa.Column("picture_med", sa.Text(), nullable=True),
        sa.Column("picture_big", sa.Text(), nullable=True),
        sa.Column("proposed_by_id", sa.Integer(), nullable=True),
        sa.Column(
            "proposed_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["group_id"], ["people_group.group_id"], name="fk_people_group_music_group", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["proposed_by_id"], ["app_user.user_id"], name="fk_people_group_music_user", ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("group_id", "kind", "deezer_id"),
    )
    op.create_table(
        "people_group_invite",
        sa.Column("group_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("invited_by_id", sa.Integer(), nullable=False),
        sa.Column("invited_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.Column("taken_back_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("put_away_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["group_id"], ["people_group.group_id"], name="fk_people_group_invite_group", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["app_user.user_id"], name="fk_people_group_invite_user", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["invited_by_id"], ["app_user.user_id"], name="fk_people_group_invite_sender", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("group_id", "user_id", "invited_by_id"),
    )
    op.create_index("idx_people_group_invite_user_id", "people_group_invite", ["user_id"])
    op.execute(
        "INSERT INTO people_group_music"
        " (group_id, kind, deezer_id, title, artist, picture_med, picture_big, proposed_at)"
        " SELECT group_id, kind, deezer_id, COALESCE(title, name), artist, picture_med, picture_big, created_at"
        " FROM people_group WHERE kind IS NOT NULL"
    )
    op.drop_constraint("ck_people_group_music", "people_group", type_="check")
    for column in ("kind", "deezer_id", "title", "artist", "picture_med", "picture_big"):
        op.drop_column("people_group", column)


def downgrade() -> None:
    op.add_column("people_group", sa.Column("kind", sa.String(length=8), nullable=True))
    op.add_column("people_group", sa.Column("deezer_id", sa.BigInteger(), nullable=True))
    for column in ("title", "artist", "picture_med", "picture_big"):
        op.add_column("people_group", sa.Column(column, sa.Text(), nullable=True))
    op.create_check_constraint("ck_people_group_music", "people_group", "(kind IS NULL) = (deezer_id IS NULL)")
    op.drop_table("people_group_invite")
    op.drop_table("people_group_music")
