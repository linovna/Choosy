"""Add playlist.synced_at (last time the tracks were taken from Deezer).

Revision ID: 20261215_0005
Revises: 20261215_0004
Create Date: 2026-12-15
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261215_0005"
down_revision = "20261215_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "playlist",
        sa.Column("synced_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
    )
    # Until now, the date of the import is the best known.
    op.execute("UPDATE playlist SET synced_at = created_at")


def downgrade() -> None:
    op.drop_column("playlist", "synced_at")
