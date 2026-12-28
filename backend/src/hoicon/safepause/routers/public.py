"""Số liệu công khai (đếm thật từ DB) và bảng gói."""

import time
from typing import Any

from fastapi import APIRouter
from sqlalchemy import func, select

from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import OfficialDomain, SpCheck, ThreatDomain
from hoicon.safepause.schemas import PlanList, PublicStats
from hoicon.safepause.services.plans import PAYMENT_NOTE, PLANS

router = APIRouter(prefix="/v2", tags=["safepause: công khai"])
CACHE_S = 300.0
_cache: tuple[float, dict[str, Any]] | None = None


@router.get("/stats/public", response_model=PublicStats)
async def public_stats() -> dict[str, Any]:
    """`checks`: số lượt kiểm còn lưu (30 ngày gần nhất)."""
    global _cache
    if _cache is None or time.monotonic() - _cache[0] > CACHE_S:  # đếm 400.000 dòng: không làm ở mỗi lượt xem
        async with get_sessionmaker()() as session:
            threats, updated = (
                await session.execute(
                    select(func.count(), func.max(ThreatDomain.last_seen)).where(ThreatDomain.active.is_(True))
                )
            ).one()
            _cache = (
                time.monotonic(),
                {
                    "threat_domains": threats,
                    "official_domains": await session.scalar(select(func.count()).select_from(OfficialDomain)),
                    "checks": await session.scalar(select(func.count()).select_from(SpCheck)),
                    "data_updated_at": updated,
                },
            )
    return _cache[1]


def reset_cache() -> None:
    global _cache
    _cache = None


@router.get("/plans", response_model=PlanList)
async def list_plans() -> dict[str, Any]:
    return {"items": list(PLANS.values()), "note": PAYMENT_NOTE}
