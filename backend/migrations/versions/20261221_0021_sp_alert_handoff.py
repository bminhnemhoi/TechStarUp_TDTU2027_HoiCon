"""Persist the next recipient deadline with the alert (PR #32)."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY, UUID

revision: str = "0021"
down_revision: str | None = "0020"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sp_alerts", sa.Column("notified_members", ARRAY(UUID), nullable=True))
    op.add_column("sp_alerts", sa.Column("pending_members", ARRAY(UUID), nullable=True))
    op.add_column("sp_alerts", sa.Column("next_recipient_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("sp_alerts", sa.Column("auto_mode", sa.String(8), nullable=True))
    op.create_index(
        "ix_sp_alerts_due",
        "sp_alerts",
        ["next_recipient_at"],
        postgresql_where=sa.text("next_recipient_at IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("ix_sp_alerts_due", table_name="sp_alerts")
    for name in ("auto_mode", "next_recipient_at", "pending_members", "notified_members"):
        op.drop_column("sp_alerts", name)
