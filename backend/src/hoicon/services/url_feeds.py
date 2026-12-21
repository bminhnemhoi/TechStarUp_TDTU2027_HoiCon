"""P2-11. Tải danh sách công khai theo lịch. Tra cứu chỉ đọc bản băm trong RAM, không mở URL được báo cáo."""

import asyncio
import csv
import hashlib
import io
import logging
import re
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from http.client import HTTPException, HTTPSConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import SplitResult, urlsplit

logger = logging.getLogger(__name__)
MAX_BYTES = 64 * 1024 * 1024
MAX_ENTRIES = 500_000
MAX_AGE = 48 * 3600
DOMAIN = re.compile(r"(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}")


@dataclass(frozen=True)
class Feed:
    name: str
    host: str
    path: str
    interval: int


# PhishTank giới hạn vài lượt tải/ngày khi không dùng khóa.
PHISHTANK = Feed("PhishTank", "data.phishtank.com", "/data/online-valid.csv", 12 * 3600)
DESTROY = Feed("PhishDestroy", "raw.githubusercontent.com", "/phishdestroy/destroylist/main/list.txt", 15 * 60)


@dataclass(frozen=True)
class Snapshot:
    keys: frozenset[bytes]
    version: str
    fetched: float


_snapshots: dict[Feed, Snapshot] = {}


def url_key(parts: SplitResult, host: str) -> bytes | None:
    """Chỉ khớp đúng trang. Không mở rộng một URL sang mọi trang dùng chung tên miền."""
    scheme = parts.scheme.lower() or "https"
    try:
        port = parts.port
    except ValueError:
        return None
    if scheme not in {"http", "https"} or parts.username is not None:
        return None
    if port == (443 if scheme == "https" else 80):
        port = None
    value = (scheme, host, str(port), parts.path or "/", parts.query, parts.fragment)
    return hashlib.sha256("\0".join(value).encode()).digest()


def match(host: str, key: bytes | None) -> tuple[dict[str, str], ...]:
    now = time.time()
    hits = []
    for feed, digest in ((PHISHTANK, key), (DESTROY, hashlib.sha256(host.encode()).digest())):
        snapshot = _snapshots.get(feed)
        if snapshot and 0 <= now - snapshot.fetched < MAX_AGE and digest in snapshot.keys:
            hits.append({"name": feed.name, "type": "threat_list", "list_version": snapshot.version})
    return tuple(hits)


def _phish_key(row: list[str]) -> bytes | None:
    if len(row) < 7 or row[4] != "yes" or row[6] != "yes" or len(row[1]) > 2048:
        return None
    try:
        parts = urlsplit(row[1])
        if not parts.scheme or not parts.hostname:
            return None
        host = parts.hostname.rstrip(".").encode("idna").decode("ascii").lower()
        return url_key(parts, host)
    except ValueError:
        return None


def parse(feed: Feed, data: bytes) -> Snapshot:
    if not data or len(data) > MAX_BYTES:
        raise ValueError("invalid size")
    lines = io.TextIOWrapper(io.BytesIO(data), encoding="utf-8-sig", newline="")
    keys: set[bytes] = set()
    count = 0
    if feed == PHISHTANK:
        rows = csv.reader(lines, strict=True)
        expected = ["phish_id", "url", "phish_detail_url", "submission_time", "verified", "verification_time", "online"]
        if next(rows, [])[:7] != expected:
            raise ValueError("invalid CSV header")
        for count, row in enumerate(rows, 1):
            if count > MAX_ENTRIES:
                raise ValueError("too many entries")
            if key := _phish_key(row):
                keys.add(key)
    else:
        for count, line in enumerate(lines, 1):
            if count > MAX_ENTRIES:
                raise ValueError("too many entries")
            host = line.strip().lower()
            if DOMAIN.fullmatch(host):
                keys.add(hashlib.sha256(host.encode()).digest())
    if len(keys) < 1000 or len(keys) < count * 0.8:
        raise ValueError("incomplete or invalid feed")
    return Snapshot(frozenset(keys), hashlib.sha256(data).hexdigest()[:16], time.time())


