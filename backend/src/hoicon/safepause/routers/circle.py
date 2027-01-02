"""Vòng tin cậy: mời, nhận lời, gỡ; thông báo đẩy; luồng sự kiện; thống kê khoảng dừng.

Mỗi người có một vòng của mình. Nhận lời mời thì hai bên vào vòng của nhau (quan hệ hai chiều), gỡ thì gỡ cả
hai chiều."""

import asyncio
from collections.abc import AsyncIterator
from datetime import timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Path, Request, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.config import get_settings
from hoicon.db.ids import new_id
from hoicon.db.session import get_sessionmaker
from hoicon.domain.pii import mask_text
from hoicon.safepause import deps
from hoicon.safepause.deps import ApiError, CurrentActor, CurrentUser, not_found
from hoicon.safepause.models import SpCircle, SpCircleMember, SpInvite, SpPauseEvent, SpPushSub, SpSession, SpUser
from hoicon.safepause.schemas import (
    AcceptIn,
    Created,
    InviteCreated,
    InviteInfo,
    Me,
    Member,
    MemberPatch,
    Ok,
    PauseIn,
    PausePatch,
    PhoneCode,
    PhoneCodeIn,
    PushIn,
    PushKey,
    RecipientOrder,
    UnsubscribeIn,
)
from hoicon.safepause.services import accounts, consents, phones, push
from hoicon.safepause.services.notify import hub

router = APIRouter(prefix="/v2", tags=["safepause: vòng tin cậy"])

Code = Annotated[str, Path(min_length=10, max_length=100)]
INVITE_TTL = timedelta(days=7)
MAX_MEMBERS = {"free": 3, "family": 8}
PING_S = 20.0
MAX_STREAMS = 5
DAY, HOUR = 86400.0, 3600.0


@router.post("/circle/invites", response_model=InviteCreated, status_code=status.HTTP_201_CREATED)
async def create_invite(user: CurrentUser) -> dict[str, Any]:
    deps.enforce("invites", str(user.id), 20, DAY)
    code, code_hash = deps.new_token()
    async with get_sessionmaker().begin() as session:
        circle = await accounts.get_circle(session, user)
        invite = SpInvite(circle_id=circle.id, code_hash=code_hash, expires_at=deps.now() + INVITE_TTL)
        session.add(invite)
    return {"code": code, "url": f"/moi/{code}", "expires_at": invite.expires_at}


@router.post("/circle/phone-codes", response_model=PhoneCode, status_code=status.HTTP_201_CREATED)
async def create_phone_code(body: PhoneCodeIn, user: CurrentUser, response: Response) -> dict[str, Any]:
    """Mã 6 số để ghép app Android của người thân (`POST /v1/pair`): 15 phút, dùng một lần, xin mã mới thì mã cũ hết."""
    deps.enforce("phone_codes", str(user.id), 20, DAY)
    async with get_sessionmaker().begin() as session:
        if not await phones.room_left(session, user, MAX_MEMBERS[user.plan]):
            raise ApiError(409, "circle_full", "Vòng tin cậy của bạn đã đủ người.")
        code, expires_at = await phones.create_code(session, user, body.name)
    response.headers["Cache-Control"] = "no-store"
    return {"code": code, "expires_at": expires_at}


async def _invite(session: AsyncSession, code: str, *, lock: bool = False) -> tuple[SpInvite, SpCircle, SpUser]:
    query = (
        select(SpInvite, SpCircle, SpUser)
        .join(SpCircle, SpCircle.id == SpInvite.circle_id)
        .join(SpUser, SpUser.id == SpCircle.owner_id)
        .where(SpInvite.code_hash == deps.hash_token(code), SpUser.status == "active")
    )
    row = (await session.execute(query.with_for_update(of=SpInvite) if lock else query)).one_or_none()
    if row is None:
        raise not_found("Lời mời này không đúng. Có thể đường link bị chép thiếu.")
    invite, circle, owner = row
    if invite.revoked_at is not None or invite.expires_at <= deps.now() or invite.used_count >= invite.max_uses:
        raise ApiError(410, "expired", "Lời mời này đã hết hạn. Bạn nhờ người thân gửi link mới nhé.")
    return invite, circle, owner


@router.get("/invites/{code}", response_model=InviteInfo)
async def get_invite(code: Code, request: Request) -> dict[str, str]:
    deps.enforce("invite_ip", deps.client_ip(request), 300, HOUR)
    async with get_sessionmaker()() as session:
        _, circle, owner = await _invite(session, code)
    return {"circle_name": circle.name, "owner_name": owner.display_name}


