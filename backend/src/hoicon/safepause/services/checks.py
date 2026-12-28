"""Lưu và trình bày một lượt kiểm. Khách, hoặc người dùng đã tắt lịch sử: không lưu chữ, không gắn vào tài khoản, chỉ
gắn băm cookie thiết bị để chính họ nhờ người thân xem giúp hay báo sai được."""

import logging
import uuid
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import ColumnElement, and_, false, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.db.ids import new_id
from hoicon.db.session import get_sessionmaker
from hoicon.safepause.deps import Actor, not_found
from hoicon.safepause.engine.check import CheckInput, Outcome
from hoicon.safepause.engine.merge import DISCLAIMER, LABELS
from hoicon.safepause.models import SpCheck

logger = logging.getLogger(__name__)
KEEP = timedelta(days=30)
EXCERPT_MAX = 400


def to_result(outcome: Outcome, check_id: uuid.UUID | None) -> dict[str, Any]:
    verdict, opinion = outcome.verdict, outcome.opinion
    return {
        "id": check_id,
        "stage": outcome.stage,
        "level": verdict.level,
        "label": LABELS[verdict.level],
        "headline": verdict.headline,
        "category": verdict.category,
        "signals": [{"code": s.code, "text": s.text, "quote": s.quote, "by": s.by} for s in verdict.signals],
        "advice": [asdict(advice) for advice in verdict.advice],
        "sources": [asdict(source) for source in verdict.sources],
        "ai": {"used": opinion.used, "reason": opinion.reason},
        "disclaimer": DISCLAIMER,
    }


def from_row(row: SpCheck) -> dict[str, Any]:
    return {
        "id": row.id,
        "stage": "final",
        "level": row.level,
        "label": LABELS[row.level],
        "headline": row.headline,
        "category": row.category,
        "signals": row.signals,
        "advice": row.advice,
        "sources": row.sources,
        "ai": {"used": row.model is not None, "reason": row.ai_reason},
        "disclaimer": DISCLAIMER,
        "kind": row.kind,
        "excerpt": row.excerpt_masked,
        "feedback_correct": row.feedback_correct,
        "created_at": row.created_at,
    }


async def save(
    outcome: Outcome, item: CheckInput, *, channel: str, user_id: uuid.UUID | None, device_hash: str
) -> uuid.UUID | None:
    """⇒ id, hoặc None nếu không lưu được: kết luận đã có thì vẫn phải tới tay người hỏi."""
    result = to_result(outcome, None)
    signals = result["signals"]
    if user_id is None:
        signals = [{**signal, "quote": None} for signal in signals]
    row = SpCheck(
        id=new_id(),
        user_id=user_id,
        device_hash=None if user_id else device_hash,
        channel=channel,
        kind=item.kind,
        excerpt_masked=(item.text.strip()[:EXCERPT_MAX] or None) if user_id else None,
        level=result["level"],
        category=result["category"],
        headline=result["headline"],
        signals=signals,
        advice=result["advice"],
        sources=result["sources"],
        rule_level=outcome.verdict.rule_level,
        ai_level=outcome.verdict.ai_level,
        ai_reason=outcome.opinion.reason,
        model=outcome.opinion.model,
        latency_ms=outcome.latency_ms,
        cost_usd=outcome.opinion.cost_usd,
        expires_at=datetime.now(UTC) + KEEP,
    )
    try:
        async with get_sessionmaker().begin() as session:
            session.add(row)
    except Exception as exc:
        logger.error("không lưu được lượt kiểm: %s", type(exc).__name__)
        return None
    return row.id


def owned_by(actor: Actor) -> ColumnElement[bool]:
    mine: list[ColumnElement[bool]] = [false()]
    if actor.user is not None:
        mine.append(SpCheck.user_id == actor.user.id)
    if actor.device_hash is not None:
        mine.append(and_(SpCheck.user_id.is_(None), SpCheck.device_hash == actor.device_hash))
    return or_(*mine)


async def get_owned(session: AsyncSession, actor: Actor, check_id: uuid.UUID) -> SpCheck:
    row = await session.scalar(
        select(SpCheck).where(SpCheck.id == check_id, owned_by(actor), SpCheck.expires_at > datetime.now(UTC))
    )
    if row is None:  # của người khác cũng là "không thấy": không để dò id
        raise not_found("Không tìm thấy lượt kiểm này.")
    return row
