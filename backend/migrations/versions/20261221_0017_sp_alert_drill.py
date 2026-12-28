"""sp_alerts.is_drill: lời nhắn diễn tập (spec 061 mục 6, việc B2)

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-21

Diễn tập không bao giờ gắn vòng tin cậy (CHECK), nên không người thân nào nhận nhầm là chuyện thật. Hạ cấp thì xóa các
dòng diễn tập trước khi bỏ cột: mất cột mà còn dòng thì chúng trở thành lời nhắn thật.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0017"
down_revision: str | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sp_alerts", sa.Column("is_drill", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    op.create_check_constraint(
        op.f("ck_sp_alerts_drill_has_no_circle"), "sp_alerts", "NOT is_drill OR circle_id IS NULL"
    )


def downgrade() -> None:
    op.execute("delete from sp_alerts where is_drill")
    op.drop_constraint(op.f("ck_sp_alerts_drill_has_no_circle"), "sp_alerts", type_="check")
    op.drop_column("sp_alerts", "is_drill")
