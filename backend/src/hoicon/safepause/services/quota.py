"""Hạn mức phần AI (spec 060 mục 6). Hết hạn mức KHÔNG chặn người dùng: luật, dữ liệu và mẫu soạn sẵn vẫn chạy."""

from hoicon.db.session import get_sessionmaker
from hoicon.safepause import deps
from hoicon.safepause.models import SpUser
from hoicon.safepause.services import consents
from hoicon.safepause.services.plans import PLANS

HOUR, DAY = 3600.0, 86400.0
GUEST_PER_DEVICE, GUEST_PER_IP = 20, 300


async def user_ai_block(user: SpUser) -> str | None:
    """Vì sao lượt này không được dùng AI; None = được dùng (và đã tính một lượt)."""
    async with get_sessionmaker()() as session:
        if not (await consents.current(session, user.id))["ai_processing"]:
            return "consent"
    limit = PLANS[user.plan]["ai_checks_per_day"]
    return "quota" if deps.over_limit(f"ai_{user.plan}", str(user.id), limit, DAY) else None


def guest_ai_block(device_hash: str, ip: str) -> str | None:
    """Khách: 20 lượt/giờ mỗi máy, và trần 300/giờ mỗi IP vì cả hội trường dùng chung Wi-Fi."""
    if deps.over_limit("ai_ip", ip, GUEST_PER_IP, HOUR):
        return "quota"
    return "quota" if deps.over_limit("ai_device", device_hash, GUEST_PER_DEVICE, HOUR) else None
