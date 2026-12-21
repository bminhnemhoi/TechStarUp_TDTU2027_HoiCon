"""Tra số điện thoại và số tài khoản đã băm trên máy: danh sách đe dọa (`threat_indicators`) + báo cáo đã duyệt của
cộng đồng. Máy chủ chỉ thấy h1 và 3 số cuối; so khớp bằng `HMAC(pepper, h1)`."""

import logging
from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.domain.pii import candidate_hmacs
from hoicon.mcp_servers.threat import lookup_h1
from hoicon.safepause.engine import Signal, SourceRef
from hoicon.safepause.engine.urls import COMMUNITY, own_source, threat_source
from hoicon.safepause.models import SpReport
from hoicon.services.verification_service import HIGH_CONFIDENCE

logger = logging.getLogger(__name__)
# Báo cáo của người dùng chưa đủ để kết tội một số: số bị mượn tên thì chủ thật cũng bị báo (spec 061 T6).
REPORTED_TEXT = "Đã có người báo số này. Số có thể bị mượn tên, nên cứ cúp máy và gọi lại bằng số có sẵn."


@dataclass(frozen=True)
class HashedRef:
    kind: str  # "phone" | "account"
    h1: str
    last3: str


async def inspect(session: AsyncSession, refs: Sequence[HashedRef]) -> tuple[list[Signal], list[SourceRef]]:
    signals: list[Signal] = []
    sources: list[SourceRef] = []
    for ref in refs:
        name = "Số điện thoại" if ref.kind == "phone" else "Số tài khoản"
        hint = f"***{ref.last3}"
        try:
            hashes = [digest for _, digest in candidate_hmacs(ref.h1)]
        except RuntimeError:  # thiếu pepper: lỗi cấu hình của ta, không được làm hỏng phần luật và đường link
            logger.error("tra số: thiếu khóa băm, bỏ qua phần số điện thoại/tài khoản")
            break
        if ref.kind == "phone":
            threat = await lookup_h1(session, ref.h1)
            if threat.verdict == "flagged":
                sure = threat.confidence >= HIGH_CONFIDENCE
                signals.append(
                    Signal(
                        "listed_phone",
                        f"{name} này nằm trong danh sách cảnh báo lừa đảo",
                        "data",
                        hint,
                        100 if sure else 55,
                        "critical" if sure else "high",
                    )
                )
                sources.append(own_source(threat.source or "Danh sách cảnh báo HỏiCon"))
                continue
        approved, latest = (
            await session.execute(
                select(func.count(), func.max(SpReport.reviewed_at)).where(
                    SpReport.kind == ref.kind, SpReport.value_hash.in_(hashes), SpReport.status == "approved"
                )
            )
        ).one()
        if approved:
            # Nhiều số bị báo trong một tin vẫn chỉ tính điểm một lần: riêng báo cáo không bao giờ vượt `medium`.
            weight = 0 if any(signal.text == REPORTED_TEXT for signal in signals) else 30
            signals.append(Signal(f"reported_{ref.kind}", REPORTED_TEXT, "data", hint, weight, "medium"))
            sources.append(threat_source(COMMUNITY, latest))
    return signals, sources
