"""Add users.must_change_password (forced password change after an admin set it).

Revision ID: b7c41e2f9a10
Revises: a6dae3b6ce25
Create Date: 2026-12-14 18:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "b7c41e2f9a10"  # pragma: allowlist secret
down_revision: str | None = "a6dae3b6ce25"  # pragma: allowlist secret
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # server_default false: existing users keep logging in as before.
    op.add_column(
        "users",
        sa.Column("must_change_password", sa.Boolean(), server_default=sa.false(), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("users", "must_change_password")
