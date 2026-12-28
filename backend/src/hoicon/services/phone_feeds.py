"""P2-11: advisory-only robocall matches and operator-approved, expiring phone indicators."""

import asyncio
import hashlib
import hmac
import json
import logging
import re
import secrets
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from http.client import HTTPException
from pathlib import Path

from sqlalchemy.exc import SQLAlchemyError

from hoicon.db.session import get_sessionmaker
from hoicon.ops.threat_list import load_seed
from hoicon.services import threat_list_service, url_feeds

logger = logging.getLogger(__name__)
AUTOMATED = url_feeds.Feed(
    "AI Number Blocklist", "raw.githubusercontent.com", "/Shalom-Karr/AI-Number-Blocklist/main/blacklist.txt", 12 * 3600
)
_key = secrets.token_bytes(32)
_automated: url_feeds.Snapshot | None = None
_number = re.compile(rb"\+[1-9][0-9]{7,14}")


def parse_automated(data: bytes) -> url_feeds.Snapshot:
    """Never cache plaintext numbers, unsalted hashes or the downloaded body on disk."""
    if not data or len(data) > 8 * 1024 * 1024:
        raise ValueError("invalid phone feed size")
    keys: set[bytes] = set()
    count = 0
    for count, line in enumerate(data.splitlines(), 1):
        if count > url_feeds.MAX_ENTRIES:
            raise ValueError("too many entries")
        raw = line.strip()
        if _number.fullmatch(raw):
            h1 = hashlib.sha256(b"hoicon:v1:" + raw).digest()
            keys.add(hmac.digest(_key, h1, "sha256"))
    if len(keys) < 1000 or len(keys) < count * 0.95:
        raise ValueError("incomplete phone feed")
    return url_feeds.Snapshot(frozenset(keys), hashlib.sha256(data).hexdigest()[:16], time.time())


def automated_version(h1: str) -> str | None:
    snapshot = _automated
    if snapshot is None or not 0 <= time.time() - snapshot.fetched < url_feeds.MAX_AGE:
        return None
    return snapshot.version if hmac.digest(_key, bytes.fromhex(h1), "sha256") in snapshot.keys else None


def _download() -> url_feeds.Snapshot:
    return parse_automated(url_feeds.download(AUTOMATED))


async def _refresh_automated() -> None:
    global _automated
    while True:
        try:
            fresh = await asyncio.to_thread(_download)
            if _automated and len(fresh.keys) < len(_automated.keys) // 2:
                raise ValueError("sudden drop in feed size")
        except (HTTPException, OSError, ValueError) as exc:
            logger.warning("Chưa cập nhật được nguồn cuộc gọi tự động (%s)", type(exc).__name__)
        else:
            _automated = fresh
            logger.info("Nguồn cuộc gọi tự động: %d mục", len(fresh.keys))
        await asyncio.sleep(AUTOMATED.interval)


def reviewed_seed(path: Path) -> dict[str, object]:
    """Private drop folder. Require pre-hashed, dated records with an explicit, short lifetime."""
    with path.open("rb") as file:
        data = file.read(8 * 1024 * 1024 + 1)
    if len(data) > 8 * 1024 * 1024:
        raise ValueError("feed too large")
    doc = json.loads(data)
    if not isinstance(doc, dict) or doc.get("is_demo") is not False:
        raise ValueError("expected reviewed indicators")
    items = doc.get("indicators")
    if not isinstance(items, list) or not 1 <= len(items) <= 50_000:
        raise ValueError("invalid count")
    now = datetime.now(UTC)
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("expires_at"), str):
            raise ValueError("expiry required")
        expires = datetime.fromisoformat(item["expires_at"])
        if expires.tzinfo is None or not now < expires <= now + timedelta(days=30):
            raise ValueError("invalid expiry")
    return doc


async def _watch(path: Path, env: str) -> None:
    previous = None
    while True:
        try:
            info = await asyncio.to_thread(path.stat)
            stamp = (info.st_ino, info.st_mtime_ns, info.st_size)
            if stamp != previous:
                doc = await asyncio.to_thread(reviewed_seed, path)
                added, updated = await load_seed(get_sessionmaker(), doc, env=env)
                previous = stamp
                threat_list_service.reset_cache()
                logger.info("Nguồn số đã duyệt: thêm %d, cập nhật %d", added, updated)
        except (OSError, SQLAlchemyError, ValueError, RuntimeError) as exc:
            logger.warning("Chưa nạp được nguồn số đã duyệt (%s)", type(exc).__name__)
        await asyncio.sleep(300)


@asynccontextmanager
async def background_phones(env: str, enabled: bool, path: Path | None) -> AsyncIterator[None]:
    global _automated
    tasks: list[asyncio.Task[None]] = []
    if env.strip().lower() not in {"test", "ci"}:
        if enabled:
            tasks.append(asyncio.create_task(_refresh_automated()))
        if path is not None:
            tasks.append(asyncio.create_task(_watch(path, env)))
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        _automated = None
