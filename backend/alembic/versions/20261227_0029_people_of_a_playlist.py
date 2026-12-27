"""How many people rank each playlist of Deezer, as for the albums.

Revision ID: 20261227_0029
Revises: 20261227_0028
Create Date: 2026-12-27
"""

import sqlalchemy as sa

from alembic import op

revision = "20261227_0029"
down_revision = "20261227_0028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "deezer_playlist",
        sa.Column("deezer_playlist_id", sa.BigInteger(), nullable=False),
        sa.Column("nb_people", sa.Integer(), server_default="0", nullable=False),
        sa.PrimaryKeyConstraint("deezer_playlist_id"),
    )
    op.create_index(
        "idx_playlist_counted_deezer",
        "playlist",
        ["deezer_playlist_id"],
        postgresql_where=sa.text("is_counted AND deezer_playlist_id IS NOT NULL"),
    )
    # What is already ranked. Written out here: the services will change, not this step.
    op.execute("""
        UPDATE playlist p SET is_counted = true
        FROM app_user u
        WHERE u.user_id = p.user_id AND p.deezer_playlist_id IS NOT NULL AND NOT p.is_hidden
            AND p.placement_progress >= 0.4 AND u.is_active AND NOT u.is_guest AND u.visibility = 'public'
    """)
    op.execute("""
        INSERT INTO deezer_playlist (deezer_playlist_id, nb_people)
        SELECT deezer_playlist_id, count(*) FROM playlist
        WHERE is_counted AND deezer_playlist_id IS NOT NULL GROUP BY deezer_playlist_id
    """)


def downgrade() -> None:
    op.execute("UPDATE playlist SET is_counted = false WHERE deezer_playlist_id IS NOT NULL")
    op.drop_index("idx_playlist_counted_deezer", table_name="playlist")
    op.drop_table("deezer_playlist")
