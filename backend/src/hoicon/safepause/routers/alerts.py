"""`/v2/alerts` (người gửi, kể cả khách, và vòng tin cậy) và `/v2/shared/{token}` (người thân cầm link, không cần tài
khoản)."""

from datetime import UTC, datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Path, Query, Request, Response, status
from sqlalchemy import func, or_, select, update

from hoicon.db.session import get_sessionmaker
from hoicon.safepause import deps
from hoicon.safepause.deps import ApiError, CurrentActor, CurrentUser
from hoicon.safepause.models import SpAlert, SpAlertReply, SpCircle
from hoicon.safepause.schemas import (
    AlertCreated,
    AlertIn,
    AlertList,
    AlertOut,
    MemberReplyIn,
    Ok,
    PublicReplyIn,
    SharedAlert,
)
from hoicon.safepause.services import alerts, checks, consents, notify

router = APIRouter(prefix="/v2", tags=["safepause: hỏi người thân"])

Token = Annotated[str, Path(min_length=20, max_length=100)]
HOUR = 3600.0
ALERTS_PER_SENDER, ALERTS_PER_IP = 20, 300
SHARED_READS_PER_IP, SHARED_REPLIES_PER_IP = 1200, 60
MAX_REPLIES = 20
MAX_LINK_REPLIES = 3  # người cầm link không chiếm hết chỗ: thành viên vòng tin cậy luôn còn ≥ 17 chỗ


@router.post("/alerts", response_model=AlertCreated, status_code=status.HTTP_201_CREATED)
async def create_alert(body: AlertIn, request: Request, response: Response, actor: CurrentActor) -> dict[str, Any]:
    device_hash, new_device = deps.device_of(actor)
    sender = str(actor.user.id) if actor.user is not None else device_hash
    deps.enforce("alerts_ip", deps.client_ip(request), ALERTS_PER_IP, HOUR)
    deps.enforce(
        "alerts", sender, ALERTS_PER_SENDER, HOUR, "Bạn vừa gửi nhiều lời nhắn. Gọi thẳng cho người thân sẽ nhanh hơn."
    )
    token, token_hash = deps.new_token()
    async with get_sessionmaker().begin() as session:
        if (
            body.auto is not None
        ):  # máy tự gửi: chỉ khi sổ đồng ý đang bật đúng mục đích, đọc ở máy chủ chứ không tin máy
            if actor.user is None or body.is_drill:
                raise ApiError(
                    422, "auto_not_allowed", "Lời nhắn tự động chỉ dành cho tài khoản, không dùng khi diễn tập."
                )
            if not (await consents.current(session, actor.user.id))[consents.AUTO_PURPOSE[body.auto]]:
                raise ApiError(403, "no_consent", "Bạn chưa bật tự báo người thân trong Cài đặt.")
        check = await checks.get_owned(session, actor, body.check_id) if body.check_id is not None else None
        circle_id = None
        if actor.user is not None and not body.is_drill:  # diễn tập không tới vòng tin cậy
            circle_id = await session.scalar(select(SpCircle.id).where(SpCircle.owner_id == actor.user.id))
        alert = SpAlert(
            check_id=check.id if check is not None else None,
            circle_id=circle_id,
            from_user=actor.user.id if actor.user is not None else None,
            from_device_hash=None if actor.user is not None else device_hash,
            kind=body.kind,
            summary_masked=alerts.summarize(body.kind, check, body.message, is_drill=body.is_drill, auto=body.auto),
            # app Android chỉ tự gửi `risk` khi luật trên máy đã thấy nhiều dấu hiệu (Spotter mức HIGH)
            level=check.level if check is not None else "high" if body.auto == "risk" else "unknown",
            category=check.category if check is not None else None,
            share_token_hash=token_hash,
            is_drill=body.is_drill,
            auto_mode=body.auto,
            expires_at=datetime.now(UTC) + alerts.TTL,
        )
        recipient = await notify.take_recipient(session, alert)
        session.add(alert)
    delivered = await notify.alert_created(alert, actor.user, recipient)
    if new_device is not None:
        deps.set_cookie(response, deps.DEVICE_COOKIE, new_device)
    return {
        "id": alert.id,
        "share_url": f"/x/{token}",
        "delivered": {"push": delivered},
        "expires_at": alert.expires_at,
    }


