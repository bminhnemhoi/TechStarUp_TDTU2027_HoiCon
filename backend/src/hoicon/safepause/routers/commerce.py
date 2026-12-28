"""Tố giác (tên miền, số, tài khoản), đơn giữ chỗ, và tổ chức để lại liên hệ."""

import secrets
from typing import Any

from fastapi import APIRouter, Request, status
from sqlalchemy import select

from hoicon.db.session import get_sessionmaker
from hoicon.domain.pii import hmac_h1, mask_text
from hoicon.safepause import deps
from hoicon.safepause.deps import ApiError, CurrentActor, CurrentUser, not_found
from hoicon.safepause.engine.urls import blockable, host_of
from hoicon.safepause.models import OfficialDomain, SpLead, SpOrder, SpReport
from hoicon.safepause.schemas import LeadIn, Ok, OrderIn, OrderOut, ReportIn
from hoicon.safepause.services.plans import PAYMENT_NOTE, PLANS

router = APIRouter(prefix="/v2", tags=["safepause: tố giác, gói, tổ chức"])
HOUR, DAY = 3600.0, 86400.0
_REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"  # bỏ 0/O, 1/I: đọc qua điện thoại không nhầm


@router.post("/reports", response_model=Ok, status_code=status.HTTP_201_CREATED)
async def create_report(body: ReportIn, request: Request, actor: CurrentActor) -> Ok:
    """Vào hàng chờ duyệt. Số điện thoại và tài khoản chỉ nhận dạng đã băm trên máy."""
    deps.enforce("reports_ip", deps.client_ip(request), 60, HOUR)
    if actor.user is not None:
        deps.enforce("reports_user", str(actor.user.id), 30, DAY)
    domain = digest = hint = None
    async with get_sessionmaker().begin() as session:
        if body.kind == "domain":
            domain = blockable(host_of(body.domain or "") or "")
            if domain is None:
                raise ApiError(
                    422,
                    "invalid",
                    "Chưa nhận được địa chỉ này. Dán đủ đường link; trang dùng chung như Facebook thì bỏ qua.",
                )
            if await session.get(OfficialDomain, domain) is not None:
                raise ApiError(422, "official_domain", "Trang này nằm trong sổ trang chính thức của SafePause.")
            same = SpReport.domain == domain
        else:
            if body.h1 is None or body.last3 is None:
                raise ApiError(422, "invalid", "Bạn nhập lại số cần báo nhé.")
            digest, hint = hmac_h1(body.h1)[1], body.last3
            same = SpReport.value_hash == digest
        user_id = actor.user.id if actor.user is not None else None
        mine = SpReport.user_id == user_id if user_id is not None else SpReport.user_id.is_(None)
        waiting = await session.scalar(
            select(SpReport.id).where(SpReport.kind == body.kind, same, mine, SpReport.status == "pending").limit(1)
        )
        if waiting is None:  # cùng một người báo lại cùng một thứ: một phiếu là đủ
            session.add(
                SpReport(
                    user_id=user_id,
                    kind=body.kind,
                    domain=domain,
                    value_hash=digest,
                    value_hint=hint,
                    category=body.category,
                    note_masked=mask_text(body.note) if body.note else None,
                )
            )
    return Ok()


def _order(row: SpOrder) -> dict[str, Any]:
    return {
        "ref": row.ref_code,
        "plan": row.plan,
        "period": row.period,
        "price_vnd": row.price_vnd,
        "status": row.status,
        "note": PAYMENT_NOTE,
        "created_at": row.created_at,
    }


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def create_order(body: OrderIn, user: CurrentUser) -> dict[str, Any]:
    """Giữ chỗ. Đã có chỗ đang chờ cho cùng gói và kỳ thì trả lại chính chỗ đó."""
    deps.enforce("orders", str(user.id), 20, DAY)
    async with get_sessionmaker().begin() as session:
        row = await session.scalar(
            select(SpOrder)
            .where(
                SpOrder.user_id == user.id,
                SpOrder.plan == body.plan,
                SpOrder.period == body.period,
                SpOrder.status == "reserved",
            )
            .limit(1)
        )
        if row is None:
            row = SpOrder(
                user_id=user.id,
                plan=body.plan,
                period=body.period,
                price_vnd=PLANS[body.plan][f"price_{body.period}_vnd"],
                ref_code="SP" + "".join(secrets.choice(_REF_ALPHABET) for _ in range(8)),
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
        return _order(row)


@router.get("/orders/{ref}", response_model=OrderOut)
async def get_order(ref: str, user: CurrentUser) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        row = await session.scalar(select(SpOrder).where(SpOrder.ref_code == ref.upper(), SpOrder.user_id == user.id))
    if row is None:
        raise not_found("Không tìm thấy mã giữ chỗ này.")
    return _order(row)


@router.post("/leads", response_model=Ok, status_code=status.HTTP_201_CREATED)
async def create_lead(body: LeadIn, request: Request) -> Ok:
    deps.strict_same_origin(request)
    deps.enforce("leads_ip", deps.client_ip(request), 20, HOUR)
    async with get_sessionmaker().begin() as session:
        session.add(
            SpLead(
                org=body.org,
                contact_name=mask_text(body.contact_name),
                email=body.email,
                segment=body.segment,
                message_masked=mask_text(body.message)[:1000],
            )
        )
    return Ok()
