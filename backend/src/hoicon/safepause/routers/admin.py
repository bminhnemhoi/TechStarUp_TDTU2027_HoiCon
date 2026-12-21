"""`/v2/admin`: chỉ `role=admin`, người khác nhận 404. Mọi thay đổi ghi `sp_audit`. Không có chữ người dùng gửi, trừ khi
chính họ báo kết luận sai."""

from datetime import timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Select, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.db.session import get_sessionmaker
from hoicon.safepause import deps
from hoicon.safepause.deps import AdminUser, ApiError, get_admin, not_found
from hoicon.safepause.engine.urls import COMMUNITY, THREAT_SOURCES
from hoicon.safepause.models import (
    OfficialDomain,
    SpAlert,
    SpAudit,
    SpCheck,
    SpIncident,
    SpLead,
    SpLlmSpend,
    SpOrder,
    SpReport,
    SpUser,
    ThreatDomain,
)
from hoicon.safepause.schemas import LeadPatch, OrderPatch, ReportReview, UserPatch
from hoicon.safepause.services import accounts

router = APIRouter(prefix="/v2/admin", tags=["safepause: quản trị"], dependencies=[Depends(get_admin)])
PAGE_SIZE = 50
Page = Annotated[int, Query(ge=1, le=1000)]


def _columns(row: Any, *names: str) -> dict[str, Any]:
    return {name: getattr(row, name) for name in names}


async def _page(session: AsyncSession, query: Select[Any], page: int) -> tuple[list[Any], int]:
    total = await session.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
    rows = await session.scalars(query.offset((page - 1) * PAGE_SIZE).limit(PAGE_SIZE))
    return list(rows), total or 0


def _listing(items: list[dict[str, Any]], total: int, page: int) -> dict[str, Any]:
    return {"items": items, "total": total, "page": page, "page_size": PAGE_SIZE}


async def _find(session: AsyncSession, model: type[Any], row_id: UUID) -> Any:
    row = await session.get(model, row_id, with_for_update=True)
    if row is None:
        raise not_found()
    return row


def _audit(session: AsyncSession, admin: SpUser, action: str, target: str, detail: dict[str, Any]) -> None:
    session.add(SpAudit(actor_id=admin.id, action=action, target=target, detail=detail))


@router.get("/overview")
async def overview() -> dict[str, Any]:
    day, week = deps.now() - timedelta(days=1), deps.now() - timedelta(days=7)
    async with get_sessionmaker()() as session:

        async def count(model: type[Any], *where: Any) -> int:
            return await session.scalar(select(func.count()).select_from(model).where(*where)) or 0

        levels = await session.execute(
            select(SpCheck.level, func.count()).where(SpCheck.created_at > week).group_by(SpCheck.level)
        )
        p50, p95 = (
            await session.execute(
                select(
                    func.percentile_cont(0.5).within_group(SpCheck.latency_ms),
                    func.percentile_cont(0.95).within_group(SpCheck.latency_ms),
                ).where(SpCheck.created_at > week)
            )
        ).one()
        spend = await session.scalar(select(SpLlmSpend).order_by(SpLlmSpend.day.desc()).limit(1))
        return {
            "users": await count(SpUser),
            "users_week": await count(SpUser, SpUser.created_at > week),
            "checks_day": await count(SpCheck, SpCheck.created_at > day),
            "checks_week": await count(SpCheck, SpCheck.created_at > week),
            "checks_week_by_level": dict(levels.all()),
            "checks_week_with_ai": await count(SpCheck, SpCheck.created_at > week, SpCheck.model.is_not(None)),
            "latency_ms": {"p50": round(p50 or 0), "p95": round(p95 or 0)},
            "alerts_week": await count(SpAlert, SpAlert.created_at > week, ~SpAlert.is_drill),
            "alerts_week_answered": await count(
                SpAlert, SpAlert.created_at > week, SpAlert.status == "answered", ~SpAlert.is_drill
            ),
            "golden_week": await count(SpIncident, SpIncident.created_at > week),
            "reports_pending": await count(SpReport, SpReport.status == "pending"),
            "orders_reserved": await count(SpOrder, SpOrder.status == "reserved"),
            "leads_new": await count(SpLead, SpLead.status == "new"),
            "llm": {
                "day": spend.day if spend is not None else None,
                "cost_usd": float(spend.cost_usd) if spend is not None else 0.0,
                "calls": spend.calls if spend is not None else 0,
            },
        }


