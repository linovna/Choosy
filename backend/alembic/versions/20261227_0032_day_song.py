"""One song a day, the same for everyone.

Revision ID: 20261227_0032
Revises: 20261227_0031
Create Date: 2026-12-27
"""

import sqlalchemy as sa

from alembic import op

revision = "20261227_0032"
down_revision = "20261227_0031"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "day_song",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column("album_id", sa.BigInteger(), nullable=False),
        sa.ForeignKeyConstraint(["track_id"], ["track.track_id"], name="fk_day_song_track", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["album_id"], ["album.album_id"], name="fk_day_song_album", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("day"),
    )


def downgrade() -> None:
    op.drop_table("day_song")
