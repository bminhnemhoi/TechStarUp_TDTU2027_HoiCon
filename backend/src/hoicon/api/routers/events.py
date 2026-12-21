"""`POST /v1/events` (spec 021, FR-004): app Lính gác gửi lô sự kiện rủi ro (1–50).

Một lô = MỘT giao dịch: lưu sự kiện (`ON CONFLICT (id) DO NOTHING` ⇒ gửi lại cả lô vô hại), rồi với mỗi sự kiện MỚI
gọi `IncidentService.correlate_event` (mở/liên kết sự cố). Lỗi giữa chừng ⇒ rollback, app gửi lại được, không mất
sự kiện.
Thiết bị/gia đình/thành viên lấy từ token, không từ thân yêu cầu. Số điện thoại: chỉ `HMAC(pepper, h1)` + 3 số cuối
(ADR-006); h1 không vào DB, không vào log. Khớp `docs/schemas/events_batch.v1.json` / `events_result.v1.json`.
"""

import logging
import time
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from psycopg.errors import LockNotAvailable
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.agents.runtime import prepare_event, safe_alias
from hoicon.api.auth import DeviceClaims, get_current_device
from hoicon.db.models import Drill, Incident, Member, RiskEventRecord
from hoicon.db.session import get_sessionmaker
from hoicon.domain.events import RiskEventIn
from hoicon.domain.pii import hmac_h1
from hoicon.jobs.queue import enqueue
from hoicon.mcp_servers.threat import ThreatVerdict
from hoicon.services import AlertService, IncidentService, consent_gate
from hoicon.services import verification_service as vs

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1", tags=["events"])

MAX_BATCH = 50
# Hạn mức theo thiết bị (đếm trong bộ nhớ ⇒ chỉ đúng với một tiến trình, ADR-002). App thật gửi lô thưa (theo sự kiện,
# có gom); 30 lô/phút là rất rộng nhưng chặn được một thiết bị (hoặc client lỗi) xả liên tục làm nghẽn pool kết nối.
MAX_BATCHES_PER_WINDOW = 30
WINDOW_S = 60
MAX_TRACKED_DEVICES = 4096
# Chờ khóa tư vấn của thiết bị quá lâu ⇒ trả 503 thay vì giữ kết nối trong pool (mặc định chờ vô hạn).
LOCK_TIMEOUT_MS = 3000
BUSY = "Hệ thống đang bận, vui lòng thử lại sau ít giây."
CONSENT_WITHDRAWN = "consent_withdrawn"  # mã cố định: app dựa vào đây để hiện "cần đồng ý lại" (spec 034)

_batches: dict[UUID, deque[float]] = {}


def reset_limits() -> None:
    _batches.clear()


def _retry_after(device_id: UUID, now: float) -> int | None:
    """Ghi nhận một lô; ⇒ số giây phải đợi nếu thiết bị đã quá hạn mức trong cửa sổ, None nếu được nhận."""
    if device_id not in _batches and len(_batches) >= MAX_TRACKED_DEVICES:  # bộ nhớ có trần
        for key in [k for k, w in _batches.items() if not w or now - w[-1] >= WINDOW_S]:
            del _batches[key]
    if device_id not in _batches and len(_batches) >= MAX_TRACKED_DEVICES:  # vẫn đầy: bỏ nguồn cũ nhất (trần cứng)
        del _batches[next(iter(_batches))]
    window = _batches.setdefault(device_id, deque())
    while window and now - window[0] >= WINDOW_S:
        window.popleft()
    if len(window) >= MAX_BATCHES_PER_WINDOW:
        return max(1, int(WINDOW_S - (now - window[0])))
    window.append(now)
    return None


class EventsBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    events: list[RiskEventIn] = Field(min_length=1, max_length=MAX_BATCH)
    # Spec 062. Only restrict legacy notifications, never grant consent.
    manual_alerts_only: bool = False


class EventsResult(BaseModel):
    accepted: int
    duplicates: int
    incident_id: UUID | None
    incident_opened: bool


