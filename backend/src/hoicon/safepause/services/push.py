"""Thông báo đẩy Web Push: mã hóa nội dung theo RFC 8291 (aes128gcm), ký VAPID theo RFC 8292. Chỉ dùng `cryptography` và
`pyjwt` đã có sẵn; test đối chiếu với vector mẫu trong chính RFC 8291.

Nội dung hiện ở màn hình khóa nên không bao giờ mang chữ của tin, chỉ nói ai đang nhờ."""

import asyncio
import base64
import json
import logging
import os
import struct
import time
import uuid
from collections.abc import Sequence
from functools import lru_cache
from urllib.parse import urlsplit

import httpx
import jwt
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.config import get_settings
from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpPushSub

logger = logging.getLogger(__name__)

# Máy chủ chỉ gửi tới dịch vụ đẩy của các trình duyệt. Địa chỉ do người dùng gửi lên nên phải có danh sách trắng (SSRF).
_HOSTS = ("fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com")
_HOST_SUFFIXES = (".push.services.mozilla.com", ".push.apple.com", ".notify.windows.com")
TTL_S = 24 * 3600
TIMEOUT_S = 3.0  # cả lượt gửi, không phải từng pha: app Android chỉ chờ câu trả lời 6 giây
MAX_FAILURES = 5
RECORD_SIZE = 4096


def b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def allowed_endpoint(endpoint: str) -> bool:
    try:
        parts = urlsplit(endpoint)
        host, port = (parts.hostname or "").lower(), parts.port
    except ValueError:
        return False
    known = host in _HOSTS or host.endswith(_HOST_SUFFIXES)
    return parts.scheme == "https" and port in (None, 443) and "@" not in parts.netloc and known


def valid_keys(p256dh: str, auth: str) -> bool:
    try:
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), unb64(p256dh))
        return len(unb64(auth)) == 16
    except (ValueError, TypeError):
        return False


def configured() -> bool:
    settings = get_settings()
    return bool(settings.vapid_public_key and settings.vapid_private_key)


@lru_cache(maxsize=2)
def _private_key(encoded: str) -> ec.EllipticCurvePrivateKey:
    return ec.derive_private_key(int.from_bytes(unb64(encoded)), ec.SECP256R1())


def generate_vapid() -> tuple[str, str]:
    """⇒ (khóa công khai, khóa riêng), base64url không đệm."""
    key = ec.generate_private_key(ec.SECP256R1())
    public = key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    return b64(public), b64(key.private_numbers().private_value.to_bytes(32))


def _hkdf(salt: bytes, secret: bytes, info: bytes, length: int) -> bytes:
    return HKDF(hashes.SHA256(), length, salt, info).derive(secret)


def encrypt(
    payload: bytes,
    p256dh: str,
    auth: str,
    *,
    sender: ec.EllipticCurvePrivateKey | None = None,
    salt: bytes | None = None,
) -> bytes:
    """Thân yêu cầu `aes128gcm` một bản ghi. `sender` và `salt` chỉ truyền vào khi đối chiếu vector của RFC."""
    sender = sender or ec.generate_private_key(ec.SECP256R1())
    salt = salt or os.urandom(16)
    receiver_raw = unb64(p256dh)
    receiver = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), receiver_raw)
    sender_raw = sender.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    shared = sender.exchange(ec.ECDH(), receiver)
    secret = _hkdf(unb64(auth), shared, b"WebPush: info\0" + receiver_raw + sender_raw, 32)
    key = _hkdf(salt, secret, b"Content-Encoding: aes128gcm\0", 16)
    nonce = _hkdf(salt, secret, b"Content-Encoding: nonce\0", 12)
    body = AESGCM(key).encrypt(nonce, payload + b"\x02", None)
    return salt + struct.pack("!IB", RECORD_SIZE, len(sender_raw)) + sender_raw + body


