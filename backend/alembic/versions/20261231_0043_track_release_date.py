"""When a track came out, for those that come from a playlist.

Revision ID: 20261231_0043
Revises: 20261229_0038
Create Date: 2026-12-31
"""

import sqlalchemy as sa

from alembic import op

revision = "20261231_0043"
down_revision = "20261229_0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("track", sa.Column("release_date", sa.Date(), nullable=True))
    op.execute(
        "UPDATE track SET release_date = album.release_date FROM album"
        " WHERE track.album_id = album.album_id AND album.release_date IS NOT NULL"
    )


def downgrade() -> None:
    op.drop_column("track", "release_date")