def _row(event: RiskEventIn, family_id: UUID, device_id: UUID) -> dict[str, Any]:
    """Dòng `risk_events`. `payload` = sự kiện đã BỎ `caller.h1`; cột `caller_*` chỉ có HMAC + 3 số cuối."""
    payload = event.model_dump(mode="json", exclude_none=True)
    row: dict[str, Any] = {
        "id": event.id,
        "family_id": family_id,
        "device_id": device_id,
        "type": event.type,
        "rule_id": event.rule_id,
        "rule_floor": event.rule_floor.value,
        "occurred_at": event.occurred_at,
        "is_drill": event.is_drill,
        "drill_id": event.drill_id,
        "app_category": event.app.category if event.app else None,
        "app_package": event.app.package if event.app else None,
        "call_duration_s": event.call.duration_s if event.call else None,
        "timing_detect_ms": event.timing.detect_ms if event.timing else None,
        "timing_pause_ms": event.timing.pause_ms if event.timing else None,
        "caller_hmac": None,
        "caller_kid": None,
        "caller_last3": None,
        "caller_in_contacts": None,
    }
    if event.caller is not None:
        row["caller_kid"], row["caller_hmac"] = hmac_h1(event.caller.h1)
        row["caller_last3"] = event.caller.last3
        row["caller_in_contacts"] = event.caller.in_contacts
        payload["caller"].pop("h1")
    row["payload"] = payload
    return row


async def _vet_drill_claims(
    events: list[RiskEventIn], *, family_id: UUID, member_id: UUID
) -> tuple[list[RiskEventIn], int]:
    """Spec 028 FR-003 (D2): cờ diễn tập CHỈ do máy chủ cấp. Mọi `drill_id` máy khai là một lời khai chưa kiểm: chỉ
    được tin khi khớp một bài `in_progress` của CHÍNH người cao tuổi này (thuộc gia đình của thiết bị) và `occurred_at`
    nằm trong khung giờ của bài. Ngược lại hạ cờ (`is_drill=false`, bỏ `drill_id`) ⇒ xử lý như sự cố THẬT: nghi ngờ thì
    coi là thật, vì một cảnh báo thừa ít hại hơn một vụ thật bị báo là diễn tập.
    ⇒ (sự kiện đã kiểm, số sự kiện bị hạ cờ)."""
    claimed = {e.drill_id for e in events if e.drill_id is not None}
    if not claimed and not any(e.is_drill for e in events):
        return events, 0
    windows: dict[UUID, tuple[datetime, datetime]] = {}
    if claimed:
        async with get_sessionmaker()() as session:
            rows = await session.execute(
                select(Drill.id, Drill.window_start, Drill.window_end).where(
                    Drill.id.in_(claimed),
                    Drill.family_id == family_id,
                    Drill.member_id == member_id,
                    Drill.status == "in_progress",
                )
            )
            windows = {row.id: (row.window_start, row.window_end) for row in rows}
    vetted: list[RiskEventIn] = []
    rejected = 0
    for event in events:
        if event.drill_id is None and not event.is_drill:
            vetted.append(event)
            continue
        window = windows.get(event.drill_id) if event.drill_id is not None else None
        if window is not None and window[0] <= event.occurred_at <= window[1] and event.is_drill:
            vetted.append(event)
            continue
        rejected += 1
        vetted.append(event.model_copy(update={"is_drill": False, "drill_id": None}))
    return vetted, rejected


async def _record_call_verification(
    session: AsyncSession, incident: Incident, event: RiskEventIn, threat: dict[str, Any]
) -> None:
    """Spec 026 FR-008: ghi kết quả tra số gọi đến (`actor=system`, `via=call`) NGAY ở đây vì request còn h1; trạng thái
    đồ thị không mang h1 nên không băm lại được. Chỉ HMAC + 3 số cuối vào bảng. Một dòng mỗi (sự cố, số) nhờ UNIQUE một
    phần + ON CONFLICT DO NOTHING. Tra lỗi (`error`) ⇒ không ghi: "chưa có trong danh sách" khi chưa tra được là sai."""
    if event.caller is None or "error" in threat:
        return
    outcome = vs.Outcome(
        decision=vs.decide_phone(ThreatVerdict.model_validate(threat)),
        subject=hmac_h1(event.caller.h1),
        last3=event.caller.last3,
    )
    await vs.record(
        session,
        family_id=incident.family_id,
        incident_id=incident.id,
        actor="system",
        actor_id=None,
        via="call",
        outcome=outcome,
    )


