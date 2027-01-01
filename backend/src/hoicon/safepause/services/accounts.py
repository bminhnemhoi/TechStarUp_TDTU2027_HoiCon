"""Tài khoản: mật khẩu (scrypt), phiên cookie, xuất và xóa toàn bộ dữ liệu."""

import asyncio
import base64
import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.db.models import Family, PairingCode
from hoicon.safepause import deps
from hoicon.safepause.models import (
    SpAlert,
    SpAlertReply,
    SpAudit,
    SpBase,
    SpCheck,
    SpCircle,
    SpCircleMember,
    SpConsent,
    SpDrillRun,
    SpIncident,
    SpLead,
    SpOrder,
    SpPauseEvent,
    SpPushSub,
    SpReport,
    SpSession,
    SpUser,
)
from hoicon.safepause.services import consents
from hoicon.safepause.services.alerts import circles_of

# n = 2^15 tốn khoảng 32 MB và 0,1–0,2 giây mỗi lần; tham số nằm trong chuỗi băm nên sau này nâng được.
SCRYPT_LOG_N, SCRYPT_R, SCRYPT_P = 15, 8, 3
_hashing = asyncio.Semaphore(4)  # chặn một đợt đăng nhập dồn dập ngốn hết RAM
_FAMILIES = (("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"), ("Windows", "Windows"), ("Mac OS", "Mac"))


def _scrypt(password: str, salt: bytes, log_n: int, r: int, p: int) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**log_n, r=r, p=p, maxmem=2**26, dklen=32)


def _encode(salt: bytes, digest: bytes) -> str:
    parts = (base64.b64encode(part).decode() for part in (salt, digest))
    return "$".join(("scrypt", str(SCRYPT_LOG_N), str(SCRYPT_R), str(SCRYPT_P), *parts))


# Băm giả: email không tồn tại vẫn tốn đúng chừng ấy thời gian, nên không dò được ai có tài khoản.
_DUMMY = _encode(b"\0" * 16, b"\0" * 32)


async def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    async with _hashing:
        digest = await asyncio.to_thread(_scrypt, password, salt, SCRYPT_LOG_N, SCRYPT_R, SCRYPT_P)
    return _encode(salt, digest)


async def verify_password(password: str, stored: str | None) -> bool:
    _, log_n, r, p, salt, expected = (stored or _DUMMY).split("$")
    async with _hashing:
        digest = await asyncio.to_thread(_scrypt, password, base64.b64decode(salt), int(log_n), int(r), int(p))
    return hmac.compare_digest(digest, base64.b64decode(expected)) and stored is not None


def device_family(user_agent: str) -> str:
    return next((name for needle, name in _FAMILIES if needle in user_agent), "Khác")


def open_session(session: AsyncSession, user: SpUser, user_agent: str) -> str:
    """⇒ token đặt vào cookie `sp_session`; DB chỉ giữ băm."""
    token, digest = deps.new_token()
    now = datetime.now(UTC)
    session.add(
        SpSession(
            user_id=user.id,
            token_hash=digest,
            expires_at=now + deps.COOKIE_TTL,
            user_agent_family=device_family(user_agent),
        )
    )
    user.last_login_at = now
    return token


async def revoke_sessions(session: AsyncSession, user_id: uuid.UUID, *, keep: uuid.UUID | None = None) -> None:
    query = update(SpSession).where(SpSession.user_id == user_id, SpSession.revoked_at.is_(None))
    if keep is not None:
        query = query.where(SpSession.id != keep)
    await session.execute(query.values(revoked_at=datetime.now(UTC)))


async def keep_alerting(session: AsyncSession, token: str) -> bool:
    """Gia hạn phiên báo người thân của app (P2-25) ⇒ máy này còn báo được ai không.

    False khi phiên đã chết (thu hồi, hết hạn, tài khoản bị khóa), hoặc máy ghép bằng mã mà người thân đã gỡ nó ra: app
    phải nói "Mất kết nối" thay vì hứa sẽ báo. Phiên đã chết không sống lại."""
    now = deps.now()
    user = await session.scalar(
        select(SpUser)
        .join(SpSession, SpSession.user_id == SpUser.id)
        .where(
            SpSession.token_hash == deps.hash_token(token),
            SpSession.revoked_at.is_(None),
            SpSession.expires_at > now,
            SpUser.status == "active",
        )
    )
    if user is None:
        return False
    await session.execute(
        update(SpSession)
        .where(SpSession.token_hash == deps.hash_token(token), SpSession.revoked_at.is_(None))
        .values(expires_at=now + deps.COOKIE_TTL)
    )
    if user.family_id is None:  # đăng nhập bằng email: vòng trống là chưa mời ai, không phải mất kết nối
        return True
    members = await members_of(session, (await get_circle(session, user)).id)
    return any(m["can_receive"] for m in members)


async def get_circle(session: AsyncSession, user: SpUser) -> SpCircle:
    """Mỗi người có đúng một vòng của mình, lập khi đăng ký."""
    circle = await session.scalar(select(SpCircle).where(SpCircle.owner_id == user.id))
    if circle is None:
        circle = SpCircle(owner_id=user.id, name=f"Nhà của {user.display_name}"[:60])
        session.add(circle)
        await session.flush()
    return circle


