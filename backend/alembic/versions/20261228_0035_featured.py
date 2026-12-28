"""The album of a week and the song of a day are kept together, and can be planned.

Revision ID: 20261228_0035
Revises: 20261228_0033
Create Date: 2026-12-28
"""

import sqlalchemy as sa

from alembic import op

revision = "20261228_0035"
down_revision = "20261228_0033"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "featured",
        sa.Column("kind", sa.String(length=8), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("deezer_id", sa.BigInteger(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("artist", sa.Text(), nullable=False),
        sa.Column("album_id", sa.BigInteger(), nullable=False),
        sa.Column("album", sa.Text(), nullable=False),
        sa.Column("cover_url", sa.Text(), nullable=True),
        sa.Column("is_planned", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("kind", "day"),
    )
    op.create_index("idx_featured_day", "featured", [sa.text("day DESC")])
    op.drop_table("day_song")


def downgrade() -> None:
    op.create_table(
        "day_song",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column("album_id", sa.BigInteger(), nullable=False),
        sa.ForeignKeyConstraint(["track_id"], ["track.track_id"], name="fk_day_song_track", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["album_id"], ["album.album_id"], name="fk_day_song_album", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("day"),
    )
    op.drop_index("idx_featured_day", table_name="featured")
    op.drop_table("featured")
