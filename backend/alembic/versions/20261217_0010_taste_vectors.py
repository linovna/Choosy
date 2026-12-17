"""The taste of each person as a vector, and what it takes to find the closest ones.

Revision ID: 20261217_0010
Revises: 20261217_0009
Create Date: 2026-12-17
"""

from __future__ import annotations

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "20261217_0010"
down_revision = "20261217_0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.create_table(
        "taste_space",
        sa.Column("space_id", sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column("learned_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.Column("nb_people", sa.Integer(), nullable=False),
        sa.Column("overlap", sa.LargeBinary(), nullable=False),
        sa.Column("shape", sa.LargeBinary(), nullable=False),
        sa.Column("close_from", sa.Float(), nullable=False),
        sa.Column("company", JSONB(), nullable=False),
        sa.Column("landmarks", JSONB(), nullable=False),
        sa.PrimaryKeyConstraint("space_id"),
    )
    op.create_table(
        "taste_track",
        sa.Column("track_id", sa.BigInteger(), nullable=False),
        sa.Column("space_id", sa.Integer(), nullable=False),
        sa.Column("taste", Vector(32), nullable=False),
        sa.ForeignKeyConstraint(["track_id"], ["track.track_id"], name="fk_taste_track_track", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["space_id"], ["taste_space.space_id"], name="fk_taste_track_space", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("track_id"),
    )
    op.create_index("idx_taste_track_space_id", "taste_track", ["space_id"])
    op.create_table(
        "taste_person",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("space_id", sa.Integer(), nullable=False),
        sa.Column("taste", Vector(32), nullable=False),
        sa.Column("x", sa.Float(), nullable=False),
        sa.Column("y", sa.Float(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_taste_person_user", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["space_id"], ["taste_space.space_id"], name="fk_taste_person_space", ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("user_id"),
    )
    op.create_index("idx_taste_person_space_id", "taste_person", ["space_id"])
    op.create_index("idx_taste_person_number", "taste_person", ["number"])
    op.create_index(
        "idx_taste_person_taste",
        "taste_person",
        ["taste"],
        postgresql_using="hnsw",
        postgresql_ops={"taste": "vector_ip_ops"},
    )


def downgrade() -> None:
    for table in ("taste_person", "taste_track", "taste_space"):
        op.drop_table(table)
    op.execute("DROP EXTENSION IF EXISTS vector")
