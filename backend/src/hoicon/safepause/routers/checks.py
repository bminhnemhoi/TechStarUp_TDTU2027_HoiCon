"""`/v2/checks`: hỏi nhanh, cho cả khách. Kết quả luật tới trước (SSE `rules`), kết quả đủ tới sau (`final`)."""

import logging
from collections.abc import AsyncIterator
from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response, status
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import select

from hoicon.db.session import get_sessionmaker
from hoicon.domain.pii import mask_text
from hoicon.safepause import deps
from hoicon.safepause.deps import Actor, CurrentActor, CurrentUser
from hoicon.safepause.engine.check import CheckInput, Outcome, run
from hoicon.safepause.engine.lookups import HashedRef
from hoicon.safepause.models import SpCheck, SpReport
from hoicon.safepause.schemas import CheckIn, CheckItem, CheckList, CheckResult, FeedbackIn, Ok
from hoicon.safepause.services import checks, quota

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v2/checks", tags=["safepause: hỏi nhanh"])

HARD_LIMIT_PER_IP = 1200


async def _ai_block(actor: Actor, device_hash: str, ip: str, wanted: bool) -> str | None:
    if not wanted:
        return "rules_only"
    return await quota.user_ai_block(actor.user) if actor.user else quota.guest_ai_block(device_hash, ip)


@router.post("", response_model=CheckResult, responses={200: {"content": {"text/event-stream": {}}}})
async def create_check(body: CheckIn, request: Request, actor: CurrentActor) -> Response:
    ip = deps.client_ip(request)
    deps.enforce("checks_ip", ip, HARD_LIMIT_PER_IP, quota.HOUR)
    device_hash, new_device = deps.device_of(actor)
    item = CheckInput(
        kind=body.kind,
        text=mask_text(body.text),  # máy đã che; che lại phòng khi bản web cũ hoặc người gọi thẳng API
        links=body.links,
        refs=[
            *(HashedRef("phone", ref.h1, ref.last3) for ref in body.phones),
            *(HashedRef("account", ref.h1, ref.last3) for ref in body.accounts),
        ],
        ai_block=await _ai_block(actor, device_hash, ip, body.ai),
    )
    keep_for = actor.user.id if actor.user is not None and actor.user.save_history else None

    async def finish(outcome: Outcome) -> dict[str, Any]:
        check_id = await checks.save(outcome, item, channel=body.channel, user_id=keep_for, device_hash=device_hash)
        return CheckResult.model_validate(checks.to_result(outcome, check_id)).model_dump(mode="json")

    async def stream() -> AsyncIterator[str]:
        try:
            async for outcome in run(get_sessionmaker(), item):
                if outcome.stage == "final":
                    yield deps.sse("final", await finish(outcome))
                else:
                    result = CheckResult.model_validate(checks.to_result(outcome, None))
                    yield deps.sse("rules", result.model_dump(mode="json"))
        except Exception as exc:  # đã gửi 200 rồi: báo lỗi trong luồng, không lộ chi tiết
            logger.error("lượt kiểm hỏng giữa chừng: %s", type(exc).__name__)
            yield deps.sse("error", {"detail": "Máy chủ đang bận. Bạn thử lại sau ít phút.", "code": "server_error"})

    response: Response
    if deps.wants_sse(request):
        response = StreamingResponse(stream(), media_type="text/event-stream", headers=deps.SSE_HEADERS)
    else:
        last = [outcome async for outcome in run(get_sessionmaker(), item)][-1]
        response = JSONResponse(await finish(last))
    if new_device is not None:
        deps.set_cookie(response, deps.DEVICE_COOKIE, new_device)
    return response


@router.get("", response_model=CheckList)
async def list_checks(
    user: CurrentUser, limit: Annotated[int, Query(ge=1, le=50)] = 20, before: datetime | None = None
) -> dict[str, Any]:
    query = select(SpCheck).where(SpCheck.user_id == user.id).order_by(SpCheck.created_at.desc()).limit(limit)
    if before is not None:
        query = query.where(SpCheck.created_at < before)
    async with get_sessionmaker()() as session:
        rows = list(await session.scalars(query))
    return {
        "items": [checks.from_row(row) for row in rows],
        "next_before": rows[-1].created_at if len(rows) == limit else None,
    }


@router.get("/{check_id}", response_model=CheckItem)
async def get_check(check_id: UUID, actor: CurrentActor) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        return checks.from_row(await checks.get_owned(session, actor, check_id))


@router.delete("/{check_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_check(check_id: UUID, actor: CurrentActor) -> None:
    async with get_sessionmaker().begin() as session:
        await session.delete(await checks.get_owned(session, actor, check_id))


@router.post("/{check_id}/feedback", response_model=Ok)
async def send_feedback(check_id: UUID, body: FeedbackIn, actor: CurrentActor) -> Ok:
    """Báo kết luận đúng hay sai. "Sai" vào hàng chờ quản trị, mỗi lượt kiểm một phiếu."""
    async with get_sessionmaker().begin() as session:
        row = await checks.get_owned(session, actor, check_id)
        row.feedback_correct = body.correct
        waiting = await session.scalar(
            select(SpReport).where(SpReport.check_id == row.id, SpReport.status == "pending").limit(1)
        )
        if body.correct:
            if waiting is not None:
                await session.delete(waiting)
            return Ok()
        note = mask_text(body.note) if body.note else None
        if waiting is not None:
            waiting.note_masked = note
        else:
            session.add(
                SpReport(
                    user_id=row.user_id, kind="wrong_verdict", category=row.category, check_id=row.id, note_masked=note
                )
            )
    return Ok()