def _authorization(endpoint: str) -> str:
    settings = get_settings()
    if settings.vapid_private_key is None:
        raise RuntimeError("thiếu khóa VAPID")  # `configured()` đã kiểm trước khi gửi
    parts = urlsplit(endpoint)
    claims = {
        "aud": f"{parts.scheme}://{parts.netloc}",
        "exp": int(time.time()) + 12 * 3600,
        "sub": settings.vapid_subject,
    }
    token = jwt.encode(claims, _private_key(settings.vapid_private_key.get_secret_value()), algorithm="ES256")
    return f"vapid t={token}, k={settings.vapid_public_key}"


async def _send(http: httpx.AsyncClient, sub: SpPushSub, payload: bytes) -> int:
    """⇒ mã HTTP; 0 = không tới được, hoặc quá hạn nên không biết."""
    try:
        async with asyncio.timeout(TIMEOUT_S):
            response = await http.post(
                sub.endpoint,
                content=encrypt(payload, sub.p256dh, sub.auth),
                headers={
                    "Authorization": _authorization(sub.endpoint),
                    "Content-Encoding": "aes128gcm",
                    "Content-Type": "application/octet-stream",
                    "TTL": str(TTL_S),
                    "Urgency": "high",
                },
            )
    except (httpx.HTTPError, TimeoutError) as exc:
        logger.warning("push: %s", type(exc).__name__)
        return 0
    return response.status_code


async def has_device(user_id: uuid.UUID, session: AsyncSession | None = None) -> bool:
    """Người này còn máy nào bật thông báo không. Đang trong giao dịch thì truyền `session`, đừng mượn thêm kết nối."""
    query = select(SpPushSub.id).where(SpPushSub.user_id == user_id, SpPushSub.disabled_at.is_(None)).limit(1)
    if session is not None:
        return await session.scalar(query) is not None
    async with get_sessionmaker()() as own:
        return await own.scalar(query) is not None


async def send_to(
    user_ids: Sequence[uuid.UUID],
    *,
    title: str,
    body: str,
    url: str,
    tag: str | None = None,
    client: httpx.AsyncClient | None = None,
) -> int:
    """Gửi tới mọi máy đã bật thông báo của những người này ⇒ số máy nhận được. Cùng `tag` thì thông báo sau thay thông
    báo trước mà không kêu lại: chỉ dùng cho tin gửi lại, đừng dùng cho lời nhờ."""
    if not user_ids or not configured():
        return 0
    async with get_sessionmaker()() as session:
        subs = list(
            await session.scalars(
                select(SpPushSub).where(SpPushSub.user_id.in_(user_ids), SpPushSub.disabled_at.is_(None))
            )
        )
    if not subs:
        return 0
    payload = json.dumps({"title": title, "body": body, "url": url, "tag": tag}, ensure_ascii=False).encode()
    http = client or httpx.AsyncClient(timeout=TIMEOUT_S, follow_redirects=False)
    try:
        codes = await asyncio.gather(*(_send(http, sub, payload) for sub in subs))
    finally:
        if client is None:
            await http.aclose()
    gone = [sub.id for sub, code in zip(subs, codes, strict=True) if code in (404, 410)]
    sent = [sub.id for sub, code in zip(subs, codes, strict=True) if 200 <= code < 300]
    # Chỉ đếm khi dịch vụ đẩy thật sự từ chối. Máy chủ mất mạng (mã 0) mà cũng đếm thì 5 lượt là mất đăng ký còn tốt.
    unknown = [sub.id for sub, code in zip(subs, codes, strict=True) if code == 0]
    failed = [sub.id for sub in subs if sub.id not in (*gone, *sent, *unknown)]
    async with get_sessionmaker().begin() as session:
        if gone:  # người dùng đã gỡ app hoặc tắt thông báo ở máy đó
            await session.execute(delete(SpPushSub).where(SpPushSub.id.in_(gone)))
        if sent:
            await session.execute(update(SpPushSub).where(SpPushSub.id.in_(sent)).values(failed_count=0))
        if failed:
            await session.execute(
                update(SpPushSub).where(SpPushSub.id.in_(failed)).values(failed_count=SpPushSub.failed_count + 1)
            )
            await session.execute(delete(SpPushSub).where(SpPushSub.failed_count >= MAX_FAILURES))
    return len(sent)
