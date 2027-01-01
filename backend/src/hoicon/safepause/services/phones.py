"""Ghép máy của người thân bằng một mã 6 số (P2-23).

Con đăng nhập web, xin mã. Máy của ba mẹ nhập mã ở `POST /v1/pair` thì cùng lúc: (1) là thiết bị của một gia đình `/v1`
như trước, (2) có tài khoản SafePause riêng của máy đó, không email và không đăng nhập bằng mật khẩu được, nằm sẵn trong
vòng tin cậy của con. Nhờ vậy "tự báo người thân" dùng được mà ba mẹ không phải gõ email.

Mỗi mã một gia đình `/v1` riêng: xóa dữ liệu máy của mẹ không đụng tới máy của ba. Máy mới KHÔNG tự bật mục đích đồng ý
nào: người cầm máy vẫn phải tự chọn "Khi nào báo" trong app.
"""

import base64
import secrets
from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.db.ids import new_id
from hoicon.db.models import Family, Member, PairingCode
from hoicon.domain.pii import hmac_pairing_code, mask_text
from hoicon.safepause import deps
from hoicon.safepause.models import SpCircleMember, SpSession, SpUser
from hoicon.safepause.services import accounts

CODE_TTL = timedelta(minutes=15)
NAME_MAX = 20


async def drop_unused(session: AsyncSession, user_id: UUID) -> None:
    """Xóa mã chưa dùng của người này cùng gia đình trống đi kèm: mỗi lúc chỉ một mã sống, không để lại tên."""
    waiting = select(PairingCode.family_id).where(PairingCode.invited_by == user_id, PairingCode.used_at.is_(None))
    families = list(await session.scalars(waiting.with_for_update()))
    if families:
        await session.execute(delete(Family).where(Family.id.in_(families)))


async def create_code(session: AsyncSession, user: SpUser, name: str) -> tuple[str, datetime]:
    await drop_unused(session, user.id)
    alias = mask_text(name)[:NAME_MAX]
    # App hiện tên này làm tên người thân ("Nhắn Hùng"), nên để đúng tên người con, không phải "Nhà của …".
    family = Family(id=new_id(), display_name=user.display_name[:60], region="nam")
    session.add(family)
    await session.flush()
    session.add(Member(id=new_id(), family_id=family.id, role="protected", alias=alias))
    expires_at = deps.now() + CODE_TTL
    for _ in range(20):  # trùng băm với một mã chưa dùng khác (chỉ số unique) ⇒ bốc lại
        code = f"{secrets.randbelow(10**6):06d}"
        try:
            async with session.begin_nested():
                session.add(
                    PairingCode(
                        family_id=family.id,
                        code_hash=hmac_pairing_code(code),
                        expires_at=expires_at,
                        invited_by=user.id,
                    )
                )
        except IntegrityError:
            continue
        return code, expires_at
    raise RuntimeError("không sinh được mã ghép không trùng")


async def join(session: AsyncSession, family: Family, member: Member, invited_by: UUID) -> str | None:
    """Tạo tài khoản của máy, vào vòng của nhau với người mời ⇒ token phiên `/v2`; None nếu tài khoản mời đã khóa."""
    child = await session.scalar(select(SpUser).where(SpUser.id == invited_by, SpUser.status == "active"))
    if child is None:
        return None
    name = member.alias or "Người thân"
    phone = SpUser(
        id=new_id(),
        email=f"{new_id()}@may.invalid",  # tên miền .invalid không bao giờ nhận được thư (RFC 2606)
        password_hash=_no_password(),
        display_name=name,
        large_text=True,
        save_history=False,
        family_id=family.id,
    )
    session.add(phone)
    await session.flush()
    theirs, ours = await accounts.get_circle(session, phone), await accounts.get_circle(session, child)
    session.add(SpCircleMember(circle_id=theirs.id, user_id=child.id))
    # Máy của ba mẹ chỉ gửi, không nhận lời nhắn của con: để `can_receive` tắt thì nó không chiếm một lượt báo.
    session.add(SpCircleMember(circle_id=ours.id, user_id=phone.id, relation=name, can_receive=False))
    return accounts.open_session(session, phone, "Android")


async def extend_session(session: AsyncSession, family_id: UUID) -> None:
    """Máy còn sống thì phiên báo người thân còn hạn (P2-25). Phiên đã thu hồi không sống lại; máy ghép bằng mã Zalo
    không có phiên này nên không đổi gì.

    ponytail: máy tắt quá 30 ngày thì phiên đã bị dọn (`cleanup.py`), phải ghép lại; cấp phiên mới ở đây nếu hay gặp."""
    mine = select(SpUser.id).where(SpUser.family_id == family_id, SpUser.status == "active")
    await session.execute(
        update(SpSession)
        .where(SpSession.user_id.in_(mine), SpSession.revoked_at.is_(None))
        .values(expires_at=deps.now() + deps.COOKIE_TTL)
    )


async def room_left(session: AsyncSession, user: SpUser, limit: int) -> bool:
    circle = await accounts.get_circle(session, user)
    active = select(func.count()).where(SpCircleMember.circle_id == circle.id, SpCircleMember.left_at.is_(None))
    return (await session.scalar(active) or 0) < limit


def _no_password() -> str:
    """Đúng dạng băm mật khẩu nhưng không mật khẩu nào khớp được: 256 bit ngẫu nhiên, không lưu ở đâu khác."""
    salt, digest = (base64.b64encode(secrets.token_bytes(n)).decode() for n in (16, 32))
    return "$".join(
        ("scrypt", str(accounts.SCRYPT_LOG_N), str(accounts.SCRYPT_R), str(accounts.SCRYPT_P), salt, digest)
    )