async def members_of(session: AsyncSession, circle_id: uuid.UUID) -> list[dict[str, Any]]:
    rows = await session.execute(
        select(SpCircleMember, SpUser.display_name, SpUser.status, SpUser.family_id)
        .join(SpUser, SpUser.id == SpCircleMember.user_id)
        .where(SpCircleMember.circle_id == circle_id, SpCircleMember.left_at.is_(None))
        .order_by(SpCircleMember.priority.asc().nulls_last(), SpCircleMember.created_at, SpCircleMember.id)
    )
    return [
        {
            "id": member.id,
            "display_name": name,
            "relation": member.relation,
            "can_receive": member.can_receive and state == "active",
            "priority": member.priority,
            "is_phone": family_id is not None,
        }
        for member, name, state, family_id in rows
    ]


async def me(session: AsyncSession, user: SpUser) -> dict[str, Any]:
    circle = await get_circle(session, user)
    choices = await consents.current(session, user.id)
    answered = select(SpAlertReply.alert_id).where(SpAlertReply.responder_user.is_not(None))
    unread = await session.scalar(
        select(func.count())
        .select_from(SpAlert)
        .where(
            circles_of(user.id),
            SpAlert.from_user != user.id,
            SpAlert.status != "expired",
            SpAlert.expires_at > datetime.now(UTC),
            SpAlert.id.not_in(answered),
        )
    )
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "role": user.role,
        "plan": user.plan,
        "large_text": user.large_text,
        "save_history": user.save_history,
        "consents": {name: choices[name] for name in consents.PURPOSES if name != "research"},
        "circle": {"id": circle.id, "name": circle.name, "members": await members_of(session, circle.id)},
        "unread_alerts": unread,
    }


async def set_history(session: AsyncSession, user: SpUser, enabled: bool) -> None:
    """Tắt lịch sử là rút đồng ý lưu ⇒ xóa luôn những lượt kiểm đã lưu."""
    user.save_history = enabled
    if not enabled:
        await session.execute(delete(SpCheck).where(SpCheck.user_id == user.id))


# --- Xuất, xóa -------------------------------------------------------------------------------------------------------

# Không xuất băm token, băm mật khẩu, khóa thông báo đẩy: không giúp gì cho người dùng, lộ ra thì hại.
_SECRET_COLUMNS = {"password_hash", "token_hash", "share_token_hash", "endpoint", "p256dh", "auth", "device_hash"}
_SECRET_COLUMNS |= {"from_device_hash", "value_hash"}
# Internal delivery state references other members, not the sender's account data.
_SECRET_COLUMNS |= {"notified_members", "pending_members", "next_recipient_at"}


def _plain(value: Any) -> Any:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value) if isinstance(value, uuid.UUID | Decimal) else value


def _dump(row: Any) -> dict[str, Any]:
    return {
        column.name: _plain(getattr(row, column.key))
        for column in row.__table__.columns
        if column.name not in _SECRET_COLUMNS
    }


async def export(session: AsyncSession, user: SpUser) -> dict[str, Any]:
    owned: dict[str, tuple[type[Any], Any]] = {
        "consents": (SpConsent, SpConsent.user_id == user.id),
        "sessions": (SpSession, SpSession.user_id == user.id),
        "circle": (SpCircle, SpCircle.owner_id == user.id),
        "memberships": (SpCircleMember, SpCircleMember.user_id == user.id),
        "checks": (SpCheck, SpCheck.user_id == user.id),
        "alerts": (SpAlert, SpAlert.from_user == user.id),
        "alert_replies": (SpAlertReply, SpAlertReply.responder_user == user.id),
        "push_subscriptions": (SpPushSub, SpPushSub.user_id == user.id),
        "pause_events": (SpPauseEvent, SpPauseEvent.user_id == user.id),
        "golden_incidents": (SpIncident, SpIncident.user_id == user.id),
        "drill_runs": (SpDrillRun, SpDrillRun.user_id == user.id),
        "reports": (SpReport, SpReport.user_id == user.id),
        "orders": (SpOrder, SpOrder.user_id == user.id),
        "leads": (SpLead, SpLead.email == user.email),
    }
    out: dict[str, Any] = {"exported_at": datetime.now(UTC).isoformat(), "account": _dump(user)}
    for name, (model, mine) in owned.items():
        out[name] = [_dump(row) for row in await session.scalars(select(model).where(mine))]
    return out


async def delete_account(session: AsyncSession, user: SpUser) -> None:
    """Xóa cứng: khóa ngoại CASCADE kéo theo mọi dòng của người dùng. `sp_audit` chỉ còn id."""
    await session.execute(delete(SpLead).where(SpLead.email == user.email))
    waiting = select(PairingCode.family_id).where(PairingCode.invited_by == user.id, PairingCode.used_at.is_(None))
    await session.execute(delete(Family).where(Family.id.in_(waiting)))  # gia đình trống của mã chưa ai nhập
    await session.execute(delete(SpUser).where(SpUser.id == user.id))
    session.add(SpAudit(actor_id=user.id, action="account.delete", target=f"user:{user.id}"))


def owned_tables() -> set[str]:
    """Mọi bảng có cột trỏ về người dùng (để test bắt bảng mới quên xuất)."""
    columns = {"user_id", "owner_id", "from_user", "responder_user"}
    return {m.__tablename__ for m in SpBase.__subclasses__() if columns & {c.name for c in m.__table__.columns}}
