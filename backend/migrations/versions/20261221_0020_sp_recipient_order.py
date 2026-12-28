"""Optional recipient order within an existing circle (PR #32)."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0020"
down_revision: str | None = "0019"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sp_circle_members", sa.Column("priority", sa.SmallInteger(), nullable=True))
    op.create_check_constraint(op.f("ck_sp_circle_members_priority"), "sp_circle_members", "priority BETWEEN 1 AND 3")


def downgrade() -> None:
    op.drop_constraint(op.f("ck_sp_circle_members_priority"), "sp_circle_members", type_="check")
    op.drop_column("sp_circle_members", "priority")