# --- Người dùng ------------------------------------------------------------------------------------------------------


def _user(row: SpUser) -> dict[str, Any]:
    return _columns(row, "id", "email", "display_name", "role", "plan", "status", "created_at", "last_login_at")


@router.get("/users")
async def list_users(q: Annotated[str, Query(max_length=100)] = "", page: Page = 1) -> dict[str, Any]:
    query = select(SpUser).order_by(SpUser.created_at.desc())
    if q.strip():
        needle = q.strip().lower()
        query = query.where(
            SpUser.email.contains(needle, autoescape=True)
            | func.lower(SpUser.display_name).contains(needle, autoescape=True)
        )
    async with get_sessionmaker()() as session:
        rows, total = await _page(session, query, page)
    return _listing([_user(row) for row in rows], total, page)


@router.patch("/users/{user_id}")
async def update_user(user_id: UUID, body: UserPatch, admin: AdminUser) -> dict[str, Any]:
    changes = body.model_dump(exclude_none=True)
    if user_id == admin.id and ("role" in changes or "status" in changes):
        raise ApiError(409, "own_account", "Không tự khóa hay tự bỏ quyền của chính mình được.")
    async with get_sessionmaker().begin() as session:
        row = await _find(session, SpUser, user_id)
        before = _columns(row, *changes)
        for name, value in changes.items():
            setattr(row, name, value)
        if changes.get("status") == "blocked":
            await accounts.revoke_sessions(session, row.id)
        if changes:
            _audit(session, admin, "user.update", f"user:{row.id}", {"from": before, "to": changes})
        return _user(row)


# --- Lượt kiểm -------------------------------------------------------------------------------------------------------


@router.get("/checks")
async def list_checks(page: Page = 1) -> dict[str, Any]:
    """Không trả chữ của tin, trừ lượt mà người dùng chủ động báo sai."""
    fields = ("id", "kind", "channel", "level", "rule_level", "ai_level", "ai_reason", "category", "latency_ms")
    async with get_sessionmaker()() as session:
        rows, total = await _page(session, select(SpCheck).order_by(SpCheck.created_at.desc()), page)
    items = [
        _columns(row, *fields, "feedback_correct", "created_at")
        | {"excerpt": row.excerpt_masked if row.feedback_correct is False else None}
        for row in rows
    ]
    return _listing(items, total, page)


# --- Tố giác ---------------------------------------------------------------------------------------------------------


async def _report(session: AsyncSession, row: SpReport) -> dict[str, Any]:
    check = await session.get(SpCheck, row.check_id) if row.check_id is not None else None
    item = _columns(row, "id", "kind", "domain", "value_hint", "category", "status", "created_at", "reviewed_at")
    item["note"] = row.note_masked
    item["check"] = (
        _columns(check, "id", "level", "headline", "signals") | {"excerpt": check.excerpt_masked} if check else None
    )
    return item


@router.get("/reports")
async def list_reports(
    status: Annotated[str, Query(pattern="^(pending|approved|rejected)$")] = "pending", page: Page = 1
) -> dict[str, Any]:
    query = select(SpReport).where(SpReport.status == status).order_by(SpReport.created_at)
    async with get_sessionmaker()() as session:
        rows, total = await _page(session, query, page)
        return _listing([await _report(session, row) for row in rows], total, page)


@router.get("/reports/{report_id}")
async def get_report(report_id: UUID) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        row = await session.get(SpReport, report_id)
        if row is None:
            raise not_found()
        return await _report(session, row)


