"""Báo cho người liên quan: luồng sự kiện đang mở (SSE) và thông báo đẩy. Không bao giờ làm hỏng việc chính: lời nhắn đã
lưu thì luôn còn link `/x/<token>` để gửi tay."""

import asyncio
import logging
import uuid
from collections import defaultdict
from typing import Any

from sqlalchemy import select

from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpAlert, SpCircle, SpCircleMember, SpUser
from hoicon.safepause.services import push

logger = logging.getLogger(__name__)
QUEUE_MAX = 50
PUSH_TITLE = "Đây là trợ lý AI SafePause"  # công khai AI ngay dòng đầu (luật 6)
PUSH_BODY = {
    "check": "{name} nhờ bạn xem giúp một nội dung lạ.",
    "pause": "{name} đang bị giục chuyển tiền. Gọi ngay nhé.",
    "help": "{name} đang cần người nhà giúp. Gọi ngay nhé.",
}
# Máy tự gửi theo mức can thiệp: người gửi không tự bấm, nên câu chữ nói điều SafePause thấy chứ không nói "nhờ bạn".
PUSH_AUTO_BODY = {
    "check": "SafePause thấy {name} vừa nhận một tin có dấu hiệu lừa đảo. Gọi hỏi thăm ngay nhé.",
    "pause": "{name} vừa gặp dấu hiệu lừa đảo: bị giục chuyển tiền, đòi mã số hoặc dặn giữ kín. Gọi ngay nhé.",
    "help": "{name} vừa bấm nút dừng của SafePause. Gọi hỏi thăm ngay nhé.",
}
# app Android, mức 2: chưa có dấu hiệu gì, chỉ là đang nghe máy số lạ ⇒ không nói "lừa đảo".
PUSH_CALL_BODY = "{name} đang nghe máy một số lạ. Chưa thấy dấu hiệu lừa đảo, SafePause báo để bạn biết."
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


async def _recipients(circle_id: uuid.UUID) -> list[uuid.UUID]:
    async with get_sessionmaker()() as session:
        rows = await session.scalars(
            select(SpCircleMember.user_id)
            .join(SpUser, SpUser.id == SpCircleMember.user_id)
            .join(SpCircle, SpCircle.id == SpCircleMember.circle_id)
            .where(
                SpCircleMember.circle_id == circle_id,
                SpCircleMember.left_at.is_(None),
                SpCircleMember.can_receive.is_(True),
                SpCircleMember.user_id != SpCircle.owner_id,
                SpUser.status == "active",
            )
        )
        return list(rows)


async def alert_created(alert: SpAlert, sender: SpUser | None, *, auto: str | None = None) -> int:
    """Báo vòng tin cậy ⇒ số thông báo đẩy gửi được."""
    if alert.circle_id is None or sender is None:
        return 0
    try:
        people = await _recipients(alert.circle_id)
        for user_id in people:
            hub.publish(
                user_id,
                "alert",
                {"id": str(alert.id), "from_name": sender.display_name, "kind": alert.kind, "auto": auto is not None},
            )
        return await push.send_to(
            people,
            title=PUSH_TITLE,
            body=(PUSH_CALL_BODY if auto == "call" else (PUSH_AUTO_BODY if auto else PUSH_BODY)[alert.kind]).format(
                name=sender.display_name
            ),
            url=f"/app/vong-tin-cay?loi-nhan={alert.id}",
        )
    except Exception as exc:
        logger.error("không báo được vòng tin cậy: %s", type(exc).__name__)
        return 0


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
