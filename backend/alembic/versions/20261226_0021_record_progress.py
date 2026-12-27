"""How far each ranking is from its next record, counting each duel.

Revision ID: 20261226_0021
Revises: 20261226_0020
Create Date: 2026-12-26
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261226_0021"
down_revision = "20261226_0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("playlist", sa.Column("record_progress", sa.Double(), server_default="0", nullable=False))
    # Written out here: the services will change, not this step.
    op.execute("""
        UPDATE playlist p SET record_progress = t.progress
        FROM (
            SELECT playlist_id, CASE
                WHEN MIN(matches_played) < 5 THEN AVG(LEAST(matches_played, 5)::float) / 5
                WHEN MIN(matches_played) < 10 THEN (AVG(LEAST(matches_played, 10)::float) - 5) / 5
                WHEN MIN(matches_played) < 20 THEN (AVG(LEAST(matches_played, 20)::float) - 10) / 10
                ELSE 1 END AS progress
            FROM playlist_track WHERE hidden IS NULL GROUP BY playlist_id
        ) t
        WHERE t.playlist_id = p.playlist_id
    """)


def downgrade() -> None:
    op.drop_column("playlist", "record_progress")
