"""Figures kept on the rankings and the albums, common rankings kept too, and people blocked or reported.

Revision ID: 20261222_0017
Revises: 20261218_0016
Create Date: 2026-12-22
"""

from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op
from app.core.names import plain

revision = "20261222_0017"
down_revision = "20261218_0016"
branch_labels = None
depends_on = None

NOW = sa.text("CURRENT_TIMESTAMP")


def upgrade() -> None:
    op.add_column("playlist", sa.Column("nb_comparisons", sa.Integer(), server_default="0", nullable=False))
    op.add_column("playlist", sa.Column("placement_progress", sa.Double(), server_default="0", nullable=False))
    op.add_column("playlist", sa.Column("nb_rounds", sa.Integer(), server_default="0", nullable=False))
    op.add_column("playlist", sa.Column("is_counted", sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column("album", sa.Column("plain_title", sa.Text(), nullable=True))
    op.add_column("album", sa.Column("plain_artist", sa.Text(), nullable=True))
    op.add_column("album", sa.Column("nb_people", sa.Integer(), server_default="0", nullable=False))

    # The figures of what is already ranked. Written out here: the services will change, not this step.
    op.execute("""
        UPDATE playlist p SET nb_comparisons = t.duels, placement_progress = t.progress, nb_rounds = t.rounds,
            is_counted = p.album_id IS NOT NULL AND NOT p.is_hidden AND t.progress >= 0.4
                AND NOT EXISTS (SELECT 1 FROM playlist_member m WHERE m.playlist_id = p.playlist_id)
                AND EXISTS (SELECT 1 FROM app_user u WHERE u.user_id = p.user_id AND u.is_active AND NOT u.is_guest
                    AND u.visibility = 'public')
        FROM (
            SELECT playlist_id, sum(matches_played) / 2 AS duels,
                coalesce(avg(least(matches_played, 5)::float8) FILTER (WHERE hidden IS NULL) / 5, 0) AS progress,
                coalesce(min(matches_played) FILTER (WHERE hidden IS NULL), 0) AS rounds
            FROM playlist_track GROUP BY playlist_id
        ) t WHERE t.playlist_id = p.playlist_id
    """)
    op.execute("""
        UPDATE album a SET nb_people = c.people
        FROM (SELECT album_id, count(*) AS people FROM playlist WHERE is_counted GROUP BY album_id) c
        WHERE c.album_id = a.album_id
    """)
    album = sa.table("album", *(sa.column(name) for name in ("album_id", "title", "artist")))
    names = [
        {"id": album_id, "plain_title": plain(title), "plain_artist": plain(artist)}
        for album_id, title, artist in op.get_bind().execute(sa.select(album))
    ]
    for start in range(0, len(names), 5000):
        op.get_bind().execute(
            sa.text("""
                UPDATE album SET plain_title = n.plain_title, plain_artist = n.plain_artist
                FROM jsonb_to_recordset(:names) AS n(id bigint, plain_title text, plain_artist text)
                WHERE album_id = n.id
            """).bindparams(sa.bindparam("names", type_=postgresql.JSONB)),
            {"names": names[start : start + 5000]},
        )
    op.alter_column("album", "plain_title", nullable=False)
    op.alter_column("album", "plain_artist", nullable=False)
    op.create_index("idx_playlist_counted", "playlist", ["album_id", "user_id"], postgresql_where=sa.text("is_counted"))
    op.create_index(
        "idx_album_nb_people", "album", [sa.text("nb_people DESC")], postgresql_where=sa.text("nb_people > 0")
    )
    op.create_index("idx_album_plain_artist", "album", ["plain_artist"])

    op.create_table(
        "album_ranking",
        sa.Column("album_id", sa.BigInteger(), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), server_default=NOW, nullable=False),
        sa.Column("tracks", postgresql.JSONB(), nullable=False),
        sa.ForeignKeyConstraint(["album_id"], ["album.album_id"], name="fk_album_ranking_album", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("album_id"),
    )
    op.create_table(
        "block",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("blocked_id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=NOW, nullable=False),
        sa.CheckConstraint("user_id <> blocked_id", name="chk_block_two_people"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_block_user", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["blocked_id"], ["app_user.user_id"], name="fk_block_blocked", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "blocked_id"),
    )
    op.create_index("idx_block_blocked_id", "block", ["blocked_id"])
    op.create_table(
        "report",
        sa.Column("reporter_id", sa.Integer(), nullable=False),
        sa.Column("reported_id", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("details", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=NOW, nullable=False),
        sa.CheckConstraint(
            "reason IN ('content', 'impersonation', 'harassment', 'spam', 'other')", name="chk_report_reason"
        ),
        sa.ForeignKeyConstraint(["reporter_id"], ["app_user.user_id"], name="fk_report_reporter", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["reported_id"], ["app_user.user_id"], name="fk_report_reported", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("reporter_id", "reported_id"),
    )
    op.create_index("idx_report_reported_id", "report", ["reported_id"])


def downgrade() -> None:
    op.drop_table("report")
    op.drop_table("block")
    op.drop_table("album_ranking")
    op.drop_index("idx_album_plain_artist", table_name="album")
    op.drop_index("idx_album_nb_people", table_name="album")
    op.drop_index("idx_playlist_counted", table_name="playlist")
    for column in ("nb_people", "plain_artist", "plain_title"):
        op.drop_column("album", column)
    for column in ("is_counted", "nb_rounds", "placement_progress", "nb_comparisons"):
        op.drop_column("playlist", column)
