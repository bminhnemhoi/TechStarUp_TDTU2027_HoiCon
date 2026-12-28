"""SafePause (spec 060): tài khoản web, lượt kiểm, vòng tin cậy, cảnh báo, Giờ vàng, dữ liệu tên miền, quản trị

Revision ID: 0016
Revises: 0015
Create Date: 2026-12-21

Không bảng nào chứa số điện thoại, số tài khoản hay token thô. `sp_consents` chỉ ghi thêm: trigger chặn UPDATE, và chặn
DELETE trừ khi tài khoản cha đã bị xóa (xóa tài khoản phải xóa được mọi dòng của người dùng). `sp_alert_replies`: `ok`
bắt buộc có `responder_user`, nên người cầm link công khai không bao giờ bấm "không sao" được.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0016"
down_revision: str | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "official_domains",
        sa.Column("domain", sa.String(length=253), nullable=False),
        sa.Column("org", sa.String(length=160), nullable=False),
        sa.Column("kind", sa.String(length=12), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=False),
        sa.Column("checked_at", sa.Date(), nullable=False),
        sa.CheckConstraint(
            "kind IN ('bank', 'wallet', 'gov', 'shop', 'telecom', 'delivery')", name=op.f("ck_official_domains_kind")
        ),
        sa.PrimaryKeyConstraint("domain", name=op.f("pk_official_domains")),
    )
    op.create_table(
        "sp_audit",
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("action", sa.String(length=48), nullable=False),
        sa.Column("target", sa.String(length=80), nullable=False),
        sa.Column(
            "detail", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_audit")),
    )
    op.create_index("ix_sp_audit_created", "sp_audit", ["created_at"], unique=False)
    op.create_table(
        "sp_domain_ages",
        sa.Column("domain", sa.String(length=253), nullable=False),
        sa.Column("registered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("fetched_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("domain", name=op.f("pk_sp_domain_ages")),
    )
    op.create_table(
        "sp_leads",
        sa.Column("org", sa.String(length=120), nullable=False),
        sa.Column("contact_name", sa.String(length=80), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("segment", sa.String(length=16), nullable=False),
        sa.Column("message_masked", sa.String(length=1000), nullable=False),
        sa.Column("status", sa.String(length=12), server_default=sa.text("'new'"), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "segment IN ('bank', 'insurance', 'school', 'gov', 'company', 'other')", name=op.f("ck_sp_leads_segment")
        ),
        sa.CheckConstraint("status IN ('new', 'contacted', 'closed')", name=op.f("ck_sp_leads_status")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_leads")),
    )
    op.create_table(
        "sp_llm_spend",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("cost_usd", sa.Numeric(precision=12, scale=6), server_default=sa.text("0"), nullable=False),
        sa.Column("calls", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.PrimaryKeyConstraint("day", name=op.f("pk_sp_llm_spend")),
    )
    op.create_table(
        "sp_users",
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("password_hash", sa.String(length=200), nullable=False),
        sa.Column("display_name", sa.String(length=40), nullable=False),
        sa.Column("role", sa.String(length=8), server_default=sa.text("'user'"), nullable=False),
        sa.Column("plan", sa.String(length=8), server_default=sa.text("'free'"), nullable=False),
        sa.Column("status", sa.String(length=8), server_default=sa.text("'active'"), nullable=False),
        sa.Column("large_text", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("save_history", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("plan IN ('free', 'family')", name=op.f("ck_sp_users_plan")),
        sa.CheckConstraint("role IN ('user', 'admin')", name=op.f("ck_sp_users_role")),
        sa.CheckConstraint("status IN ('active', 'blocked', 'deleted')", name=op.f("ck_sp_users_status")),
        sa.CheckConstraint("email = lower(email)", name=op.f("ck_sp_users_email_lower")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_users")),
        sa.UniqueConstraint("email", name=op.f("uq_sp_users_email")),
    )
    op.create_table(
        "threat_domains",
        sa.Column("domain", sa.String(length=253), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column("category", sa.String(length=24), nullable=True),
        sa.Column("first_seen", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("last_seen", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.PrimaryKeyConstraint("domain", name=op.f("pk_threat_domains")),
    )
    op.create_index("ix_threat_domains_source", "threat_domains", ["source", "active"], unique=False)
    op.create_table(
        "sp_checks",
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("device_hash", sa.CHAR(length=64), nullable=True),
        sa.Column("channel", sa.String(length=8), nullable=False),
        sa.Column("kind", sa.String(length=12), nullable=False),
        sa.Column("excerpt_masked", sa.String(length=400), nullable=True),
        sa.Column("level", sa.String(length=8), nullable=False),
        sa.Column("category", sa.String(length=24), nullable=True),
        sa.Column("headline", sa.String(length=120), nullable=False),
        sa.Column("signals", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("advice", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("sources", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("rule_level", sa.String(length=8), nullable=False),
        sa.Column("ai_level", sa.String(length=8), nullable=True),
        sa.Column("ai_reason", sa.String(length=32), nullable=True),
        sa.Column("model", sa.String(length=64), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("cost_usd", sa.Numeric(precision=12, scale=6), server_default=sa.text("0"), nullable=False),
        sa.Column("feedback_correct", sa.Boolean(), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "ai_level IS NULL OR ai_level IN ('unknown', 'low', 'medium', 'high', 'critical')",
            name=op.f("ck_sp_checks_ai_level"),
        ),
        sa.CheckConstraint("channel IN ('web', 'shortcut', 'share')", name=op.f("ck_sp_checks_channel")),
        sa.CheckConstraint(
            "device_hash IS NULL OR device_hash ~ '^[0-9a-f]{64}$'", name=op.f("ck_sp_checks_device_hash_hex")
        ),
        sa.CheckConstraint(
            "kind IN ('text', 'link', 'image_text', 'qr', 'phone', 'account')", name=op.f("ck_sp_checks_kind")
        ),
        sa.CheckConstraint(
            "level IN ('unknown', 'low', 'medium', 'high', 'critical')", name=op.f("ck_sp_checks_level")
        ),
        sa.CheckConstraint(
            "rule_level IN ('unknown', 'low', 'medium', 'high', 'critical')", name=op.f("ck_sp_checks_rule_level")
        ),
        sa.CheckConstraint(
            "user_id IS NOT NULL OR excerpt_masked IS NULL", name=op.f("ck_sp_checks_guest_has_no_text")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_checks_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_checks")),
    )
    op.create_index("ix_sp_checks_created", "sp_checks", ["created_at"], unique=False)
    op.create_index("ix_sp_checks_expires", "sp_checks", ["expires_at"], unique=False)
    op.create_index("ix_sp_checks_user", "sp_checks", ["user_id", "created_at"], unique=False)
    op.create_table(
        "sp_circles",
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=60), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["owner_id"], ["sp_users.id"], name=op.f("fk_sp_circles_owner_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_circles")),
        sa.UniqueConstraint("owner_id", name=op.f("uq_sp_circles_owner_id")),
    )
    op.create_table(
        "sp_consents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("purpose", sa.String(length=16), nullable=False),
        sa.Column("granted", sa.Boolean(), nullable=False),
        sa.Column("version", sa.String(length=16), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "purpose IN ('ai_processing', 'history', 'push', 'research')", name=op.f("ck_sp_consents_purpose")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_consents_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_consents")),
    )
    op.create_index("ix_sp_consents_user", "sp_consents", ["user_id", "purpose", "recorded_at"], unique=False)
    op.create_table(
        "sp_drill_runs",
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("device_hash", sa.CHAR(length=64), nullable=True),
        sa.Column("scenario", sa.String(length=48), nullable=False),
        sa.Column("messages", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("score", sa.SmallInteger(), nullable=True),
        sa.Column("feedback", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("is_drill", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "device_hash IS NULL OR device_hash ~ '^[0-9a-f]{64}$'", name=op.f("ck_sp_drill_runs_device_hash_hex")
        ),
        sa.CheckConstraint("is_drill", name=op.f("ck_sp_drill_runs_always_drill")),
        sa.CheckConstraint("score IS NULL OR score BETWEEN 0 AND 100", name=op.f("ck_sp_drill_runs_score")),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_drill_runs_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_drill_runs")),
    )
    op.create_index("ix_sp_drill_runs_user", "sp_drill_runs", ["user_id", "created_at"], unique=False)
    op.create_table(
        "sp_incidents",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("happened_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("amount_vnd", sa.BigInteger(), nullable=True),
        sa.Column("method", sa.String(length=16), nullable=False),
        sa.Column("bank_id", sa.String(length=32), nullable=True),
        sa.Column("category", sa.String(length=24), nullable=True),
        sa.Column(
            "steps", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column("report_masked", sa.String(length=8000), nullable=True),
        sa.Column("status", sa.String(length=12), server_default=sa.text("'open'"), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "method IN ('bank_transfer', 'card', 'ewallet', 'cash', 'other')", name=op.f("ck_sp_incidents_method")
        ),
        sa.CheckConstraint("status IN ('open', 'reported', 'closed')", name=op.f("ck_sp_incidents_status")),
        sa.CheckConstraint(
            "amount_vnd IS NULL OR amount_vnd BETWEEN 0 AND 1000000000000", name=op.f("ck_sp_incidents_amount")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_incidents_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_incidents")),
    )
    op.create_index("ix_sp_incidents_user", "sp_incidents", ["user_id", "created_at"], unique=False)
    op.create_table(
        "sp_orders",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("plan", sa.String(length=8), nullable=False),
        sa.Column("period", sa.String(length=8), nullable=False),
        sa.Column("price_vnd", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default=sa.text("'reserved'"), nullable=False),
        sa.Column("ref_code", sa.String(length=12), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("period IN ('month', 'year')", name=op.f("ck_sp_orders_period")),
        sa.CheckConstraint("plan IN ('family')", name=op.f("ck_sp_orders_plan")),
        sa.CheckConstraint(
            "status IN ('reserved', 'awaiting_payment', 'paid', 'cancelled')", name=op.f("ck_sp_orders_status")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_orders_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_orders")),
        sa.UniqueConstraint("ref_code", name=op.f("uq_sp_orders_ref_code")),
    )
    op.create_index("ix_sp_orders_user", "sp_orders", ["user_id"], unique=False)
    op.create_table(
        "sp_pause_events",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("source", sa.String(length=16), nullable=False),
        sa.Column("outcome", sa.String(length=12), server_default=sa.text("'none'"), nullable=False),
        sa.Column(
            "answered", postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "outcome IN ('called', 'stopped', 'continued', 'none')", name=op.f("ck_sp_pause_events_outcome")
        ),
        sa.CheckConstraint("source IN ('ios_automation', 'manual', 'share')", name=op.f("ck_sp_pause_events_source")),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_pause_events_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_pause_events")),
    )
    op.create_index("ix_sp_pause_events_user", "sp_pause_events", ["user_id", "created_at"], unique=False)
    op.create_table(
        "sp_push_subs",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("endpoint", sa.String(length=1024), nullable=False),
        sa.Column("p256dh", sa.String(length=128), nullable=False),
        sa.Column("auth", sa.String(length=64), nullable=False),
        sa.Column("platform", sa.String(length=32), nullable=False),
        sa.Column("failed_count", sa.SmallInteger(), server_default=sa.text("0"), nullable=False),
        sa.Column("disabled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_push_subs_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_push_subs")),
        sa.UniqueConstraint("endpoint", name=op.f("uq_sp_push_subs_endpoint")),
    )
    op.create_index("ix_sp_push_subs_user", "sp_push_subs", ["user_id"], unique=False)
    op.create_table(
        "sp_sessions",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("user_agent_family", sa.String(length=32), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("token_hash ~ '^[0-9a-f]{64}$'", name=op.f("ck_sp_sessions_token_hash_hex")),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_sessions_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_sessions")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_sp_sessions_token_hash")),
    )
    op.create_index("ix_sp_sessions_user", "sp_sessions", ["user_id"], unique=False)
    op.create_table(
        "sp_alerts",
        sa.Column("check_id", sa.Uuid(), nullable=True),
        sa.Column("circle_id", sa.Uuid(), nullable=True),
        sa.Column("from_user", sa.Uuid(), nullable=True),
        sa.Column("from_device_hash", sa.CHAR(length=64), nullable=True),
        sa.Column("kind", sa.String(length=8), nullable=False),
        sa.Column("summary_masked", sa.String(length=800), nullable=False),
        sa.Column("level", sa.String(length=8), nullable=False),
        sa.Column("category", sa.String(length=24), nullable=True),
        sa.Column("share_token_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("status", sa.String(length=8), server_default=sa.text("'open'"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "from_device_hash IS NULL OR from_device_hash ~ '^[0-9a-f]{64}$'",
            name=op.f("ck_sp_alerts_from_device_hash_hex"),
        ),
        sa.CheckConstraint("kind IN ('check', 'pause', 'help')", name=op.f("ck_sp_alerts_kind")),
        sa.CheckConstraint(
            "level IN ('unknown', 'low', 'medium', 'high', 'critical')", name=op.f("ck_sp_alerts_level")
        ),
        sa.CheckConstraint("share_token_hash ~ '^[0-9a-f]{64}$'", name=op.f("ck_sp_alerts_share_token_hash_hex")),
        sa.CheckConstraint("status IN ('open', 'answered', 'expired')", name=op.f("ck_sp_alerts_status")),
        sa.CheckConstraint(
            "from_user IS NOT NULL OR from_device_hash IS NOT NULL", name=op.f("ck_sp_alerts_has_sender")
        ),
        sa.ForeignKeyConstraint(
            ["check_id"], ["sp_checks.id"], name=op.f("fk_sp_alerts_check_id_sp_checks"), ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["circle_id"], ["sp_circles.id"], name=op.f("fk_sp_alerts_circle_id_sp_circles"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["from_user"], ["sp_users.id"], name=op.f("fk_sp_alerts_from_user_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_alerts")),
        sa.UniqueConstraint("share_token_hash", name=op.f("uq_sp_alerts_share_token_hash")),
    )
    op.create_index("ix_sp_alerts_expires", "sp_alerts", ["expires_at"], unique=False)
    op.create_index("ix_sp_alerts_from_user", "sp_alerts", ["from_user", "created_at"], unique=False)
    op.create_table(
        "sp_circle_members",
        sa.Column("circle_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("relation", sa.String(length=30), nullable=True),
        sa.Column("can_receive", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("left_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["circle_id"], ["sp_circles.id"], name=op.f("fk_sp_circle_members_circle_id_sp_circles"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_circle_members_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_circle_members")),
    )
    op.create_index("ix_sp_circle_members_user", "sp_circle_members", ["user_id"], unique=False)
    op.create_index(
        "uq_sp_circle_members_active",
        "sp_circle_members",
        ["circle_id", "user_id"],
        unique=True,
        postgresql_where=sa.text("left_at IS NULL"),
    )
    op.create_table(
        "sp_invites",
        sa.Column("circle_id", sa.Uuid(), nullable=False),
        sa.Column("code_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("max_uses", sa.SmallInteger(), server_default=sa.text("5"), nullable=False),
        sa.Column("used_count", sa.SmallInteger(), server_default=sa.text("0"), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("code_hash ~ '^[0-9a-f]{64}$'", name=op.f("ck_sp_invites_code_hash_hex")),
        sa.CheckConstraint("used_count >= 0 AND used_count <= max_uses", name=op.f("ck_sp_invites_uses")),
        sa.ForeignKeyConstraint(
            ["circle_id"], ["sp_circles.id"], name=op.f("fk_sp_invites_circle_id_sp_circles"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_invites")),
        sa.UniqueConstraint("code_hash", name=op.f("uq_sp_invites_code_hash")),
    )
    op.create_index(op.f("ix_sp_invites_circle_id"), "sp_invites", ["circle_id"], unique=False)
    op.create_table(
        "sp_reports",
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("value_hash", sa.CHAR(length=64), nullable=True),
        sa.Column("value_hint", sa.String(length=8), nullable=True),
        sa.Column("domain", sa.String(length=253), nullable=True),
        sa.Column("category", sa.String(length=24), nullable=True),
        sa.Column("check_id", sa.Uuid(), nullable=True),
        sa.Column("note_masked", sa.String(length=500), nullable=True),
        sa.Column("status", sa.String(length=12), server_default=sa.text("'pending'"), nullable=False),
        sa.Column("reviewed_by", sa.Uuid(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("(kind = 'domain') = (domain IS NOT NULL)", name=op.f("ck_sp_reports_domain_iff_kind")),
        sa.CheckConstraint("kind IN ('domain', 'phone', 'account', 'wrong_verdict')", name=op.f("ck_sp_reports_kind")),
        sa.CheckConstraint("status IN ('pending', 'approved', 'rejected')", name=op.f("ck_sp_reports_status")),
        sa.CheckConstraint(
            "value_hash IS NULL OR value_hash ~ '^[0-9a-f]{64}$'", name=op.f("ck_sp_reports_value_hash_hex")
        ),
        sa.ForeignKeyConstraint(
            ["check_id"], ["sp_checks.id"], name=op.f("fk_sp_reports_check_id_sp_checks"), ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["sp_users.id"], name=op.f("fk_sp_reports_user_id_sp_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_reports")),
    )
    op.create_index("ix_sp_reports_status", "sp_reports", ["status", "created_at"], unique=False)
    op.create_index("ix_sp_reports_value", "sp_reports", ["kind", "value_hash"], unique=False)
    op.create_table(
        "sp_alert_replies",
        sa.Column("alert_id", sa.Uuid(), nullable=False),
        sa.Column("responder_user", sa.Uuid(), nullable=True),
        sa.Column("responder_label", sa.String(length=40), nullable=False),
        sa.Column("decision", sa.String(length=8), nullable=False),
        sa.Column("note_masked", sa.String(length=300), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "decision <> 'ok' OR responder_user IS NOT NULL", name=op.f("ck_sp_alert_replies_ok_needs_member")
        ),
        sa.CheckConstraint("decision IN ('scam', 'call_me', 'ok')", name=op.f("ck_sp_alert_replies_decision")),
        sa.ForeignKeyConstraint(
            ["alert_id"], ["sp_alerts.id"], name=op.f("fk_sp_alert_replies_alert_id_sp_alerts"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["responder_user"],
            ["sp_users.id"],
            name=op.f("fk_sp_alert_replies_responder_user_sp_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sp_alert_replies")),
    )
    op.create_index(op.f("ix_sp_alert_replies_alert_id"), "sp_alert_replies", ["alert_id"], unique=False)

    op.execute(
        """
        CREATE FUNCTION prevent_sp_consent_tamper() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM sp_users WHERE id = OLD.user_id) THEN
                RETURN OLD;
            END IF;
            RAISE EXCEPTION 'sp_consents is append-only: % is not allowed (rút đồng ý = ghi thêm dòng granted=false)',
                TG_OP USING ERRCODE = 'restrict_violation';
        END;
        $$
        """
    )
    op.execute(
        "CREATE TRIGGER trg_sp_consents_immutable BEFORE UPDATE OR DELETE ON sp_consents "
        "FOR EACH ROW EXECUTE FUNCTION prevent_sp_consent_tamper()"
    )
    op.execute("ALTER TABLE sp_consents ENABLE ALWAYS TRIGGER trg_sp_consents_immutable")


def downgrade() -> None:
    op.execute("DROP TRIGGER trg_sp_consents_immutable ON sp_consents")
    op.execute("DROP FUNCTION prevent_sp_consent_tamper()")
    """Downgrade schema."""
    op.drop_index(op.f("ix_sp_alert_replies_alert_id"), table_name="sp_alert_replies")
    op.drop_table("sp_alert_replies")
    op.drop_index("ix_sp_reports_value", table_name="sp_reports")
    op.drop_index("ix_sp_reports_status", table_name="sp_reports")
    op.drop_table("sp_reports")
    op.drop_index(op.f("ix_sp_invites_circle_id"), table_name="sp_invites")
    op.drop_table("sp_invites")
    op.drop_index(
        "uq_sp_circle_members_active", table_name="sp_circle_members", postgresql_where=sa.text("left_at IS NULL")
    )
    op.drop_index("ix_sp_circle_members_user", table_name="sp_circle_members")
    op.drop_table("sp_circle_members")
    op.drop_index("ix_sp_alerts_from_user", table_name="sp_alerts")
    op.drop_index("ix_sp_alerts_expires", table_name="sp_alerts")
    op.drop_table("sp_alerts")
    op.drop_index("ix_sp_sessions_user", table_name="sp_sessions")
    op.drop_table("sp_sessions")
    op.drop_index("ix_sp_push_subs_user", table_name="sp_push_subs")
    op.drop_table("sp_push_subs")
    op.drop_index("ix_sp_pause_events_user", table_name="sp_pause_events")
    op.drop_table("sp_pause_events")
    op.drop_index("ix_sp_orders_user", table_name="sp_orders")
    op.drop_table("sp_orders")
    op.drop_index("ix_sp_incidents_user", table_name="sp_incidents")
    op.drop_table("sp_incidents")
    op.drop_index("ix_sp_drill_runs_user", table_name="sp_drill_runs")
    op.drop_table("sp_drill_runs")
    op.drop_index("ix_sp_consents_user", table_name="sp_consents")
    op.drop_table("sp_consents")
    op.drop_table("sp_circles")
    op.drop_index("ix_sp_checks_user", table_name="sp_checks")
    op.drop_index("ix_sp_checks_expires", table_name="sp_checks")
    op.drop_index("ix_sp_checks_created", table_name="sp_checks")
    op.drop_table("sp_checks")
    op.drop_index("ix_threat_domains_source", table_name="threat_domains")
    op.drop_table("threat_domains")
    op.drop_table("sp_users")
    op.drop_table("sp_llm_spend")
    op.drop_table("sp_leads")
    op.drop_table("sp_domain_ages")
    op.drop_index("ix_sp_audit_created", table_name="sp_audit")
    op.drop_table("sp_audit")
    op.drop_table("official_domains")
