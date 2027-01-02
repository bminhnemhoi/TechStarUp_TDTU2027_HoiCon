"""Báo cho người liên quan: luồng sự kiện đang mở (SSE) và thông báo đẩy. Không bao giờ làm hỏng việc chính: lời nhắn đã
lưu thì luôn còn link `/x/<token>` để gửi tay."""

import asyncio
import logging
import uuid
from collections import defaultdict
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Any

from sqlalchemy import Select, func, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpAlert, SpCircle, SpCircleMember, SpUser
from hoicon.safepause.services import consents, push

logger = logging.getLogger(__name__)
QUEUE_MAX = 50
PUSH_TITLE = "Đây là trợ lý AI SafePause"  # công khai AI ngay dòng đầu (luật 6)
PUSH_BODY = {
    "check": "{name} nhờ bạn xem giúp một nội dung lạ.",
    "pause": "{name} đang bị giục chuyển tiền. Gọi ngay nhé.",
    "help": "{name} đang cần người nhà giúp. Gọi ngay nhé.",
}
# Máy tự gửi theo mức can thiệp: người gửi không tự bấm, nên câu chữ nói điều SafePause thấy chứ không nói "nhờ bạn".
# `risk` gồm cả lúc máy chỉ thấy "nghe số lạ rồi mở app ngân hàng" ⇒ nói tình huống, không kể dấu hiệu chưa chắc có.
PUSH_RISK_BODY = "{name} đang ở tình huống dễ bị lừa chuyển tiền. Gọi ngay nhé."
PUSH_AUTO_BODY = {
    "check": "SafePause thấy {name} vừa nhận một tin có dấu hiệu lừa đảo. Gọi hỏi thăm ngay nhé.",
    "pause": PUSH_RISK_BODY,
    "help": PUSH_RISK_BODY,
}
# Mức 2: chưa có dấu hiệu gì ⇒ không nói "lừa đảo". Màn dừng có thể tự mở nên không nói là người đó bấm.
PUSH_QUIET_BODY = {
    "call": "{name} đang nghe máy một số lạ. Chưa thấy dấu hiệu lừa đảo, SafePause báo để bạn biết.",
    "open": "Màn dừng của SafePause vừa mở trên máy của {name}. Gọi hỏi thăm nhé.",
}
PROTECTION_BODY = {
    "silent": "Điện thoại của {name} chưa báo về SafePause từ {since}. Có thể máy hết pin, mất mạng hoặc app bị tắt. "
    "Gọi hỏi thăm nhé.",
    "permission_off": "Trên điện thoại của {name}, một quyền của SafePause đang tắt nên app chưa nhắc dừng được. "
    "Gọi nhờ bật lại nhé.",
}
LINK_REPLY_BODY = "Có người trả lời qua link. SafePause chưa xác minh đó là ai."


class Hub:
    """Phát sự kiện tới các luồng SSE đang mở.

    ponytail: trong bộ nhớ một tiến trình (ADR-002); dùng LISTEN/NOTIFY của Postgres khi chạy nhiều tiến trình."""

    def __init__(self) -> None:
        self._queues: dict[uuid.UUID, set[asyncio.Queue[tuple[str, dict[str, Any]]]]] = defaultdict(set)

    def open(self, user_id: uuid.UUID) -> asyncio.Queue[tuple[str, dict[str, Any]]]:
        queue: asyncio.Queue[tuple[str, dict[str, Any]]] = asyncio.Queue(QUEUE_MAX)
        self._queues[user_id].add(queue)
        return queue

    def close(self, user_id: uuid.UUID, queue: asyncio.Queue[tuple[str, dict[str, Any]]]) -> None:
        self._queues[user_id].discard(queue)
        if not self._queues[user_id]:
            del self._queues[user_id]

    def count(self, user_id: uuid.UUID) -> int:
        return len(self._queues.get(user_id, ()))

    def publish(self, user_id: uuid.UUID, event: str, data: dict[str, Any]) -> None:
        for queue in self._queues.get(user_id, ()):
            if not queue.full():  # máy ngủ quên luồng: bỏ sự kiện, nó tải lại danh sách khi nối lại
                queue.put_nowait((event, data))


