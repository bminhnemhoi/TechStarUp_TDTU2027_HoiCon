"""Cửa duy nhất tới LLM của SafePause: `llm_router` (che PII, `<untrusted>`, trần 4 s, có cấu trúc) + sổ chi theo ngày.

Chi phí ghi vào `sp_llm_spend`, không suy từ `sp_checks`: người dùng xóa lịch sử hay tài khoản không làm trần nới ra."""

import logging
from datetime import datetime
from decimal import Decimal
from functools import lru_cache
from typing import Any

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.agents.llm_router import VN, LlmResult, LlmRouter, Prompt
from hoicon.config import get_settings
from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpLlmSpend

logger = logging.getLogger(__name__)


async def _spent_today(session: AsyncSession) -> Decimal:
    spent = await session.scalar(select(SpLlmSpend.cost_usd).where(SpLlmSpend.day == datetime.now(VN).date()))
    return spent or Decimal(0)


@lru_cache
def get_router() -> LlmRouter:
    """Một router cho cả tiến trình: phần ngân sách đang giữ chỗ (`_in_flight`) phải dùng chung giữa các yêu cầu."""
    settings = get_settings()
    base = LlmRouter.from_settings(settings)
    return LlmRouter(
        base._client,
        settings.llm_fast_model,
        Decimal(str(settings.sp_llm_daily_budget_usd)),
        get_sessionmaker(),
        _spent_today,
    )


async def _record(cost: Decimal) -> None:
    row = insert(SpLlmSpend).values(day=datetime.now(VN).date(), cost_usd=cost, calls=1)
    try:
        async with get_sessionmaker().begin() as session:
            await session.execute(
                row.on_conflict_do_update(
                    index_elements=["day"],
                    set_={"cost_usd": SpLlmSpend.cost_usd + cost, "calls": SpLlmSpend.calls + 1},
                )
            )
    except Exception as exc:  # không ghi được sổ chi ⇒ kêu to nhưng không làm hỏng lượt của người dùng
        logger.error("sp_llm_spend: %s", type(exc).__name__)


async def ask[T: BaseModel](
    *,
    prompt: Prompt,
    context: dict[str, Any],
    output: type[T],
    fallback: T,
    consented: bool,
    untrusted: str | None = None,
    max_tokens: int = 512,
) -> LlmResult[T]:
    result = await get_router().structured(
        prompt=prompt,
        context=context,
        output=output,
        fallback=fallback,
        consented=consented,
        untrusted=untrusted,
        max_tokens=max_tokens,
    )
    if result.cost_usd:
        await _record(result.cost_usd)
    return result
