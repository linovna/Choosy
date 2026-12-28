"""A duel no longer repeats who played it: a ranking has one owner.

How they answer moves from `playlist_voice` to the ranking. The two songs of a duel are those of its ranking, which
takes the place of two indexes on them.

Revision ID: 20261229_0037
Revises: 20261228_0036
Create Date: 2026-12-29
"""

import sqlalchemy as sa

from alembic import op

revision = "20261229_0037"
down_revision = "20261228_0036"
branch_labels = None
depends_on = None

HABITS = {"strong_gap": "400", "draw_gap": "0", "repeat": "0.5"}


def _no_jit(value: str) -> None:
    """PostgreSQL compiles the queries it believes long: up to 0.4 s, for some that take 10 ms."""
    op.execute(
        f"DO $$ BEGIN EXECUTE format('ALTER ROLE CURRENT_USER IN DATABASE %I {value}', current_database()); END $$"
    )


def upgrade() -> None:
    _no_jit("SET jit = off")
    for name, usual in HABITS.items():
        op.add_column("playlist", sa.Column(name, sa.Double(), nullable=False, server_default=usual))
    op.execute(
        "UPDATE playlist p SET strong_gap = v.strong_gap, draw_gap = v.draw_gap, repeat = v.repeat "
        "FROM playlist_voice v WHERE v.playlist_id = p.playlist_id AND v.user_id = p.user_id"
    )

    # Dropping a column drops its indexes and its constraints.
    op.drop_column("comparison", "voice_id")
    op.drop_column("comparison", "user_id")
    op.drop_table("playlist_voice")
    op.create_index(
        "uq_comparison_key",
        "comparison",
        ["playlist_id", "key"],
        unique=True,
        postgresql_where=sa.text("key IS NOT NULL"),
    )
    for side in ("a", "b"):
        column, name = f"track_{side}_id", f"fk_comparison_track_{side}"
        op.drop_constraint(name, "comparison", type_="foreignkey")
        op.drop_index(f"idx_comparison_track_{side}_id", table_name="comparison")
        # A song that its ranking no longer has, if there ever was one: as if its owner had taken it out.
        op.execute(
            "INSERT INTO playlist_track (playlist_id, track_id, position, hidden) "
            f"SELECT DISTINCT playlist_id, {column}, 0, 'removed' FROM comparison ON CONFLICT DO NOTHING"
        )
        op.create_foreign_key(
            name,
            "comparison",
            "playlist_track",
            ["playlist_id", column],
            ["playlist_id", "track_id"],
            ondelete="CASCADE",
        )

    # The unique constraint on the user and the key does the same.
    op.drop_index("idx_final_comparison_user_id", table_name="final_comparison")


def downgrade() -> None:
    op.create_index("idx_final_comparison_user_id", "final_comparison", ["user_id"])
    for side in ("a", "b"):
        column, name = f"track_{side}_id", f"fk_comparison_track_{side}"
        op.drop_constraint(name, "comparison", type_="foreignkey")
        op.create_foreign_key(name, "comparison", "track", [column], ["track_id"], ondelete="CASCADE")
        op.create_index(f"idx_comparison_track_{side}_id", "comparison", [column])
    op.drop_index("uq_comparison_key", table_name="comparison")

    op.create_table(
        "playlist_voice",
        sa.Column("voice_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        *(sa.Column(name, sa.Double(), nullable=False, server_default=usual) for name, usual in HABITS.items()),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_voice_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_voice_user", ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("voice_id"),
        sa.UniqueConstraint("playlist_id", "user_id", name="uq_playlist_voice_user"),
    )
    op.execute(
        "INSERT INTO playlist_voice (playlist_id, user_id, strong_gap, draw_gap, repeat) "
        "SELECT playlist_id, user_id, strong_gap, draw_gap, repeat FROM playlist"
    )
    op.add_column("comparison", sa.Column("user_id", sa.Integer(), nullable=True))
    op.add_column("comparison", sa.Column("voice_id", sa.Integer(), nullable=True))
    op.execute(
        "UPDATE comparison c SET user_id = v.user_id, voice_id = v.voice_id "
        "FROM playlist_voice v WHERE v.playlist_id = c.playlist_id"
    )
    op.alter_column("comparison", "voice_id", nullable=False)
    op.create_foreign_key("fk_comparison_user", "comparison", "app_user", ["user_id"], ["user_id"], ondelete="SET NULL")
    op.create_foreign_key(
        "fk_comparison_voice", "comparison", "playlist_voice", ["voice_id"], ["voice_id"], ondelete="CASCADE"
    )
    op.create_unique_constraint("uq_comparison_user_key", "comparison", ["user_id", "key"])
    op.create_index("idx_comparison_user_id", "comparison", ["user_id"])
    op.create_index("idx_comparison_voice_id", "comparison", ["voice_id"])
    for name in HABITS:
        op.drop_column("playlist", name)
    _no_jit("RESET jit")