@router.patch("/reports/{report_id}")
async def review_report(report_id: UUID, body: ReportReview, admin: AdminUser) -> dict[str, Any]:
    """Duyệt tên miền ⇒ vào danh sách chặn (nguồn `cong_dong`); rút lại ⇒ gỡ. Số và tài khoản có hiệu lực ngay."""
    async with get_sessionmaker().begin() as session:
        row = await _find(session, SpReport, report_id)
        before, row.status = row.status, body.status
        row.reviewed_by, row.reviewed_at = admin.id, deps.now()
        if row.kind == "domain" and body.status == "approved":
            await session.execute(
                insert(ThreatDomain)
                .values(domain=row.domain, source=COMMUNITY, category=row.category)
                .on_conflict_do_update(index_elements=["domain"], set_={"active": True, "last_seen": func.now()})
            )
        elif row.kind == "domain" and before == "approved":
            await session.execute(
                update(ThreatDomain)
                .where(ThreatDomain.domain == row.domain, ThreatDomain.source == COMMUNITY)
                .values(active=False)
            )
        _audit(session, admin, "report.review", f"report:{row.id}", {"from": before, "to": body.status})
        return await _report(session, row)


# --- Đơn giữ chỗ, tổ chức --------------------------------------------------------------------------------------------


async def _order(session: AsyncSession, row: SpOrder) -> dict[str, Any]:
    buyer = await session.get(SpUser, row.user_id)
    item = _columns(row, "id", "ref_code", "plan", "period", "price_vnd", "status", "created_at")
    return item | {"email": buyer.email if buyer else None, "display_name": buyer.display_name if buyer else None}


@router.get("/orders")
async def list_orders(page: Page = 1) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        rows, total = await _page(session, select(SpOrder).order_by(SpOrder.created_at.desc()), page)
        return _listing([await _order(session, row) for row in rows], total, page)


@router.get("/orders/{order_id}")
async def get_order(order_id: UUID) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        row = await session.get(SpOrder, order_id)
        if row is None:
            raise not_found()
        return await _order(session, row)


@router.patch("/orders/{order_id}")
async def update_order(order_id: UUID, body: OrderPatch, admin: AdminUser) -> dict[str, Any]:
    async with get_sessionmaker().begin() as session:
        row = await _find(session, SpOrder, order_id)
        before, row.status = row.status, body.status
        _audit(session, admin, "order.update", f"order:{row.id}", {"from": before, "to": body.status})
        return await _order(session, row)


def _lead(row: SpLead) -> dict[str, Any]:
    item = _columns(row, "id", "org", "contact_name", "email", "segment", "status", "created_at")
    return item | {"message": row.message_masked}


@router.get("/leads")
async def list_leads(page: Page = 1) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        rows, total = await _page(session, select(SpLead).order_by(SpLead.created_at.desc()), page)
    return _listing([_lead(row) for row in rows], total, page)


@router.get("/leads/{lead_id}")
async def get_lead(lead_id: UUID) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        row = await session.get(SpLead, lead_id)
    if row is None:
        raise not_found()
    return _lead(row)


@router.patch("/leads/{lead_id}")
async def update_lead(lead_id: UUID, body: LeadPatch, admin: AdminUser) -> dict[str, Any]:
    async with get_sessionmaker().begin() as session:
        row = await _find(session, SpLead, lead_id)
        before, row.status = row.status, body.status
        _audit(session, admin, "lead.update", f"lead:{row.id}", {"from": before, "to": body.status})
        return _lead(row)


# --- Dữ liệu, sổ thao tác --------------------------------------------------------------------------------------------


@router.get("/data-sources")
async def data_sources() -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        rows = await session.execute(
            select(
                ThreatDomain.source,
                func.count().filter(ThreatDomain.active.is_(True)),
                func.count().filter(ThreatDomain.active.is_(False)),
                func.max(ThreatDomain.last_seen),
            ).group_by(ThreatDomain.source)
        )
        official, checked = (
            await session.execute(select(func.count(), func.max(OfficialDomain.checked_at)).select_from(OfficialDomain))
        ).one()
    names = THREAT_SOURCES | {COMMUNITY: ("Người dùng báo, đã duyệt", None)}
    items = [
        {"source": code, "name": names.get(code, (code, None))[0], "url": names.get(code, (code, None))[1]}
        | {"active": active, "inactive": inactive, "updated_at": updated}
        for code, active, inactive, updated in rows
    ]
    return {"threat_sources": items, "official": {"count": official, "checked_at": checked}}


@router.get("/audit")
async def list_audit(page: Page = 1) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        rows, total = await _page(session, select(SpAudit).order_by(SpAudit.created_at.desc()), page)
    items = [_columns(row, "id", "actor_id", "action", "target", "detail", "created_at") for row in rows]
    return _listing(items, total, page)
