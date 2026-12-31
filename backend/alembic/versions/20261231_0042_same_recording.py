"""A song keeps its ranking when Deezer gives it another number.

Revision ID: 20261231_0042
Revises: 20261229_0038
Create Date: 2026-12-31
"""

import sqlalchemy as sa

from alembic import op

revision = "20261231_0042"
down_revision = "20261229_0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("track", sa.Column("isrc", sa.Text(), nullable=True))
    op.add_column("playlist_track", sa.Column("former_track_id", sa.BigInteger(), nullable=True))


def downgrade() -> None:
    op.drop_column("playlist_track", "former_track_id")
    op.drop_column("track", "isrc")
