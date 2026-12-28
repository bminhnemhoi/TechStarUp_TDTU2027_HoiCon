"""`/v2/drills`: luyện đối đáp với kẻ gian do AI hoặc kịch bản đóng. Khách dùng được.

Mọi phản hồi có `is_drill: true`."""

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Request, Response, status
from sqlalchemy import ColumnElement, and_, false, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.db.session import get_sessionmaker
from hoicon.domain.pii import mask_text
from hoicon.safepause import deps
from hoicon.safepause.deps import Actor, ApiError, CurrentActor, not_found
from hoicon.safepause.models import SpDrillRun
from hoicon.safepause.schemas import DrillList, DrillRunOut, DrillSay, DrillStart
from hoicon.safepause.services import drills, quota

router = APIRouter(prefix="/v2/drills", tags=["safepause: diễn tập"])
HOUR = 3600.0
RUNS_PER_IP, MESSAGES_PER_IP = 300, 1800


@router.get("", response_model=DrillList)
async def list_drills() -> dict[str, Any]:
    items = [row | {"max_turns": drills.MAX_TURNS} for row in drills.scenarios().values()]
    return {"items": items, "notice": drills.NOTICE}


def _line(role: str, text: str) -> dict[str, Any]:
    return {"role": role, "text": text, "at": deps.now().isoformat()}


def _turns_left(messages: list[dict[str, Any]]) -> int:
    return drills.MAX_TURNS - sum(message["role"] == "you" for message in messages)


def _open(run: SpDrillRun) -> bool:
    """Còn nói tiếp được: chưa chấm, còn lượt, và người tập chưa cúp máy (lượt cuối là của kẻ gian)."""
    return run.ended_at is None and _turns_left(run.messages) > 0 and run.messages[-1]["role"] == "scammer"


def _render(
    run: SpDrillRun, *, reason: str | None = None, messages: list[dict[str, Any]] | None = None
) -> dict[str, Any]:
    scenario = drills.scenarios()[run.scenario]
    return {
        "id": run.id,
        "scenario": run.scenario,
        "title": scenario["title"],
        "channel": scenario["channel"],
        "messages": run.messages if messages is None else messages,
        "turns_left": _turns_left(run.messages if messages is None else messages),
        "can_continue": _open(run),
        "ai": {"used": reason is None, "reason": reason},
        "score": run.score,
        "feedback": run.feedback,
        "notice": drills.NOTICE,
    }


def _mine(actor: Actor) -> ColumnElement[bool]:
    mine: list[ColumnElement[bool]] = [false()]
    if actor.user is not None:
        mine.append(SpDrillRun.user_id == actor.user.id)
    if actor.device_hash is not None:
        mine.append(and_(SpDrillRun.user_id.is_(None), SpDrillRun.device_hash == actor.device_hash))
    return or_(*mine)


async def _get(session: AsyncSession, actor: Actor, run_id: UUID) -> SpDrillRun:
    run = await session.scalar(select(SpDrillRun).where(SpDrillRun.id == run_id, _mine(actor)).with_for_update())
    if run is None or run.scenario not in drills.scenarios():
        raise not_found("Không tìm thấy bài tập này.")
    return run


@router.post("/runs", response_model=DrillRunOut, status_code=status.HTTP_201_CREATED)
async def start_run(body: DrillStart, request: Request, response: Response, actor: CurrentActor) -> dict[str, Any]:
    deps.enforce("drill_runs_ip", deps.client_ip(request), RUNS_PER_IP, HOUR)
    scenario = drills.scenarios().get(body.scenario)
    if scenario is None:
        raise not_found("Chưa có bài tập này.")
    device_hash, new_device = deps.device_of(actor)
    run = SpDrillRun(
        user_id=actor.user.id if actor.user is not None else None,
        device_hash=None if actor.user is not None else device_hash,
        scenario=scenario["id"],
        messages=[_line("scammer", scenario["lines"][0])],
        is_drill=True,
    )
    async with get_sessionmaker().begin() as session:
        session.add(run)
    if new_device is not None:
        deps.set_cookie(response, deps.DEVICE_COOKIE, new_device)
    return _render(run, reason="not_needed")  # câu mở đầu luôn là câu soạn sẵn


@router.post("/runs/{run_id}/messages", response_model=DrillRunOut)
async def say(run_id: UUID, body: DrillSay, request: Request, actor: CurrentActor) -> dict[str, Any]:
    """Một lượt: người tập nói, kẻ gian đáp. Người tập cúp máy hoặc hết lượt thì không có câu đáp."""
    ip = deps.client_ip(request)
    deps.enforce("drill_messages_ip", ip, MESSAGES_PER_IP, HOUR)
    text = mask_text(body.text)
    async with get_sessionmaker().begin() as session:
        run = await _get(session, actor, run_id)
        if not _open(run):
            raise ApiError(409, "drill_over", "Bài tập này đã xong. Bấm xem nhận xét nhé.")
        run.messages = [*run.messages, _line("you", text)]
        scenario, so_far = drills.scenarios()[run.scenario], run.messages
    if drills.hung_up(text) or _turns_left(so_far) <= 0:
        return _render(run, reason="not_needed")

    if not body.ai:
        block = "rules_only"
    elif actor.user is not None:
        block = await quota.user_ai_block(actor.user)
    else:
        block = quota.guest_ai_block(run.device_hash or "", ip)
    line, reason = await drills.next_line(scenario, so_far, ai_block=block)
    async with get_sessionmaker().begin() as session:  # gọi AI ngoài giao dịch; khóa lại rồi mới nối câu đáp
        run = await _get(session, actor, run_id)
        if run.ended_at is None and len(run.messages) == len(so_far):
            run.messages = [*run.messages, _line("scammer", line)]
        return _render(run, reason=reason)


@router.post("/runs/{run_id}/finish", response_model=DrillRunOut)
async def finish(run_id: UUID, actor: CurrentActor) -> dict[str, Any]:
    """Chấm bằng luật. Khách, hoặc người đã tắt lịch sử: trả hội thoại lần này rồi bỏ, chỉ giữ điểm."""
    async with get_sessionmaker().begin() as session:
        run = await _get(session, actor, run_id)
        if run.ended_at is not None:
            return _render(run, reason="not_needed")
        messages = run.messages
        run.score, run.feedback = drills.grade(drills.scenarios()[run.scenario], messages)
        run.ended_at = deps.now()
        out = _render(run, reason="not_needed", messages=messages)
        if actor.user is None or not actor.user.save_history:
            run.messages = []
            run.feedback = run.feedback | {"good": [], "watch": []}  # trích lời người tập nằm ở đây
        return out
