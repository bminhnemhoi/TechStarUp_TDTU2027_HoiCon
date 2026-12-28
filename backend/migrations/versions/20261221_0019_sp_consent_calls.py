"""sp_consents: thêm mục đích alert_call, listen_calls, listen_all cho app Android nghe cuộc gọi (spec 062)

Revision ID: 0019
Revises: 0018
Create Date: 2026-12-21

Hạ cấp thì xóa các dòng của ba mục đích mới trước khi siết lại CHECK (tắt trigger chỉ-ghi-thêm trong lúc xóa).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0019"
down_revision: str | None = "0018"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OLD = "purpose IN ('ai_processing', 'history', 'push', 'research', 'alert_risk', 'alert_open')"
NEW = (
    "purpose IN ('ai_processing', 'history', 'push', 'research', 'alert_risk', 'alert_open', 'alert_call',"
    " 'listen_calls', 'listen_all')"
)


def upgrade() -> None:
    op.drop_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", type_="check")
    op.create_check_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", NEW)


def downgrade() -> None:
    op.execute("ALTER TABLE sp_consents DISABLE TRIGGER trg_sp_consents_immutable")
    op.execute("DELETE FROM sp_consents WHERE purpose IN ('alert_call', 'listen_calls', 'listen_all')")
    op.execute("ALTER TABLE sp_consents ENABLE ALWAYS TRIGGER trg_sp_consents_immutable")
    op.drop_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", type_="check")
    op.create_check_constraint(op.f("ck_sp_consents_purpose"), "sp_consents", OLD)
