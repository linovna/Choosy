"""Names that several people may have, and a code for the address of a profile.

Revision ID: 20261217_0015
Revises: 20261217_0014
Create Date: 2026-12-17
"""

from __future__ import annotations

import secrets

import sqlalchemy as sa

from alembic import op

revision = "20261217_0015"
down_revision = "20261217_0014"
branch_labels = None
depends_on = None

CHARACTERS = "bcdfghjkmnpqrstvwxz23456789"


def upgrade() -> None:
    op.drop_index("uq_app_user_username_lower", table_name="app_user")
    op.add_column("app_user", sa.Column("code", sa.Text(), nullable=True))
    db = op.get_bind()
    ids = db.scalars(sa.text("SELECT user_id FROM app_user")).all()
    codes: set[str] = set()
    while len(codes) < len(ids):
        codes.add("".join(secrets.choice(CHARACTERS) for _ in range(8)))
    if ids:
        db.execute(
            sa.text(
                "UPDATE app_user SET code = new.code"
                " FROM unnest(CAST(:ids AS integer[]), CAST(:codes AS text[])) AS new (user_id, code)"
                " WHERE app_user.user_id = new.user_id"
            ),
            {"ids": list(ids), "codes": list(codes)},
        )
    op.alter_column("app_user", "code", nullable=False)
    op.create_unique_constraint("uq_app_user_code", "app_user", ["code"])
    # 20 characters at most from now on.
    op.execute("UPDATE app_user SET username = rtrim(left(username, 20)) WHERE length(username) > 20")
    op.execute("UPDATE invite_answer SET name = rtrim(left(name, 20)) WHERE length(name) > 20")


def downgrade() -> None:
    op.execute(
        "UPDATE app_user SET username = username || ' ' || code WHERE EXISTS (SELECT 1 FROM app_user AS other"
        " WHERE lower(other.username) = lower(app_user.username) AND other.user_id < app_user.user_id)"
    )
    op.drop_constraint("uq_app_user_code", "app_user", type_="unique")
    op.drop_column("app_user", "code")
    op.create_index("uq_app_user_username_lower", "app_user", [sa.text("lower(username)")], unique=True)
