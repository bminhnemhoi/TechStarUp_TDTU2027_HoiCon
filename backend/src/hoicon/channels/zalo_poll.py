"""P2-04: receive private replies on a development Mac without exposing a webhook."""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.exc import SQLAlchemyError

from hoicon.channels.inbound import build_job_payload, parse_update
from hoicon.channels.zalo import LiveZaloClient, ZaloError
from hoicon.config import Settings
from hoicon.db.session import get_sessionmaker
from hoicon.jobs.queue import enqueue

logger = logging.getLogger(__name__)


async def poll_once(client: LiveZaloClient, bot_id: str) -> None:
    message = parse_update(await client.get_update())
    if message is None:
        return
    # Same private, encrypted job and idempotency key as the webhook. Do not fetch another
    # update until this one is durable. An interruption before commit can still lose a message.
    payload = build_job_payload(bot_id, message)
    key = f"zalo:{bot_id}:{message.message_id}"
    del message
    while True:
        try:
            await enqueue(get_sessionmaker(), "zalo_update", payload, key=key)
            return
        except (SQLAlchemyError, OSError):
            logger.warning("Zalo: chưa ghi được cập nhật, thử lại sau 5 giây")
            await asyncio.sleep(5)


async def _listen(client: LiveZaloClient, bot_id: str) -> None:
    delay = 1
    while True:
        try:
            await poll_once(client, bot_id)
        except ZaloError as exc:
            logger.warning("Zalo getUpdates: chưa nhận được tin (mã %s)", exc.status)
            delay = min(60, delay * 2) if exc.retryable else 60
        else:
            delay = 1
        await asyncio.sleep(delay)


@asynccontextmanager
async def local_poll(settings: Settings) -> AsyncIterator[None]:
    if not settings.zalo_local_poll:
        yield
        return
    if settings.env != "dev" or settings.zalo_mode != "live" or not settings.run_worker or settings.sim_enabled:
        raise RuntimeError("Zalo polling cần dev, live, bật worker và tắt mô phỏng")
    if not settings.zalo_bot_token:
        raise RuntimeError("Thiếu HOICON_ZALO_BOT_TOKEN")
    client = LiveZaloClient(settings.zalo_bot_token, timeout_s=40)
    if (await client.get_webhook_info()).get("url"):
        raise RuntimeError("Bot đã dùng webhook. Hãy tắt polling hoặc dùng bot thử riêng.")
    async with asyncio.TaskGroup() as group:
        task = group.create_task(_listen(client, settings.zalo_bot_id))
        try:
            yield
        finally:
            task.cancel()