hub = Hub()


HANDOFF = timedelta(minutes=2)
MAX_RECIPIENTS = 3


async def take_recipient(session: AsyncSession, alert: SpAlert) -> uuid.UUID | None:
    """Use membership IDs so leaving and rejoining cannot revive an old alert."""
    if alert.circle_id is None or alert.is_drill:
        return None
    eligible = (
        select(SpCircleMember.id, SpCircleMember.user_id)
        .join(SpUser, SpUser.id == SpCircleMember.user_id)
        .where(
            SpCircleMember.circle_id == alert.circle_id,
            SpCircleMember.left_at.is_(None),
            SpCircleMember.can_receive.is_(True),
            SpCircleMember.user_id != alert.from_user,
            SpUser.status == "active",
        )
    )
    if alert.notified_members is None:
        eligible = eligible.order_by(
            SpCircleMember.priority.asc().nulls_last(), SpCircleMember.created_at, SpCircleMember.id
        ).limit(MAX_RECIPIENTS)
        alert.notified_members = []
    else:
        eligible = eligible.where(SpCircleMember.id.in_(alert.pending_members or []))
    recipients = dict((await session.execute(eligible)).all())
    remaining = [key for key in (alert.pending_members or recipients) if key in recipients]
    alert.pending_members = remaining[1:] or None
    alert.next_recipient_at = func.now() + HANDOFF if alert.pending_members else None
    if not remaining:
        return None
    alert.notified_members = [*alert.notified_members, remaining[0]]
    person = recipients[remaining[0]]
    # Không máy nào để kêu, cũng không mở trang: lời nhắn vẫn nằm ở hộp thư của họ, lượt kêu sang người kế ngay. Chọn ở
    # đây để câu trả lời cho người gửi đếm đúng máy đã kêu.
    unreachable = push.configured() and not hub.count(person) and not await push.has_device(person, session)
    if unreachable and alert.pending_members:
        return await take_recipient(session, alert)
    return person


async def alert_created(alert: SpAlert, sender: SpUser | None, recipient: uuid.UUID | None) -> int:
    """Chỉ phát sự kiện và đẩy thông báo cho người đã tới lượt."""
    if recipient is None or sender is None:
        return 0
    auto = alert.auto_mode
    text = PUSH_QUIET_BODY.get(auto or "") or (PUSH_AUTO_BODY if auto else PUSH_BODY)[alert.kind]
    try:
        hub.publish(
            recipient,
            "alert",
            {"id": str(alert.id), "from_name": sender.display_name, "kind": alert.kind, "auto": auto is not None},
        )
        reached = await push.send_to(
            [recipient],
            title=PUSH_TITLE,
            body=text.format(name=sender.display_name),
            url=f"/app/vong-tin-cay?loi-nhan={alert.id}",
        )
        if not reached and push.configured() and not hub.count(recipient) and not await push.has_device(recipient):
            await _skip_wait(alert.id)
        return reached
    except Exception as exc:
        logger.error("không báo được vòng tin cậy: %s", type(exc).__name__)
        return 0


async def _skip_wait(alert_id: uuid.UUID) -> None:
    """Máy cuối cùng của người này vừa bị dịch vụ đẩy báo là đã gỡ: người kế tiếp không phải chờ hết 2 phút.
    Gửi lỗi vì mạng thì vẫn chờ, kẻo mất mạng vài giây là báo trượt cả ba người."""
    async with get_sessionmaker().begin() as session:
        await session.execute(
            update(SpAlert)
            .where(SpAlert.id == alert_id, SpAlert.next_recipient_at.is_not(None))
            .values(next_recipient_at=func.now())
        )