async def _join(session: AsyncSession, circle: SpCircle, owner: SpUser, user: SpUser, relation: str | None) -> bool:
    """Thêm `user` vào vòng của `owner` ⇒ False nếu đã ở trong đó."""
    active = select(SpCircleMember).where(SpCircleMember.circle_id == circle.id, SpCircleMember.left_at.is_(None))
    if await session.scalar(active.where(SpCircleMember.user_id == user.id)) is not None:
        return False
    count = await session.scalar(select(func.count()).select_from(active.subquery()))
    if (count or 0) >= MAX_MEMBERS[owner.plan]:
        raise ApiError(409, "circle_full", f"Vòng tin cậy của {owner.display_name} đã đủ người.")
    session.add(SpCircleMember(circle_id=circle.id, user_id=user.id, relation=relation))
    return True


@router.post("/invites/{code}/accept", response_model=Me)
async def accept_invite(code: Code, body: AcceptIn, user: CurrentUser) -> dict[str, Any]:
    """`relation`: người nhận lời là gì của người mời ("Con trai"). Bấm lại lần nữa thì không đổi gì."""
    async with get_sessionmaker().begin() as session:
        invite, circle, owner = await _invite(session, code, lock=True)
        if owner.id == user.id:
            raise ApiError(409, "own_invite", "Đây là lời mời của chính bạn. Gửi link này cho người thân nhé.")
        relation = mask_text(body.relation)[:30] if body.relation else None
        if await _join(session, circle, owner, user, relation):
            invite.used_count += 1
            await _join(session, await accounts.get_circle(session, user), user, owner, None)
            await session.flush()
        return await accounts.me(session, await session.get_one(SpUser, user.id))


async def _my_member(session: AsyncSession, user: SpUser, member_id: UUID) -> tuple[SpCircleMember, SpUser]:
    row = (
        await session.execute(
            select(SpCircleMember, SpUser)
            .join(SpCircle, SpCircle.id == SpCircleMember.circle_id)
            .join(SpUser, SpUser.id == SpCircleMember.user_id)
            .where(SpCircleMember.id == member_id, SpCircle.owner_id == user.id, SpCircleMember.left_at.is_(None))
        )
    ).one_or_none()
    if row is None:
        raise not_found("Không tìm thấy người này trong vòng tin cậy.")
    return row[0], row[1]


@router.put("/circle/recipient-order", response_model=RecipientOrder)
async def set_recipient_order(body: RecipientOrder, user: CurrentUser) -> RecipientOrder:
    """Đổi thứ tự trong vòng của chính mình, giữ nguyên quyền nhận tin của từng người."""
    async with get_sessionmaker().begin() as session:
        circle = await accounts.get_circle(session, user)
        members = list(
            await session.execute(
                select(SpCircleMember, SpUser.status)
                .join(SpUser, SpUser.id == SpCircleMember.user_id)
                .where(SpCircleMember.circle_id == circle.id, SpCircleMember.left_at.is_(None))
                .order_by(SpCircleMember.id)
                .with_for_update(of=SpCircleMember)
            )
        )
        ranks = {member_id: rank for rank, member_id in enumerate(body.member_ids, 1)}
        eligible = {member.id for member, state in members if member.can_receive and state == "active"}
        if not ranks.keys() <= eligible:
            raise ApiError(409, "recipient_changed", "Danh sách người nhận đã thay đổi. Hãy tải lại.")
        for member, _ in members:
            member.priority = ranks.get(member.id)
    return body


@router.patch("/circle/members/{member_id}", response_model=Member)
async def update_member(member_id: UUID, body: MemberPatch, user: CurrentUser) -> dict[str, Any]:
    async with get_sessionmaker().begin() as session:
        member, person = await _my_member(session, user, member_id)
        if body.relation is not None:
            member.relation = mask_text(body.relation)[:30]
        if body.can_receive is not None:
            member.can_receive = body.can_receive
            if not body.can_receive:
                member.priority = None
        return {
            "id": member.id,
            "display_name": person.display_name,
            "relation": member.relation,
            "can_receive": member.can_receive and person.status == "active",
            "priority": member.priority,
            "is_phone": person.family_id is not None,
        }