@router.get("/alerts", response_model=AlertList)
async def list_alerts(user: CurrentUser, limit: Annotated[int, Query(ge=1, le=50)] = 20) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        rows = await session.scalars(
            select(SpAlert)
            .where(or_(SpAlert.from_user == user.id, alerts.circles_of(user.id)))
            .order_by(SpAlert.created_at.desc())
            .limit(limit)
        )
        return {"items": await alerts.render(session, list(rows), deps.Actor(user, None, None))}


@router.get("/alerts/{alert_id}", response_model=AlertOut)
async def get_alert(alert_id: UUID, actor: CurrentActor) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        alert = await alerts.get_visible(session, actor, alert_id)
        return (await alerts.render(session, [alert], actor))[0]


@router.post("/alerts/{alert_id}/seen", status_code=status.HTTP_204_NO_CONTENT)
async def mark_seen(alert_id: UUID, user: CurrentUser) -> None:
    """Chỉ người đã tới lượt mới dừng được lần báo tiếp theo. GET không thay đổi trạng thái."""
    async with get_sessionmaker().begin() as session:
        matched = await session.scalar(
            update(SpAlert)
            .where(
                SpAlert.id == alert_id,
                SpAlert.from_user != user.id,
                alerts.circles_of(user.id),
                SpAlert.expires_at > func.now(),
            )
            .values(next_recipient_at=None, pending_members=None)
            .returning(SpAlert.id)
        )
        if matched is None:
            raise deps.not_found("Không tìm thấy lời nhắn này.")


@router.post("/alerts/{alert_id}/reply", response_model=Ok)
async def reply_as_member(alert_id: UUID, body: MemberReplyIn, user: CurrentUser) -> Ok:
    """Thành viên vòng tin cậy trả lời; chỉ ở đây mới có `ok` ("mình biết việc này")."""
    async with get_sessionmaker().begin() as session:
        alert = await alerts.get_visible(session, deps.Actor(user, None, None), alert_id)
        if alert.from_user == user.id:
            raise ApiError(409, "own_alert", "Đây là lời nhắn của chính bạn. Đợi người thân trả lời nhé.")
        if alerts.is_over(alert):
            raise ApiError(410, "expired", "Lời nhắn này đã quá 24 giờ. Bạn gọi thẳng cho người gửi nhé.")
        await _room(session, alert, by_link=False)
        await alerts.add_reply(
            session, alert, decision=body.decision, label=user.display_name, note=body.note, user_id=user.id
        )
    await notify.alert_answered(alert, by_link=False)
    return Ok()


@router.get("/shared/{token}", response_model=SharedAlert)
async def get_shared(token: Token, request: Request) -> dict[str, Any]:
    deps.enforce("shared_ip", deps.client_ip(request), SHARED_READS_PER_IP, HOUR)
    async with get_sessionmaker()() as session:
        return (await alerts.render(session, [await alerts.get_shared(session, token)], None))[0]


@router.post("/shared/{token}/reply", response_model=Ok)
async def reply_by_link(token: Token, body: PublicReplyIn, request: Request) -> Ok:
    """Người cầm link không chứng minh được mình là ai ⇒ chỉ được nói "lừa đảo" hoặc "gọi cho tôi"."""
    deps.enforce("shared_reply_ip", deps.client_ip(request), SHARED_REPLIES_PER_IP, HOUR)
    async with get_sessionmaker().begin() as session:
        alert = await alerts.get_shared(session, token)
        await _room(session, alert, by_link=True)
        await alerts.add_reply(
            session, alert, decision=body.decision, label=body.responder_label, note=body.note, user_id=None
        )
    await notify.alert_answered(alert, by_link=True)
    return Ok()


async def _room(session: Any, alert: SpAlert, *, by_link: bool) -> None:
    """Câu trả lời qua link: tối đa `MAX_LINK_REPLIES`; tổng: `MAX_REPLIES`. Khóa dòng lời nhắn để hai câu gửi cùng lúc
    không cùng lọt qua phép đếm."""
    await session.execute(select(SpAlert.id).where(SpAlert.id == alert.id).with_for_update())
    replies = select(func.count()).select_from(SpAlertReply).where(SpAlertReply.alert_id == alert.id)
    if by_link and await session.scalar(replies.where(SpAlertReply.responder_user.is_(None))) >= MAX_LINK_REPLIES:
        raise ApiError(
            409, "too_many_replies", "Đã có vài người trả lời qua link này. Bạn gọi thẳng cho người gửi nhé."
        )
    if await session.scalar(replies) >= MAX_REPLIES:
        raise ApiError(409, "too_many_replies", "Đã có nhiều người trả lời. Bạn gọi thẳng cho người gửi nhé.")