def _watchers(family_id: uuid.UUID) -> Select[tuple[uuid.UUID]]:
    """Người thân nhận tin về máy ghép bằng mã của gia đình này (P2-23)."""
    phone = aliased(SpUser)
    return (
        select(SpCircleMember.user_id)
        .join(SpCircle, SpCircle.id == SpCircleMember.circle_id)
        .join(phone, phone.id == SpCircle.owner_id)
        .join(SpUser, SpUser.id == SpCircleMember.user_id)
        .where(
            phone.family_id == family_id,
            phone.status == "active",
            SpCircleMember.left_at.is_(None),
            SpCircleMember.can_receive.is_(True),
            SpUser.status == "active",
        )
    )


async def has_watchers(session: AsyncSession, family_id: uuid.UUID) -> bool:
    return await session.scalar(_watchers(family_id).limit(1)) is not None


async def protection_lost(family_id: uuid.UUID, kind: str, name: str, since: str) -> int:
    """Máy của ba mẹ im lặng quá 24 giờ hoặc mất quyền (spec 032) ⇒ số máy của người thân đã nhận thông báo."""
    async with get_sessionmaker()() as session:
        people = list(await session.scalars(_watchers(family_id)))
    reached = await push.send_to(
        people,
        title=PUSH_TITLE,
        body=PROTECTION_BODY[kind].format(name=name, since=since),
        url="/app/vong-tin-cay",
        tag=f"{kind}:{family_id}:{since}",  # job thử lại thì thay thông báo cũ, không kêu thêm cái nữa
    )
    if not reached and any([await push.has_device(person) for person in people]):
        raise RuntimeError("dịch vụ đẩy chưa nhận")  # job thử lại; chưa ai bật thông báo thì thử lại cũng vô ích
    return reached


async def alert_answered(alert: SpAlert, *, by_link: bool) -> None:
    """`by_link`: người cầm link công khai, không chứng minh được mình là ai ⇒ không gọi họ là "người thân"."""
    if alert.from_user is None:
        return  # khách không có tài khoản: trang của họ tự hỏi lại mỗi vài giây
    hub.publish(alert.from_user, "reply", {"alert_id": str(alert.id)})  # chỉ để trang đang mở tải lại
    if alert.is_drill:
        return
    try:
        await push.send_to(
            [alert.from_user],
            title=PUSH_TITLE,
            body=LINK_REPLY_BODY if by_link else "Người thân vừa trả lời bạn. Mở ra xem nhé.",
            url=f"/app/vong-tin-cay?loi-nhan={alert.id}",
        )
    except Exception as exc:
        logger.error("không báo được người gửi: %s", type(exc).__name__)


async def advance_due() -> bool:
    """Claim one due row, commit inbox visibility before SSE, and never catch up two turns at once."""
    async with get_sessionmaker().begin() as session:
        alert = await session.scalar(
            select(SpAlert)
            .where(SpAlert.next_recipient_at <= func.now())
            .order_by(SpAlert.next_recipient_at)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        if alert is None:
            return False
        sender = await session.scalar(
            select(SpUser).where(SpUser.id == alert.from_user, SpUser.status == "active", alert.expires_at > func.now())
        )
        purpose = consents.AUTO_PURPOSE.get(alert.auto_mode or "")
        if (
            sender is None
            or alert.is_drill
            or alert.status == "expired"
            or not alert.pending_members
            or (alert.auto_mode and (not purpose or not (await consents.current(session, sender.id))[purpose]))
        ):
            alert.next_recipient_at = None
            alert.pending_members = None
            return True
        recipient = await take_recipient(session, alert)
    await alert_created(alert, sender, recipient)
    return True


async def _deliver() -> None:
    while True:
        try:
            if await advance_due():
                continue
        except (SQLAlchemyError, OSError, TimeoutError) as exc:
            logger.error("chưa chuyển được cảnh báo: %s", type(exc).__name__)
        await asyncio.sleep(2)


@asynccontextmanager
async def handoffs(enabled: bool) -> AsyncIterator[None]:
    """SafePause v2 also runs standalone, without the v1 incident graph."""
    async with asyncio.TaskGroup() as group:
        task = group.create_task(_deliver()) if enabled else None
        try:
            yield
        finally:
            if task is not None:
                task.cancel()
