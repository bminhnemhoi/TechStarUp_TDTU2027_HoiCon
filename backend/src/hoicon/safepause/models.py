"""Bảng của SafePause (spec 060 mục 5, migration 0016–0017). Email tài khoản là dữ liệu cá nhân DUY NHẤT ở dạng rõ;
token, mã mời, mã link, cookie thiết bị chỉ lưu SHA-256; số điện thoại/tài khoản chỉ lưu HMAC + 3 số cuối; chữ chỉ lưu
sau khi che.

Xóa tài khoản = DELETE `sp_users`: mọi bảng con CASCADE. `sp_consents` chỉ ghi thêm (trigger chặn UPDATE/DELETE, trừ khi
dòng cha đã bị xóa). `sp_audit` không có khóa ngoại nên còn lại, chỉ mang id."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    CHAR,
    BigInteger,
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    SmallInteger,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from hoicon.db.base import Base
from hoicon.db.ids import new_id
from hoicon.db.models import Family, PairingCode

LEVELS = "'unknown', 'low', 'medium', 'high', 'critical'"
KINDS = "'text', 'link', 'image_text', 'qr', 'phone', 'account'"


def _hex(column: str) -> str:
    return f"{column} ~ '^[0-9a-f]{{64}}$'"


def _user(*, nullable: bool = False) -> Any:
    return mapped_column(ForeignKey("sp_users.id", ondelete="CASCADE"), nullable=nullable)


class SpBase(Base):
    __abstract__ = True

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=new_id)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class SpUser(SpBase):
    __tablename__ = "sp_users"
    __table_args__ = (
        CheckConstraint("email = lower(email)", name="email_lower"),
        CheckConstraint("role IN ('user', 'admin')", name="role"),
        CheckConstraint("plan IN ('free', 'family')", name="plan"),
        CheckConstraint("status IN ('active', 'blocked', 'deleted')", name="status"),
    )

    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    display_name: Mapped[str] = mapped_column(String(40))
    role: Mapped[str] = mapped_column(String(8), server_default=text("'user'"))
    plan: Mapped[str] = mapped_column(String(8), server_default=text("'free'"))
    status: Mapped[str] = mapped_column(String(8), server_default=text("'active'"))
    large_text: Mapped[bool] = mapped_column(server_default=text("false"))
    save_history: Mapped[bool] = mapped_column(server_default=text("true"))
    # Chỉ có ở tài khoản của một máy ghép bằng mã (P2-23): xóa dữ liệu gia đình `/v1` thì tài khoản này đi theo.
    family_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey(Family.id, ondelete="CASCADE"), index=True)
    last_login_at: Mapped[datetime | None]


# `pairing_codes` thuộc `db.models`, vốn không biết `sp_users`; khai khóa ngoại ở đây để metadata khớp migration 0022.
PairingCode.__table__.append_constraint(
    ForeignKeyConstraint(["invited_by"], [SpUser.id], ondelete="CASCADE", name="fk_pairing_codes_invited_by_sp_users")
)


class SpSession(SpBase):
    __tablename__ = "sp_sessions"
    __table_args__ = (
        CheckConstraint(_hex("token_hash"), name="token_hash_hex"),
        Index("ix_sp_sessions_user", "user_id"),
    )

    user_id: Mapped[uuid.UUID] = _user()
    token_hash: Mapped[str] = mapped_column(CHAR(64), unique=True)
    expires_at: Mapped[datetime]
    user_agent_family: Mapped[str] = mapped_column(String(32))
    revoked_at: Mapped[datetime | None]


class SpConsent(Base):
    """Sổ đồng ý chỉ ghi thêm (trigger `trg_sp_consents_immutable`). Rút = thêm dòng `granted = false`."""

    __tablename__ = "sp_consents"
    __table_args__ = (
        CheckConstraint(
            "purpose IN ('ai_processing', 'history', 'push', 'research', 'alert_risk', 'alert_open', 'alert_call',"
            " 'listen_calls', 'listen_all')",
            name="purpose",
        ),
        Index("ix_sp_consents_user", "user_id", "purpose", "recorded_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=new_id)
    user_id: Mapped[uuid.UUID] = _user()
    purpose: Mapped[str] = mapped_column(String(16))
    granted: Mapped[bool]
    version: Mapped[str] = mapped_column(String(16))
    recorded_at: Mapped[datetime] = mapped_column(server_default=func.now())


class SpCircle(SpBase):
    __tablename__ = "sp_circles"

    owner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sp_users.id", ondelete="CASCADE"), unique=True)
    name: Mapped[str] = mapped_column(String(60))


class SpCircleMember(SpBase):
    __tablename__ = "sp_circle_members"
    __table_args__ = (
        Index(
            "uq_sp_circle_members_active",
            "circle_id",
            "user_id",
            unique=True,
            postgresql_where=text("left_at IS NULL"),
        ),
        Index("ix_sp_circle_members_user", "user_id"),
        CheckConstraint("priority BETWEEN 1 AND 3", name="priority"),
    )

    circle_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sp_circles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID] = _user()
    relation: Mapped[str | None] = mapped_column(String(30))
    can_receive: Mapped[bool] = mapped_column(server_default=text("true"))
    priority: Mapped[int | None] = mapped_column(SmallInteger)
    left_at: Mapped[datetime | None]


class SpInvite(SpBase):
    __tablename__ = "sp_invites"
    __table_args__ = (
        CheckConstraint(_hex("code_hash"), name="code_hash_hex"),
        CheckConstraint("used_count >= 0 AND used_count <= max_uses", name="uses"),
    )

    circle_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sp_circles.id", ondelete="CASCADE"), index=True)
    code_hash: Mapped[str] = mapped_column(CHAR(64), unique=True)
    expires_at: Mapped[datetime]
    max_uses: Mapped[int] = mapped_column(SmallInteger, server_default=text("5"))
    used_count: Mapped[int] = mapped_column(SmallInteger, server_default=text("0"))
    revoked_at: Mapped[datetime | None]


class SpCheck(SpBase):
    """Một lượt kiểm. Khách (`user_id` rỗng): không lưu `excerpt_masked` và không lưu trích đoạn trong `signals`."""

    __tablename__ = "sp_checks"
    __table_args__ = (
        CheckConstraint("channel IN ('web', 'shortcut', 'share')", name="channel"),
        CheckConstraint(f"kind IN ({KINDS})", name="kind"),
        CheckConstraint(f"level IN ({LEVELS})", name="level"),
        CheckConstraint(f"rule_level IN ({LEVELS})", name="rule_level"),
        CheckConstraint(f"ai_level IS NULL OR ai_level IN ({LEVELS})", name="ai_level"),
        CheckConstraint("user_id IS NOT NULL OR excerpt_masked IS NULL", name="guest_has_no_text"),
        CheckConstraint(f"device_hash IS NULL OR {_hex('device_hash')}", name="device_hash_hex"),
        Index("ix_sp_checks_user", "user_id", "created_at"),
        Index("ix_sp_checks_expires", "expires_at"),
        Index("ix_sp_checks_created", "created_at"),
    )

    user_id: Mapped[uuid.UUID | None] = _user(nullable=True)
    device_hash: Mapped[str | None] = mapped_column(CHAR(64))
    channel: Mapped[str] = mapped_column(String(8))
    kind: Mapped[str] = mapped_column(String(12))
    excerpt_masked: Mapped[str | None] = mapped_column(String(400))
    level: Mapped[str] = mapped_column(String(8))
    category: Mapped[str | None] = mapped_column(String(24))
    headline: Mapped[str] = mapped_column(String(120))
    signals: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    advice: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    sources: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    rule_level: Mapped[str] = mapped_column(String(8))
    ai_level: Mapped[str | None] = mapped_column(String(8))
    ai_reason: Mapped[str | None] = mapped_column(String(32))  # vì sao không dùng AI (quota, consent, timeout…)
    model: Mapped[str | None] = mapped_column(String(64))
    latency_ms: Mapped[int]
    cost_usd: Mapped[Decimal] = mapped_column(Numeric(12, 6), server_default=text("0"))
    feedback_correct: Mapped[bool | None]
    expires_at: Mapped[datetime]


class SpAlert(SpBase):
    """Nhờ người thân xem giúp. Người tạo là tài khoản hoặc thiết bị khách (băm cookie `sp_device`)."""

    __tablename__ = "sp_alerts"
    __table_args__ = (
        CheckConstraint("kind IN ('check', 'pause', 'help')", name="kind"),
        CheckConstraint(f"level IN ({LEVELS})", name="level"),
        CheckConstraint("status IN ('open', 'answered', 'expired')", name="status"),
        CheckConstraint("from_user IS NOT NULL OR from_device_hash IS NOT NULL", name="has_sender"),
        CheckConstraint("NOT is_drill OR circle_id IS NULL", name="drill_has_no_circle"),
        CheckConstraint(_hex("share_token_hash"), name="share_token_hash_hex"),
        CheckConstraint(f"from_device_hash IS NULL OR {_hex('from_device_hash')}", name="from_device_hash_hex"),
        Index("ix_sp_alerts_from_user", "from_user", "created_at"),
        Index("ix_sp_alerts_expires", "expires_at"),
        Index("ix_sp_alerts_due", "next_recipient_at", postgresql_where=text("next_recipient_at IS NOT NULL")),
    )

    check_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sp_checks.id", ondelete="SET NULL"))
    circle_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sp_circles.id", ondelete="CASCADE"))
    from_user: Mapped[uuid.UUID | None] = _user(nullable=True)
    from_device_hash: Mapped[str | None] = mapped_column(CHAR(64))
    kind: Mapped[str] = mapped_column(String(8))
    summary_masked: Mapped[str] = mapped_column(String(800))
    level: Mapped[str] = mapped_column(String(8))
    category: Mapped[str | None] = mapped_column(String(24))
    share_token_hash: Mapped[str] = mapped_column(CHAR(64), unique=True)
    status: Mapped[str] = mapped_column(String(8), server_default=text("'open'"))
    is_drill: Mapped[bool] = mapped_column(server_default=text("false"))
    expires_at: Mapped[datetime]
    # NULL preserves visibility of alerts created before sequential delivery.
    notified_members: Mapped[list[uuid.UUID] | None] = mapped_column(ARRAY(UUID))
    pending_members: Mapped[list[uuid.UUID] | None] = mapped_column(ARRAY(UUID))
    next_recipient_at: Mapped[datetime | None]
    auto_mode: Mapped[str | None] = mapped_column(String(8))


class SpAlertReply(SpBase):
    """`ok` chỉ nhận từ thành viên đã đăng nhập: người lạ cầm link công khai không bấm "không sao" được (CHECK)."""

    __tablename__ = "sp_alert_replies"
    __table_args__ = (
        CheckConstraint("decision IN ('scam', 'call_me', 'ok')", name="decision"),
        CheckConstraint("decision <> 'ok' OR responder_user IS NOT NULL", name="ok_needs_member"),
    )

    alert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sp_alerts.id", ondelete="CASCADE"), index=True)
    responder_user: Mapped[uuid.UUID | None] = _user(nullable=True)
    responder_label: Mapped[str] = mapped_column(String(40))
    decision: Mapped[str] = mapped_column(String(8))
    note_masked: Mapped[str | None] = mapped_column(String(300))


class SpPushSub(SpBase):
    __tablename__ = "sp_push_subs"
    __table_args__ = (Index("ix_sp_push_subs_user", "user_id"),)

    user_id: Mapped[uuid.UUID] = _user()
    endpoint: Mapped[str] = mapped_column(String(1024), unique=True)
    p256dh: Mapped[str] = mapped_column(String(128))
    auth: Mapped[str] = mapped_column(String(64))
    platform: Mapped[str] = mapped_column(String(32))
    failed_count: Mapped[int] = mapped_column(SmallInteger, server_default=text("0"))
    disabled_at: Mapped[datetime | None]


class SpPauseEvent(SpBase):
    __tablename__ = "sp_pause_events"
    __table_args__ = (
        CheckConstraint("source IN ('ios_automation', 'manual', 'share')", name="source"),
        CheckConstraint("outcome IN ('called', 'stopped', 'continued', 'none')", name="outcome"),
        Index("ix_sp_pause_events_user", "user_id", "created_at"),
    )

    user_id: Mapped[uuid.UUID] = _user()
    source: Mapped[str] = mapped_column(String(16))
    outcome: Mapped[str] = mapped_column(String(12), server_default=text("'none'"))
    answered: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default=text("'{}'::jsonb"))
    ended_at: Mapped[datetime | None]


class SpIncident(SpBase):
    """Giờ vàng: việc cần làm sau khi lỡ chuyển tiền. `report_masked` là đơn soạn bằng mẫu, đã che."""

    __tablename__ = "sp_incidents"
    __table_args__ = (
        CheckConstraint("method IN ('bank_transfer', 'card', 'ewallet', 'cash', 'other')", name="method"),
        CheckConstraint("status IN ('open', 'reported', 'closed')", name="status"),
        CheckConstraint("amount_vnd IS NULL OR amount_vnd BETWEEN 0 AND 1000000000000", name="amount"),
        Index("ix_sp_incidents_user", "user_id", "created_at"),
    )

    user_id: Mapped[uuid.UUID] = _user()
    happened_at: Mapped[datetime]
    amount_vnd: Mapped[int | None] = mapped_column(BigInteger)
    method: Mapped[str] = mapped_column(String(16))
    bank_id: Mapped[str | None] = mapped_column(String(32))
    category: Mapped[str | None] = mapped_column(String(24))
    steps: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default=text("'{}'::jsonb"))  # mã bước → giờ xong
    report_masked: Mapped[str | None] = mapped_column(String(8000))
    status: Mapped[str] = mapped_column(String(12), server_default=text("'open'"))


class SpDrillRun(SpBase):
    """Luôn là diễn tập (`is_drill` không tắt được): kẻ gian do AI/kịch bản đóng, dữ liệu hư cấu."""

    __tablename__ = "sp_drill_runs"
    __table_args__ = (
        CheckConstraint("is_drill", name="always_drill"),
        CheckConstraint("score IS NULL OR score BETWEEN 0 AND 100", name="score"),
        CheckConstraint(f"device_hash IS NULL OR {_hex('device_hash')}", name="device_hash_hex"),
        Index("ix_sp_drill_runs_user", "user_id", "created_at"),
    )

    user_id: Mapped[uuid.UUID | None] = _user(nullable=True)
    device_hash: Mapped[str | None] = mapped_column(CHAR(64))
    scenario: Mapped[str] = mapped_column(String(48))
    messages: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    score: Mapped[int | None] = mapped_column(SmallInteger)
    feedback: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    is_drill: Mapped[bool] = mapped_column(server_default=text("true"))
    ended_at: Mapped[datetime | None]


class SpReport(SpBase):
    """Báo xấu (tên miền, số, tài khoản) hoặc báo kết luận sai. Số/tài khoản chỉ HMAC + 3 số cuối."""

    __tablename__ = "sp_reports"
    __table_args__ = (
        CheckConstraint("kind IN ('domain', 'phone', 'account', 'wrong_verdict')", name="kind"),
        CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="status"),
        CheckConstraint(f"value_hash IS NULL OR {_hex('value_hash')}", name="value_hash_hex"),
        CheckConstraint("(kind = 'domain') = (domain IS NOT NULL)", name="domain_iff_kind"),
        Index("ix_sp_reports_status", "status", "created_at"),
        Index("ix_sp_reports_value", "kind", "value_hash"),
    )

    user_id: Mapped[uuid.UUID | None] = _user(nullable=True)
    kind: Mapped[str] = mapped_column(String(16))
    value_hash: Mapped[str | None] = mapped_column(CHAR(64))
    value_hint: Mapped[str | None] = mapped_column(String(8))
    domain: Mapped[str | None] = mapped_column(String(253))
    category: Mapped[str | None] = mapped_column(String(24))
    check_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sp_checks.id", ondelete="SET NULL"))
    note_masked: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(12), server_default=text("'pending'"))
    reviewed_by: Mapped[uuid.UUID | None]
    reviewed_at: Mapped[datetime | None]


class ThreatDomain(Base):
    """Tên miền lừa đảo từ nguồn mở (Phishing.Database, Chống Lừa Đảo) và từ cộng đồng đã duyệt (`cong_dong`)."""

    __tablename__ = "threat_domains"
    __table_args__ = (Index("ix_threat_domains_source", "source", "active"),)

    domain: Mapped[str] = mapped_column(String(253), primary_key=True)
    source: Mapped[str] = mapped_column(String(32))
    category: Mapped[str | None] = mapped_column(String(24))
    first_seen: Mapped[datetime] = mapped_column(server_default=func.now())
    last_seen: Mapped[datetime] = mapped_column(server_default=func.now())
    active: Mapped[bool] = mapped_column(server_default=text("true"))


class OfficialDomain(Base):
    """Sổ trang chính thức, kiểm tay từng dòng. Chỉ khớp đúng tên miền hoặc tên miền con."""

    __tablename__ = "official_domains"
    __table_args__ = (CheckConstraint("kind IN ('bank', 'wallet', 'gov', 'shop', 'telecom', 'delivery')", name="kind"),)

    domain: Mapped[str] = mapped_column(String(253), primary_key=True)
    org: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(12))
    source_url: Mapped[str] = mapped_column(String(500))
    checked_at: Mapped[date]


class SpDomainAge(Base):
    """Cache ngày đăng ký tên miền tra qua RDAP (7 ngày). `registered_at` rỗng = nơi đăng ký không công bố."""

    __tablename__ = "sp_domain_ages"

    domain: Mapped[str] = mapped_column(String(253), primary_key=True)
    registered_at: Mapped[datetime | None]
    fetched_at: Mapped[datetime] = mapped_column(server_default=func.now())


class SpLlmSpend(Base):
    """Sổ chi LLM của SafePause theo ngày giờ Việt Nam (nguồn của trần chi tiêu). Tách khỏi `sp_checks` để người dùng
    xóa lịch sử hay xóa tài khoản không làm trần tự nới ra."""

    __tablename__ = "sp_llm_spend"

    day: Mapped[date] = mapped_column(primary_key=True)
    cost_usd: Mapped[Decimal] = mapped_column(Numeric(12, 6), server_default=text("0"))
    calls: Mapped[int] = mapped_column(server_default=text("0"))


class SpOrder(SpBase):
    """Đăng ký giữ chỗ. Chưa có pháp nhân nên chưa thu tiền: `payment` trong API luôn null."""

    __tablename__ = "sp_orders"
    __table_args__ = (
        CheckConstraint("plan IN ('family')", name="plan"),
        CheckConstraint("period IN ('month', 'year')", name="period"),
        CheckConstraint("status IN ('reserved', 'awaiting_payment', 'paid', 'cancelled')", name="status"),
        Index("ix_sp_orders_user", "user_id"),
    )

    user_id: Mapped[uuid.UUID] = _user()
    plan: Mapped[str] = mapped_column(String(8))
    period: Mapped[str] = mapped_column(String(8))
    price_vnd: Mapped[int]
    status: Mapped[str] = mapped_column(String(20), server_default=text("'reserved'"))
    ref_code: Mapped[str] = mapped_column(String(12), unique=True)


class SpLead(SpBase):
    """Tổ chức để lại liên hệ: người liên hệ chủ động gửi email công việc, có ô đồng ý."""

    __tablename__ = "sp_leads"
    __table_args__ = (
        CheckConstraint("status IN ('new', 'contacted', 'closed')", name="status"),
        CheckConstraint("segment IN ('bank', 'insurance', 'school', 'gov', 'company', 'other')", name="segment"),
    )

    org: Mapped[str] = mapped_column(String(120))
    contact_name: Mapped[str] = mapped_column(String(80))
    email: Mapped[str] = mapped_column(String(254))
    segment: Mapped[str] = mapped_column(String(16))
    message_masked: Mapped[str] = mapped_column(String(1000))
    status: Mapped[str] = mapped_column(String(12), server_default=text("'new'"))


class SpAudit(SpBase):
    """Mọi hành động quản trị. Không khóa ngoại: còn lại sau khi tài khoản bị xóa, chỉ mang id."""

    __tablename__ = "sp_audit"
    __table_args__ = (Index("ix_sp_audit_created", "created_at"),)

    actor_id: Mapped[uuid.UUID | None]
    action: Mapped[str] = mapped_column(String(48))
    target: Mapped[str] = mapped_column(String(80))
    detail: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default=text("'{}'::jsonb"))