async def start_graph_payload(
    session: AsyncSession, incident: Incident, event: RiskEventIn, *, guardian_alerts: bool = True, sim: bool = False
) -> dict[str, Any]:
    """Payload khởi động đồ thị (đã bỏ h1 + tên gói, ADR-006) và ghi kết quả tra số gọi đến (spec 026 FR-008).
    Dùng chung
    cho job `start_graph` (`_start_graph`) và `POST /v1/sim/runs` (mô phỏng tự chạy đồ thị bằng runtime phát lại)."""
    threat, event_data = await prepare_event(session, event)
    await _record_call_verification(session, incident, event, threat)
    member = await session.get(Member, incident.member_id)
    payload = {
        "event": event_data,
        "threat": threat,
        "incident_id": str(incident.id),
        "family_id": str(incident.family_id),
        "elder_alias": safe_alias(member.alias if member else None),
        "is_demo": bool(incident.is_demo),
        # Spec 034 FR-005: chưa đồng ý `guardian_alerts` ⇒ đồ thị vẫn chạy (an toàn người cao tuổi), không xếp tin Zalo.
        "guardian_alerts": guardian_alerts,
    }
    if sim:  # spec 033 FR-004: chỉ đặt khi mô phỏng ⇒ payload sự cố thường không đổi
        payload["sim"] = True
    return payload


async def _start_graph(
    session: AsyncSession, incident: Incident, event: RiskEventIn, *, guardian_alerts: bool = True, sim: bool = False
) -> None:
    """Spec 024 FR-006: sự cố đạt mức cảnh báo (cùng ngưỡng với cảnh báo nhanh) ⇒ xếp job chạy đồ thị tác tử, cùng
    giao dịch với lô. Khóa theo sự cố ⇒ một sự cố một lượt dù nhiều sự kiện liên kết vào. Payload đã bỏ h1 + tên gói
    (ADR-006): bảng `jobs` giữ dòng đã chạy xong."""
    payload = await start_graph_payload(session, incident, event, guardian_alerts=guardian_alerts, sim=sim)
    await enqueue(session, "start_graph", payload, key=f"{incident.id}:graph:start")


class _Unavailable(Exception):
    """Lỗi tạm của `ingest_events` ⇒ 503 ở route (không nêu chi tiết nội bộ)."""

    def __init__(self, detail: str, headers: dict[str, str] | None = None) -> None:
        super().__init__(detail)
        self.detail, self.headers = detail, headers


@dataclass(frozen=True)
class Ingested:
    accepted: int
    incident_id: UUID | None
    opened: bool
    pending_starts: list[tuple[Incident, RiskEventIn]] = field(default_factory=list)  # chỉ khi `defer_graph`


