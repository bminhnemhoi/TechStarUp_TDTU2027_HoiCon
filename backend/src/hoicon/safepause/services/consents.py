"""Sổ đồng ý của SafePause: chỉ ghi thêm. Trạng thái hiện hành = dòng mới nhất của từng mục đích; chưa có dòng = chưa
đồng ý."""

import uuid

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.safepause.models import SpAlert, SpConsent

VERSION = "2027-01-02"  # phiên bản văn bản ở trang /quyen-rieng-tu
# Hai mục này chỉ bật được trong app Android, người dùng đọc văn bản nằm trong app: `Store.LISTEN_TEXT_VERSION`.
APP_TEXT = {"listen_calls": "2026-12-21c", "listen_all": "2026-12-21c"}
# Mức can thiệp (spec 062): alert_risk tự báo vòng tin cậy khi có dấu hiệu lừa; alert_open báo khi vừa mở nút dừng;
# alert_call báo khi nghe máy số lạ (app Android). listen_calls / listen_all: app Android nghe cuộc gọi số lạ / mọi
# cuộc gọi trên máy, không ghi âm.
AUTO_PURPOSE = {"risk": "alert_risk", "open": "alert_open", "call": "alert_call"}
PURPOSES = (
    "ai_processing",
    "history",
    "push",
    "research",
    "alert_risk",
    "alert_open",
    "alert_call",
    "listen_calls",
    "listen_all",
)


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
            version = APP_TEXT.get(purpose, VERSION)
            session.add(SpConsent(user_id=user_id, purpose=purpose, granted=granted, version=version))
    revoked = [mode for mode, purpose in AUTO_PURPOSE.items() if choices.get(purpose) is False]
    if revoked:
        await session.execute(
            update(SpAlert)
            .where(SpAlert.from_user == user_id, SpAlert.auto_mode.in_(revoked), SpAlert.next_recipient_at.is_not(None))
            .values(next_recipient_at=None, pending_members=None)
        )
    await session.flush()