@router.delete("/circle/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_member(member_id: UUID, user: CurrentUser) -> None:
    """Gỡ cả hai chiều: không ai còn đọc được lời nhắn của người kia."""
    async with get_sessionmaker().begin() as session:
        member, person = await _my_member(session, user, member_id)
        theirs = select(SpCircle.id).where(SpCircle.owner_id == person.id).scalar_subquery()
        await session.execute(
            update(SpCircleMember)
            .where(
                SpCircleMember.left_at.is_(None),
                or_(
                    SpCircleMember.id == member.id,
                    (SpCircleMember.circle_id == theirs) & (SpCircleMember.user_id == user.id),
                ),
            )
            .values(left_at=deps.now(), priority=None)
        )


# --- Thông báo đẩy ---------------------------------------------------------------------------------------------------


@router.get("/push/key", response_model=PushKey)
async def push_key() -> dict[str, str]:
    if not push.configured():
        raise ApiError(404, "push_not_configured", "Máy chủ này chưa bật thông báo đẩy.")
    return {"key": get_settings().vapid_public_key}


@router.post("/push/subscribe", response_model=Ok)
async def subscribe(body: PushIn, request: Request, user: CurrentUser) -> Ok:
    if not push.allowed_endpoint(body.endpoint) or not push.valid_keys(body.keys.p256dh, body.keys.auth):
        raise ApiError(422, "invalid", "Trình duyệt này chưa hỗ trợ thông báo đẩy của SafePause.")
    values = {
        "user_id": user.id,
        "p256dh": body.keys.p256dh,
        "auth": body.keys.auth,
        "platform": accounts.device_family(request.headers.get("user-agent", "")),
        "failed_count": 0,
        "disabled_at": None,
    }
    async with get_sessionmaker().begin() as session:
        if body.resync and not (await consents.current(session, user.id))["push"]:
            raise ApiError(409, "push_off", "Bạn đã tắt thông báo ở một máy khác.")  # khai lại không phải là đồng ý lại
        await session.execute(  # cùng một máy đổi tài khoản ⇒ thông báo theo người đang đăng nhập
            insert(SpPushSub)
            .values(id=new_id(), endpoint=body.endpoint, **values)
            .on_conflict_do_update(index_elements=["endpoint"], set_=values)
        )
        await consents.record(session, user.id, {"push": True})
    return Ok()


@router.delete("/push/subscribe", status_code=status.HTTP_204_NO_CONTENT)
async def unsubscribe(body: UnsubscribeIn, user: CurrentUser) -> None:
    async with get_sessionmaker().begin() as session:
        for sub in await session.scalars(select(SpPushSub).where(SpPushSub.user_id == user.id)):
            if sub.endpoint == body.endpoint:
                await session.delete(sub)
        await session.flush()
        left = await session.scalar(select(func.count()).select_from(SpPushSub).where(SpPushSub.user_id == user.id))
        if not left:
            await consents.record(session, user.id, {"push": False})


# --- Sự kiện trực tiếp -----------------------------------------------------------------------------------------------


@router.get("/events", responses={200: {"content": {"text/event-stream": {}}}}, response_class=StreamingResponse)
async def live_events(actor: CurrentActor, user: CurrentUser) -> StreamingResponse:
    if hub.count(user.id) >= MAX_STREAMS:
        raise ApiError(429, "too_many_streams", "Bạn đang mở SafePause ở quá nhiều nơi.", retry_after=30)

    async def still_signed_in() -> bool:
        async with get_sessionmaker()() as session:
            found = await session.scalar(
                select(SpSession.id)
                .join(SpUser, SpUser.id == SpSession.user_id)
                .where(
                    SpSession.id == actor.session_id,
                    SpSession.revoked_at.is_(None),
                    SpSession.expires_at > deps.now(),
                    SpUser.status == "active",
                )
            )
        return found is not None

    async def stream() -> AsyncIterator[str]:
        queue = hub.open(user.id)
        try:
            yield "retry: 3000\n: ping\n\n"
            while True:
                try:
                    async with asyncio.timeout(PING_S):
                        event, data = await queue.get()
                except TimeoutError:
                    if not await still_signed_in():  # đã đăng xuất hoặc bị khóa ở nơi khác
                        return
                    yield ": ping\n\n"
                    continue
                yield deps.sse(event, data)
        finally:
            hub.close(user.id, queue)

    return StreamingResponse(stream(), media_type="text/event-stream", headers=deps.SSE_HEADERS)


# --- Khoảng dừng (chỉ thống kê) --------------------------------------------------------------------------------------


@router.post("/pause/events", response_model=Created, status_code=status.HTTP_201_CREATED)
async def start_pause(body: PauseIn, user: CurrentUser) -> dict[str, Any]:
    deps.enforce("pause", str(user.id), 200, DAY)
    async with get_sessionmaker().begin() as session:
        event = SpPauseEvent(user_id=user.id, source=body.source)
        session.add(event)
    return {"id": event.id}


@router.patch("/pause/events/{event_id}", response_model=Ok)
async def finish_pause(event_id: UUID, body: PausePatch, user: CurrentUser, response: Response) -> Ok:
    async with get_sessionmaker().begin() as session:
        event = await session.scalar(
            select(SpPauseEvent).where(SpPauseEvent.id == event_id, SpPauseEvent.user_id == user.id)
        )
        if event is None:
            raise not_found()
        event.outcome, event.answered, event.ended_at = body.outcome, body.answered, deps.now()
    return Ok()