async def ingest_events(
    events: list[RiskEventIn],
    *,
    device_id: UUID,
    family_id: UUID,
    member_id: UUID,
    guardian_alerts: bool = True,
    sim: bool = False,
    defer_graph: bool = False,
    manual_alerts_only: bool = False,
) -> Ingested:
    """Ghi lô sự kiện + mở/liên kết sự cố + cảnh báo nhanh + xếp job `start_graph`, MỘT giao dịch. Dùng chung cho
    `POST /v1/events` và `POST /v1/sim/runs` (spec 033 FR-005: mô phỏng đi cùng đường với máy thật). `defer_graph`:
    không xếp job khởi động đồ thị mà trả sự cố cho người gọi tự chạy sau commit (mô phỏng phát lại cần runtime riêng).
    ⇒ `_Unavailable` khi thiếu khóa băm (503) hoặc chờ khóa thiết bị quá hạn (503 + Retry-After)."""
    try:
        rows = sorted((_row(event, family_id, device_id) for event in events), key=lambda row: row["id"])
    except RuntimeError as exc:  # thiếu pepper: lỗi cấu hình của ta ⇒ 503, không nêu chi tiết, không lưu gì
        logger.error("events: không băm được số gọi đến (%s)", type(exc).__name__)
        raise _Unavailable("Dịch vụ chưa sẵn sàng") from None
    pending: list[tuple[Incident, RiskEventIn]] = []
    try:
        async with get_sessionmaker().begin() as session:
            await session.execute(text(f"SET LOCAL lock_timeout = {int(LOCK_TIMEOUT_MS)}"))
            stored = await session.scalars(
                insert(RiskEventRecord)
                .values(rows)
                .on_conflict_do_nothing(index_elements=["id"])
                .returning(RiskEventRecord.id)
            )
            fresh = set(stored.all())
            incident_id = None
            opened = False
            seen: set[UUID] = set()
            # Theo thứ tự xảy ra (ổn định trong lô): sự kiện cũ hơn mở sự cố trước, sự kiện sau liên kết vào.
            for event in sorted(events, key=lambda e: e.occurred_at):
                if event.id not in fresh or event.id in seen:
                    continue
                seen.add(event.id)
                result = await IncidentService.correlate_event(
                    session, event, device_id=device_id, family_id=family_id, member_id=member_id
                )
                if result is not None:
                    incident_id, opened = result.incident.id, opened or result.opened
                    if result.incident.level in ("high", "critical"):
                        notify = guardian_alerts and (not manual_alerts_only or event.type == "ask_child_pressed")
                        if notify:  # chưa đồng ý báo người giám hộ ⇒ nhận sự kiện nhưng không gửi Zalo
                            await AlertService.trigger_guardian_fast_alert(
                                session, incident=result.incident, event=event, sim=sim
                            )
                        if defer_graph:
                            pending.append((result.incident, event))
                        else:
                            await _start_graph(session, result.incident, event, guardian_alerts=notify, sim=sim)
            accepted = len(fresh)
    except OperationalError as exc:
        if not isinstance(exc.orig, LockNotAvailable):
            raise
        logger.warning("events: chờ khóa thiết bị quá hạn")
        raise _Unavailable(BUSY, {"Retry-After": "2"}) from None
    return Ingested(accepted, incident_id, opened, pending)


@router.post("/events", response_model=EventsResult)
async def post_events(batch: EventsBatch, claims: Annotated[DeviceClaims, Depends(get_current_device)]) -> EventsResult:
    wait = _retry_after(claims.device_id, time.monotonic())
    if wait is not None:
        logger.info("events: thiết bị vượt hạn mức lô")
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail=BUSY, headers={"Retry-After": str(wait)})
    async with get_sessionmaker()() as session:
        consent = await consent_gate.state_for(session, claims.member_id)
    if not consent.core_protection:  # spec 034 FR-005: đã rút (hoặc chưa có) đồng ý ⇒ không nhận, không ghi gì
        logger.info("events: thiết bị bị từ chối vì chưa/không còn đồng ý core_protection")
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=CONSENT_WITHDRAWN)
    events, rejected = await _vet_drill_claims(batch.events, family_id=claims.family_id, member_id=claims.member_id)
    if rejected:  # không ghi id hay định danh: chỉ số lượng (máy có thể khai bậy bất cứ id nào)
        logger.warning("events: drill flag rejected (%d sự kiện coi như thật)", rejected)
    try:
        ingested = await ingest_events(
            events,
            device_id=claims.device_id,
            family_id=claims.family_id,
            member_id=claims.member_id,
            guardian_alerts=consent.guardian_alerts,
            manual_alerts_only=batch.manual_alerts_only,
        )
    except _Unavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail=exc.detail, headers=exc.headers) from None
    accepted, incident_id, opened = ingested.accepted, ingested.incident_id, ingested.opened
    logger.info("events: accepted=%d duplicates=%d incident_opened=%s", accepted, len(batch.events) - accepted, opened)
    return EventsResult(
        accepted=accepted, duplicates=len(batch.events) - accepted, incident_id=incident_id, incident_opened=opened
    )
