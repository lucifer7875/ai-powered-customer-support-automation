"""Add tickets.resolution_message: the message emailed to the customer on resolve.

Revision ID: 5b7c1e9d2a40
Revises: 075231f692b1
Create Date: 2026-12-22 14:00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "5b7c1e9d2a40"  # pragma: allowlist secret
down_revision: str | None = "075231f692b1"  # pragma: allowlist secret
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("tickets", sa.Column("resolution_message", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("tickets", "resolution_message")
