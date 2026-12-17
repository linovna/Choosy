"""Links that invite to compare a ranking, and the social networks of people.

Revision ID: 20261217_0009
Revises: 20261217_0008
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261217_0009"
down_revision = "20261217_0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "invite",
        sa.Column("token", sa.Text(), nullable=False),
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("befriends", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_invite_playlist", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("token"),
        sa.UniqueConstraint("playlist_id", "befriends", name="uq_invite_playlist_befriends"),
    )
    op.add_column("app_user", sa.Column("instagram", sa.Text(), nullable=True))
    op.add_column("app_user", sa.Column("tiktok", sa.Text(), nullable=True))
    op.add_column("app_user", sa.Column("snapchat", sa.Text(), nullable=True))


def downgrade() -> None:
    for column in ("snapchat", "tiktok", "instagram"):
        op.drop_column("app_user", column)
    op.drop_table("invite")
