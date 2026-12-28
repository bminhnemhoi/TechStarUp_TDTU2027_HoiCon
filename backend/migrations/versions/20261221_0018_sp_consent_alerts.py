"""sp_consents: thêm mục đích alert_risk, alert_open cho mức can thiệp (spec 062)

Revision ID: 0018
Revises: 0017
Create Date: 2026-12-21

Hạ cấp thì xóa các dòng của hai mục đích mới trước khi siết lại CHECK. Sổ đồng ý chỉ ghi thêm (trigger chặn UPDATE và
DELETE), nên phải tắt trigger trong lúc xóa.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0018"
down_revision: str | None = "0017"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OLD = "purpose IN ('ai_processing', 'history', 'push', 'research')"
NEW = "purpose IN ('ai_processing', 'history', 'push', 'research', 'alert_risk', 'alert_open')"


def upgrade() -> None:
    op.drop_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", type_="check")
    op.create_check_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", NEW)


def downgrade() -> None:
    op.execute("ALTER TABLE sp_consents DISABLE TRIGGER trg_sp_consents_immutable")
    op.execute("DELETE FROM sp_consents WHERE purpose IN ('alert_risk', 'alert_open')")
    op.execute("ALTER TABLE sp_consents ENABLE ALWAYS TRIGGER trg_sp_consents_immutable")
    op.drop_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", type_="check")
    op.create_check_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", OLD)
