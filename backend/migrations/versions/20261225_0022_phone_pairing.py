"""One code pairs a parent's phone and puts it in the family circle of the web account that asked for it (P2-23)."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0022"
down_revision: str | None = "0021"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("pairing_codes", sa.Column("invited_by", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_pairing_codes_invited_by_sp_users", "pairing_codes", "sp_users", ["invited_by"], ["id"], ondelete="CASCADE"
    )
    op.create_index("ix_pairing_codes_invited_by", "pairing_codes", ["invited_by"])
    op.add_column("sp_users", sa.Column("family_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_sp_users_family_id_families", "sp_users", "families", ["family_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index("ix_sp_users_family_id", "sp_users", ["family_id"])


def downgrade() -> None:
    op.drop_column("sp_users", "family_id")
    op.drop_column("pairing_codes", "invited_by")
