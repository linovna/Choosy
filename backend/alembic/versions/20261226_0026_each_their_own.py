"""Everyone has a ranking of their own: those that several people made go away, with what someone else played in one.

Revision ID: 20261226_0026
Revises: 20261226_0025
Create Date: 2026-12-26
"""

import sqlalchemy as sa

from alembic import op

revision = "20261226_0026"
down_revision = "20261226_0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        DELETE FROM playlist WHERE playlist_id IN (
            SELECT playlist_id FROM playlist_member
            UNION
            SELECT v.playlist_id FROM playlist_voice v JOIN playlist p USING (playlist_id)
            WHERE v.user_id IS DISTINCT FROM p.user_id
        )
        """
    )
    op.drop_index("idx_playlist_member_user_id", table_name="playlist_member")
    op.drop_table("playlist_member")


def downgrade() -> None:
    op.create_table(
        "playlist_member",
        sa.Column("playlist_id", sa.Integer, nullable=False),
        sa.Column("user_id", sa.Integer, nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], ondelete="CASCADE", name="fk_playlist_member_playlist"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], ondelete="CASCADE", name="fk_playlist_member_user"),
        sa.PrimaryKeyConstraint("playlist_id", "user_id", name="pk_playlist_member"),
    )
    op.create_index("idx_playlist_member_user_id", "playlist_member", ["user_id"])