def download(feed: Feed) -> bytes:
    """Chỉ cho phép chuyển hướng tới CDN cố định của PhishTank. Không ghi URL có chữ ký vào log."""
    host, path = feed.host, feed.path
    deadline = time.monotonic() + 60
    for attempt in range(2):
        conn = HTTPSConnection(host, timeout=15)
        try:
            conn.request("GET", path, headers={"User-Agent": "phishcheck/HoiCon", "Accept-Encoding": "identity"})
            with conn.getresponse() as response:
                if attempt == 0 and feed == PHISHTANK and response.status in {301, 302, 307, 308}:
                    target = urlsplit(response.getheader("Location", ""))
                    if target.scheme != "https" or target.netloc != "cdn.phishtank.com":
                        raise ValueError("unexpected redirect")
                    host, path = target.netloc, target.path + "?" + target.query
                    continue
                if response.status != 200 or (response.length or 0) > MAX_BYTES:
                    raise ValueError(f"HTTP {response.status} or invalid size")
                size = response.length
                buf = bytearray()
                while chunk := response.read1(128 * 1024):
                    if len(buf) + len(chunk) > MAX_BYTES or time.monotonic() > deadline:
                        raise ValueError("download limit")
                    buf.extend(chunk)
                if size is not None and size != len(buf):
                    raise ValueError("truncated response")
                return bytes(buf)
        finally:
            conn.close()
    raise ValueError("redirect limit")


def _save(path: Path, snapshot: Snapshot) -> None:
    # Không ghi URL, đường dẫn hay tên miền ra đĩa. Ghi đè nguyên tử sau khi kiểm tra xong toàn bộ nguồn.
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    body = snapshot.version.encode("ascii") + b"".join(snapshot.keys)
    with TemporaryDirectory(dir=path.parent) as tmp:
        staged = Path(tmp) / path.name
        staged.write_bytes(hashlib.sha256(body).digest() + body)
        staged.replace(path)


def _load(path: Path) -> Snapshot | None:
    if not path.is_file():
        return None
    with path.open("rb") as file:
        fetched = path.stat().st_mtime
        if not 0 <= time.time() - fetched < MAX_AGE:
            return None
        checksum = file.read(32)
        body = file.read(17 + MAX_ENTRIES * 32)
    if len(body) < 16 + 1000 * 32 or (len(body) - 16) % 32 or hashlib.sha256(body).digest() != checksum:
        raise ValueError("invalid snapshot")
    version = body[:16].decode("ascii")
    if not re.fullmatch("[0-9a-f]{16}", version):
        raise ValueError("invalid version")
    return Snapshot(frozenset(body[i : i + 32] for i in range(16, len(body), 32)), version, fetched)


def _refresh(feed: Feed, previous: Snapshot | None) -> Snapshot:
    snapshot = parse(feed, download(feed))
    if previous and snapshot.fetched - previous.fetched < MAX_AGE and len(snapshot.keys) < len(previous.keys) // 2:
        raise ValueError("sudden drop in feed size")
    return snapshot


async def _sync(feed: Feed, directory: Path) -> None:
    path = directory / f"{feed.name}.v1"
    try:
        cached = await asyncio.to_thread(_load, path)
    except (OSError, ValueError) as exc:
        logger.warning("%s: bỏ bản lưu lỗi (%s)", feed.name, type(exc).__name__)
        cached = None
    if cached:
        _snapshots[feed] = cached
        logger.info("%s: nạp lại %d mục, bản %s", feed.name, len(cached.keys), cached.version)
        await asyncio.sleep(max(0, cached.fetched + feed.interval - time.time()))
    while True:
        try:
            snapshot = await asyncio.to_thread(_refresh, feed, _snapshots.get(feed))
        except (OSError, HTTPException, ValueError, csv.Error) as exc:
            logger.warning("%s: chưa cập nhật được (%s)", feed.name, type(exc).__name__)
        else:
            _snapshots[feed] = snapshot
            logger.info("%s: %d mục, bản %s", feed.name, len(snapshot.keys), snapshot.version)
            try:
                await asyncio.to_thread(_save, path, snapshot)
            except OSError as exc:
                logger.warning("%s: chỉ lưu trong RAM (%s)", feed.name, type(exc).__name__)
        await asyncio.sleep(feed.interval)


@asynccontextmanager
async def background_feeds(enabled: bool, directory: Path) -> AsyncIterator[None]:
    tasks = [asyncio.create_task(_sync(feed, directory)) for feed in (PHISHTANK, DESTROY)] if enabled else []
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        _snapshots.clear()
