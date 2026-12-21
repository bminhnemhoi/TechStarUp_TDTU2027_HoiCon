"""Sổ đồng ý của SafePause: chỉ ghi thêm. Trạng thái hiện hành = dòng mới nhất của từng mục đích; chưa có dòng = chưa
đồng ý."""

import uuid

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.safepause.models import SpConsent

VERSION = "2026-12-21b"  # phiên bản văn bản ở trang /quyen-rieng-tu
# alert_risk: tự báo vòng tin cậy khi có dấu hiệu lừa; alert_open: báo cả khi vừa mở nút dừng (mức can thiệp, spec 062).
PURPOSES = ("ai_processing", "history", "push", "research", "alert_risk", "alert_open")


async def current(session: AsyncSession, user_id: uuid.UUID) -> dict[str, bool]:
    rows = await session.execute(
        select(SpConsent.purpose, SpConsent.granted)
        .where(SpConsent.user_id == user_id)
        .order_by(SpConsent.purpose, SpConsent.recorded_at.desc(), SpConsent.id.desc())
        .ext(distinct_on(SpConsent.purpose))
    )
    return dict.fromkeys(PURPOSES, False) | {purpose: granted for purpose, granted in rows}


async def record(session: AsyncSession, user_id: uuid.UUID, choices: dict[str, bool]) -> None:
    """Chỉ ghi mục thật sự đổi, để sổ không đầy dòng trùng."""
    now = await current(session, user_id)
    for purpose, granted in choices.items():
        if now[purpose] != granted:
            session.add(SpConsent(user_id=user_id, purpose=purpose, granted=granted, version=VERSION))
    await session.flush()
