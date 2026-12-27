"""Friend requests declined or taken back stay, suggestions are put away, people write to us, a phone has a language.

Revision ID: 20261227_0030
Revises: 20261227_0029
Create Date: 2026-12-27
"""

import sqlalchemy as sa

from alembic import op

revision = "20261227_0030"
down_revision = "20261227_0029"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("device", sa.Column("language", sa.Text(), nullable=True))
    op.add_column("friendship", sa.Column("put_away_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("friendship", sa.Column("taken_back_at", sa.DateTime(timezone=True), nullable=True))
    op.create_table(
        "put_away",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("target_id", sa.BigInteger(), nullable=False),
        sa.Column("friend_id", sa.Integer(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.CheckConstraint("kind IN ('album', 'playlist', 'person')", name="chk_put_away_kind"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_put_away_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "kind", "target_id", "friend_id"),
    )
    op.create_table(
        "feedback",
        sa.Column("feedback_id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("words", sa.Text(), nullable=False),
        sa.Column("app", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.CheckConstraint("kind IN ('idea', 'problem')", name="chk_feedback_kind"),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_feedback_user", ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("feedback_id"),
    )
    op.create_index("idx_feedback_user_id", "feedback", ["user_id"])


def downgrade() -> None:
    op.drop_table("feedback")
    op.drop_table("put_away")
    # Without these columns, they would come back as requests that wait.
    op.execute("DELETE FROM friendship WHERE put_away_at IS NOT NULL OR taken_back_at IS NOT NULL")
    op.drop_column("friendship", "taken_back_at")
    op.drop_column("friendship", "put_away_at")
    op.drop_column("device", "language")
