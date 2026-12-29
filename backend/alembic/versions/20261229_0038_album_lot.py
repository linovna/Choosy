"""Albums can be drawn by lot among all, without reading all of them.

Revision ID: 20261229_0038
Revises: 20261229_0037
Create Date: 2026-12-29
"""

import sqlalchemy as sa

from alembic import op

revision = "20261229_0038"
down_revision = "20261229_0037"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("album", sa.Column("lot", sa.Double(), nullable=False, server_default=sa.text("random()")))
    # The application gives it from now on.
    op.alter_column("album", "lot", server_default=None)
    op.create_index("idx_album_lot", "album", ["lot"])


def downgrade() -> None:
    op.drop_column("album", "lot")
