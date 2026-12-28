"""`/v2/golden`: danh bạ tổng đài (công khai) và các việc cần làm sau khi lỡ chuyển tiền (cần đăng nhập để lưu)."""

from datetime import timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from hoicon.db.session import get_sessionmaker
from hoicon.safepause import deps
from hoicon.safepause.deps import ApiError, CurrentUser, not_found
from hoicon.safepause.models import SpIncident, SpUser
from hoicon.safepause.schemas import (
    BankDirectory,
    IncidentIn,
    IncidentList,
    IncidentOut,
    IncidentPatch,
    ReportDraft,
    ReportDraftIn,
)
from hoicon.safepause.services import golden
from hoicon.safepause.services.quota import user_ai_block

router = APIRouter(prefix="/v2/golden", tags=["safepause: giờ vàng"])
DAY = 86400.0


@router.get("/banks", response_model=BankDirectory)
async def list_banks() -> dict[str, Any]:
    return golden.directory()


@router.post("/incidents", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
async def create_incident(body: IncidentIn, user: CurrentUser) -> dict[str, Any]:
    deps.enforce("golden", str(user.id), 30, DAY)
    if body.happened_at.tzinfo is None or body.happened_at > deps.now() + timedelta(minutes=5):
        raise ApiError(422, "invalid", "Giờ xảy ra chưa đúng. Bạn chọn lại nhé.")
    if body.bank_id is not None and golden.bank_by_id(body.bank_id) is None:
        raise ApiError(422, "invalid", "Chưa có ngân hàng này trong danh bạ. Bạn chọn “Khác” nhé.")
    async with get_sessionmaker().begin() as session:
        incident = SpIncident(user_id=user.id, steps={}, **body.model_dump())
        session.add(incident)
        await session.flush()
        await session.refresh(incident)
        return golden.render(incident)


@router.get("/incidents", response_model=IncidentList)
async def list_incidents(user: CurrentUser) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        rows = await session.scalars(
            select(SpIncident).where(SpIncident.user_id == user.id).order_by(SpIncident.created_at.desc()).limit(20)
        )
        return {"items": [golden.render(row) for row in rows]}


async def _mine(session: AsyncSession, user: SpUser, incident_id: UUID) -> SpIncident:
    row = await session.scalar(select(SpIncident).where(SpIncident.id == incident_id, SpIncident.user_id == user.id))
    if row is None:
        raise not_found("Không tìm thấy vụ việc này.")
    return row


@router.patch("/incidents/{incident_id}", response_model=IncidentOut)
async def update_incident(incident_id: UUID, body: IncidentPatch, user: CurrentUser) -> dict[str, Any]:
    async with get_sessionmaker().begin() as session:
        incident = await _mine(session, user, incident_id)
        incident.steps = golden.mark_steps(incident.steps, body.steps, deps.now())
        if body.amount_vnd is not None:
            incident.amount_vnd = body.amount_vnd
        if body.status is not None:
            incident.status = body.status
        return golden.render(incident)


@router.post("/incidents/{incident_id}/report", response_model=ReportDraft)
async def draft_report(incident_id: UUID, body: ReportDraftIn, user: CurrentUser) -> dict[str, Any]:
    async with get_sessionmaker()() as session:
        incident = await _mine(session, user, incident_id)
    block = "rules_only" if not body.ai else await user_ai_block(user)
    text, reason = await golden.draft_report(incident, body.story, ai_block=block)
    async with get_sessionmaker().begin() as session:
        (await _mine(session, user, incident_id)).report_masked = text[:8000]
    return {"text": text, "ai": {"used": reason is None, "reason": reason}, "note": golden.REPORT_NOTE}
