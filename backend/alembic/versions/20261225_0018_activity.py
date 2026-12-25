"""Who came and played each day, for the admin pages.

Revision ID: 20261225_0018
Revises: 20261222_0017
Create Date: 2026-12-25
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20261225_0018"
down_revision = "20261222_0017"
branch_labels = None
depends_on = None

TOTALS = (
    "guests",
    "guests_playing",
    "guests_joining",
    "accounts",
    "active",
    "duels",
    "links_opened",
    "links_answered",
)


def upgrade() -> None:
    op.add_column("app_user", sa.Column("joined_on", sa.Date(), nullable=True))
    op.add_column("app_user", sa.Column("was_guest", sa.Boolean(), server_default=sa.false(), nullable=False))
    op.create_table(
        "activity",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("nb_duels", sa.Integer(), server_default="0", nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_activity_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "day"),
    )
    op.create_table(
        "past_day",
        sa.Column("day", sa.Date(), nullable=False),
        *(sa.Column(name, sa.Integer(), server_default="0", nullable=False) for name in TOTALS),
        sa.PrimaryKeyConstraint("day"),
    )

    # What is known of the past: the duels, the last sign-in, and who gave a name to answer a link before their account.
    op.execute("""
        UPDATE app_user u SET joined_on = (u.created_at AT TIME ZONE 'UTC')::date,
            was_guest = EXISTS (SELECT 1 FROM invite_answer a WHERE a.user_id = u.user_id AND a.name IS NOT NULL)
        WHERE NOT u.is_guest
    """)
    op.execute("""
        INSERT INTO activity (user_id, day, nb_duels)
        SELECT user_id, day, sum(duels) FROM (
            SELECT user_id, (created_at AT TIME ZONE 'UTC')::date AS day, count(*) AS duels
            FROM comparison WHERE user_id IS NOT NULL AND result <> 'S' GROUP BY 1, 2
            UNION ALL
            SELECT user_id, (created_at AT TIME ZONE 'UTC')::date, count(*)
            FROM final_comparison WHERE result <> 'S' GROUP BY 1, 2
            UNION ALL
            SELECT user_id, (created_at AT TIME ZONE 'UTC')::date, 0 FROM app_user
            UNION ALL
            SELECT user_id, (last_login_at AT TIME ZONE 'UTC')::date, 0 FROM app_user WHERE last_login_at IS NOT NULL
        ) known GROUP BY 1, 2
    """)
    op.create_index("idx_activity_day", "activity", ["day"])
    op.create_index("idx_app_user_joined_on", "app_user", ["joined_on"])
    op.create_index("idx_app_user_created_at", "app_user", ["created_at"])


def downgrade() -> None:
    op.drop_index("idx_app_user_created_at", table_name="app_user")
    op.drop_index("idx_app_user_joined_on", table_name="app_user")
    op.drop_table("past_day")
    op.drop_table("activity")
    op.drop_column("app_user", "was_guest")
    op.drop_column("app_user", "joined_on")
