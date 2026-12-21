"""Nhờ người thân xem giúp. Ai đọc được: người tạo (tài khoản hoặc thiết bị), người trong vòng tin cậy, và người cầm
link `/x/<token>` trong 24 giờ."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import ColumnElement, and_, any_, false, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.domain.pii import mask_text
from hoicon.safepause.deps import Actor, ApiError, hash_token, not_found
from hoicon.safepause.engine.merge import DISCLAIMER, LABELS
from hoicon.safepause.models import SpAlert, SpAlertReply, SpCheck, SpCircle, SpCircleMember, SpUser

TTL = timedelta(hours=24)
SUMMARY_MAX = 800
DRILL_PREFIX = "[DIỄN TẬP] Không có chuyện thật."
MEMBER_LABEL = "Người trong vòng tin cậy"  # người cầm link chỉ thấy nhãn này (hoặc quan hệ), không thấy tên thật
DEFAULT_SUMMARY = {
    "check": "Mình vừa nhận một nội dung lạ và chưa biết tính sao. Xem giúp mình nhé.",
    "pause": "Có người đang giục mình chuyển tiền. Gọi lại cho mình ngay nhé.",
    "help": "Mình đang cần người nhà giúp. Gọi lại cho mình nhé.",
}


AUTO_PREFIX = "SafePause tự gửi lời nhắn này theo mức báo người thân mà người gửi đã chọn."


def summarize(
    kind: str, check: SpCheck | None, message: str | None, *, is_drill: bool = False, auto: str | None = None
) -> str:
    """Lời người gửi + điều SafePause thấy + chữ của tin (chỉ khi người gửi có lưu lịch sử). Mọi thứ đã che số.
    `auto`: máy tự gửi, nói rõ ở dòng đầu để người thân biết đây không phải người gửi tự viết."""
    parts = [mask_text(message)] if message else []
    if check is not None:
        points = [f"• {signal['text']}" for signal in check.signals[:3]]
        parts.append("\n".join([f"SafePause thấy: {check.headline}", *points]))
        if check.excerpt_masked:
            parts.append(f"Nội dung nhận được: “{check.excerpt_masked}”")
    parts = parts or [DEFAULT_SUMMARY[kind]]
    if auto is not None:
        parts = [AUTO_PREFIX, *parts]
    text = "\n\n".join([DRILL_PREFIX, *parts] if is_drill else parts)
    return text if len(text) <= SUMMARY_MAX else text[: SUMMARY_MAX - 1].rstrip() + "…"


def circles_of(user_id: uuid.UUID) -> ColumnElement[bool]:
    """Điều kiện trên `SpAlert.circle_id`: vòng do người này lập hoặc đang tham gia."""
    joined = select(SpCircleMember.circle_id).where(
        SpCircleMember.user_id == user_id,
        SpCircleMember.left_at.is_(None),
        or_(
            SpAlert.notified_members.is_(None),
            and_(SpCircleMember.can_receive.is_(True), SpCircleMember.id == any_(SpAlert.notified_members)),
        ),
    )
    owned = select(SpCircle.id).where(SpCircle.owner_id == user_id)
    return or_(SpAlert.circle_id.in_(joined), SpAlert.circle_id.in_(owned))


def sent_by(actor: Actor) -> ColumnElement[bool]:
    mine: list[ColumnElement[bool]] = [false()]
    if actor.user is not None:
        mine.append(SpAlert.from_user == actor.user.id)
    if actor.device_hash is not None:
        mine.append(and_(SpAlert.from_user.is_(None), SpAlert.from_device_hash == actor.device_hash))
    return or_(*mine)


async def get_visible(session: AsyncSession, actor: Actor, alert_id: uuid.UUID) -> SpAlert:
    visible = sent_by(actor)
    if actor.user is not None:
        visible = or_(visible, circles_of(actor.user.id))
    alert = await session.scalar(select(SpAlert).where(SpAlert.id == alert_id, visible))
    if alert is None:
        raise not_found("Không tìm thấy lời nhắn này.")
    return alert


async def get_shared(session: AsyncSession, token: str) -> SpAlert:
    alert = await session.scalar(select(SpAlert).where(SpAlert.share_token_hash == hash_token(token)))
    if alert is None:
        raise not_found("Đường link này không đúng. Có thể bị chép thiếu.")
    if is_over(alert):
        raise ApiError(410, "expired", "Đường link này đã hết hạn. Bạn gọi thẳng cho người gửi nhé.")
    return alert


def is_over(alert: SpAlert) -> bool:
    return alert.expires_at <= datetime.now(UTC)


async def _relations(
    session: AsyncSession, alerts: list[SpAlert]
) -> dict[tuple[uuid.UUID | None, uuid.UUID], str | None]:
    """(vòng, thành viên) ⇒ quan hệ ("Con trai"); lần tham gia gần nhất thắng."""
    circles = {alert.circle_id for alert in alerts if alert.circle_id is not None}
    rows = await session.execute(
        select(SpCircleMember.circle_id, SpCircleMember.user_id, SpCircleMember.relation)
        .where(SpCircleMember.circle_id.in_(circles), SpCircleMember.relation.is_not(None))
        .order_by(SpCircleMember.created_at)
    )
    return {(circle_id, user_id): relation for circle_id, user_id, relation in rows}


async def render(session: AsyncSession, alerts: list[SpAlert], viewer: Actor | None) -> list[dict[str, Any]]:
    """`viewer=None`: người cầm link công khai, không thấy id hay chiều gửi nhận. Link có thể lọt tới kẻ gian ⇒ họ cũng
    không thấy lời nhắn riêng (`note`) hay tên thật của người trong vòng tin cậy, chỉ thấy quan hệ."""
    replies: dict[uuid.UUID, list[dict[str, Any]]] = {alert.id: [] for alert in alerts}
    circle_of = {alert.id: alert.circle_id for alert in alerts}
    relations = await _relations(session, alerts) if viewer is None else {}
    rows = await session.scalars(
        select(SpAlertReply).where(SpAlertReply.alert_id.in_(replies)).order_by(SpAlertReply.created_at)
    )
    for reply in rows:
        label = reply.responder_label  # người cầm link tự gõ nhãn này: không lộ gì thêm
        if viewer is None and reply.responder_user is not None:
            label = relations.get((circle_of[reply.alert_id], reply.responder_user)) or MEMBER_LABEL
        replies[reply.alert_id].append(
            {
                "id": reply.id,
                "decision": reply.decision,
                "responder_label": label,
                "note": reply.note_masked if viewer is not None else None,
                "from_member": reply.responder_user is not None,
                "created_at": reply.created_at,
            }
        )
    senders = {alert.from_user for alert in alerts if alert.from_user is not None}
    names = dict((await session.execute(select(SpUser.id, SpUser.display_name).where(SpUser.id.in_(senders)))).all())
    out = []
    for alert in alerts:
        item: dict[str, Any] = {
            "from_name": names.get(alert.from_user, "Người thân của bạn"),
            "kind": alert.kind,
            "summary": alert.summary_masked,
            "level": alert.level,
            "label": LABELS[alert.level],
            "category": alert.category,
            "status": "expired" if alert.status == "open" and is_over(alert) else alert.status,
            "created_at": alert.created_at,
            "expires_at": alert.expires_at,
            "replies": replies[alert.id],
            "disclaimer": DISCLAIMER,
            "is_drill": alert.is_drill,
        }
        if viewer is not None:
            mine = (viewer.user is not None and alert.from_user == viewer.user.id) or (
                alert.from_user is None and alert.from_device_hash == viewer.device_hash
            )
            item |= {"id": alert.id, "check_id": alert.check_id, "direction": "sent" if mine else "received"}
        out.append(item)
    return out


async def add_reply(
    session: AsyncSession, alert: SpAlert, *, decision: str, label: str, note: str | None, user_id: uuid.UUID | None
) -> SpAlertReply:
    """Ghi câu trả lời. Không bao giờ đổi `level`: "không sao" là ý kiến của người thân, cảnh báo vẫn còn nguyên."""
    reply = SpAlertReply(
        alert_id=alert.id,
        responder_user=user_id,
        responder_label=mask_text(label)[:40],
        decision=decision,
        note_masked=mask_text(note)[:300] if note else None,
    )
    session.add(reply)
    alert.status = "answered"
    if user_id is not None:
        alert.next_recipient_at = None
        alert.pending_members = None
    await session.flush()
    return reply
