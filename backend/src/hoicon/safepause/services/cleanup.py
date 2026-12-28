"""Hạn lưu dữ liệu SafePause. Chạy trong job `retention` hằng ngày và trong `python -m hoicon.ops.data retention`."""

from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import async_sessionmaker

from hoicon.safepause.models import (
    SpAlert,
    SpCheck,
    SpDomainAge,
    SpDrillRun,
    SpIncident,
    SpInvite,
    SpLead,
    SpPauseEvent,
    SpReport,
    SpSession,
)


def _expired(now: datetime) -> dict[str, tuple[type[Any], Any]]:
    """Tên trong báo cáo → (bảng, điều kiện đã quá hạn)."""
    year = now - timedelta(days=365)
    return {
        "sp_checks": (SpCheck, SpCheck.expires_at < now),  # 30 ngày
        "sp_sessions": (SpSession, SpSession.expires_at < now),
        "sp_alerts": (SpAlert, SpAlert.expires_at < now - timedelta(days=30)),
        "sp_invites": (SpInvite, SpInvite.expires_at < now),
        "sp_pause_events": (SpPauseEvent, SpPauseEvent.created_at < year),
        "sp_drill_runs": (  # khách: hết ngày là xóa, kể cả bài bỏ dở
            SpDrillRun,
            (SpDrillRun.created_at < now - timedelta(days=90))
            | (SpDrillRun.user_id.is_(None) & (SpDrillRun.created_at < now - timedelta(days=1))),
        ),
        "sp_incidents": (SpIncident, SpIncident.created_at < year),
        "sp_reports": (SpReport, (SpReport.status == "rejected") & (SpReport.reviewed_at < now - timedelta(days=90))),
        "sp_leads": (SpLead, SpLead.created_at < year),
        "sp_domain_ages": (SpDomainAge, SpDomainAge.fetched_at < now - timedelta(days=30)),
    }


async def purge(sessions: async_sessionmaker, *, now: datetime, dry_run: bool = False) -> dict[str, int]:
    report: dict[str, int] = {}
    for name, (model, where) in _expired(now).items():
        async with sessions.begin() as session:
            if dry_run:
                report[name] = await session.scalar(select(func.count()).select_from(model).where(where)) or 0
            else:
                report[name] = (await session.execute(delete(model).where(where))).rowcount
    return report
