"""Hợp đồng `/v2` (spec 060 mục 6). Trường lạ bị bỏ qua, không báo lỗi: bản web mới hơn máy chủ vẫn chạy được."""

from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from hoicon.safepause.engine import Category, Level

H1 = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]
Last3 = Annotated[str, StringConstraints(pattern=r"^[0-9]{3}$")]
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^@\s]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$"
    ),
]
Password = Annotated[str, StringConstraints(min_length=10, max_length=200)]


def short(limit: int, least: int = 1) -> Any:
    return StringConstraints(strip_whitespace=True, min_length=least, max_length=limit)


# --- Hỏi nhanh ---


class PhoneRef(BaseModel):
    h1: H1
    last3: Last3


class AccountRef(PhoneRef):
    bank: Annotated[str, StringConstraints(max_length=40)] | None = None


class CheckIn(BaseModel):
    """`text` là chữ ĐÃ CHE trên máy; máy chủ vẫn che lại một lần nữa trước khi dùng."""

    kind: Literal["text", "link", "image_text", "qr", "phone", "account"]
    text: Annotated[str, StringConstraints(max_length=4000)] = ""
    links: list[Annotated[str, StringConstraints(max_length=2048)]] = Field(default=[], max_length=10)
    phones: list[PhoneRef] = Field(default=[], max_length=10)
    accounts: list[AccountRef] = Field(default=[], max_length=10)
    channel: Literal["web", "share", "shortcut"] = "web"
    ai: bool = Field(default=True, description="false = “chỉ dùng luật”: không gửi gì cho Claude")


class SignalOut(BaseModel):
    code: str
    text: str
    quote: str | None
    by: Literal["rule", "data", "ai"]


class AdviceOut(BaseModel):
    text: str
    action: Literal["none", "call_official", "ask_circle", "golden_hour", "open_official"]
    href: str | None


class SourceOut(BaseModel):
    name: str
    url: str
    checked_at: str | None


class AiOut(BaseModel):
    used: bool
    reason: (
        Literal[
            "pending",
            "quota",
            "consent",
            "rules_only",
            "not_needed",
            "not_configured",
            "budget",
            "timeout",
            "unavailable",
        ]
        | None
    )


class CheckResult(BaseModel):
    id: UUID | None
    stage: Literal["rules", "final"]
    level: Level
    label: str
    headline: str
    category: Category | None
    signals: list[SignalOut]
    advice: list[AdviceOut]
    sources: list[SourceOut]
    ai: AiOut
    disclaimer: str


class CheckItem(CheckResult):
    """Một lượt đã lưu: thêm chữ đã che và giờ kiểm."""

    kind: str
    excerpt: str | None
    feedback_correct: bool | None
    created_at: datetime


class CheckList(BaseModel):
    items: list[CheckItem]
    next_before: datetime | None


class FeedbackIn(BaseModel):
    correct: bool
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None


class Ok(BaseModel):
    ok: Literal[True] = True


# --- Hỏi người thân ---


class AlertIn(BaseModel):
    kind: Literal["check", "pause", "help"]
    check_id: UUID | None = None
    message: Annotated[str, StringConstraints(strip_whitespace=True, max_length=600)] | None = None
    is_drill: bool = Field(default=False, description="true = diễn tập: chỉ có link, không báo vòng tin cậy")
    auto: Literal["risk", "open", "call"] | None = Field(
        default=None,
        description="Máy tự gửi theo mức can thiệp: `risk` cần đồng ý alert_risk, `open` cần alert_open, `call` (app "
        "Android, vừa nghe máy số lạ) cần alert_call. Không dùng khi diễn tập.",
    )


class Delivered(BaseModel):
    push: int


class AlertCreated(BaseModel):
    id: UUID
    share_url: str
    delivered: Delivered
    expires_at: datetime


class ReplyOut(BaseModel):
    id: UUID
    decision: Literal["scam", "call_me", "ok"]
    responder_label: str
    note: str | None
    from_member: bool  # đã đăng nhập và thuộc vòng tin cậy; false = người cầm link công khai
    created_at: datetime


class SharedAlert(BaseModel):
    """Trang `/x/<token>`: đủ để người thân xem giúp, không có email hay id nào."""

    from_name: str
    kind: Literal["check", "pause", "help"]
    summary: str
    level: Level
    label: str
    category: Category | None
    status: Literal["open", "answered", "expired"]
    created_at: datetime
    expires_at: datetime
    replies: list[ReplyOut]
    disclaimer: str
    is_drill: bool


class AlertOut(SharedAlert):
    id: UUID
    check_id: UUID | None
    direction: Literal["sent", "received"]


class AlertList(BaseModel):
    items: list[AlertOut]


class PublicReplyIn(BaseModel):
    """Người cầm link công khai: không có `ok`, vì kẻ gian cũng có thể cầm link."""

    decision: Literal["scam", "call_me"]
    responder_label: Annotated[str, short(40)]
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None


class MemberReplyIn(BaseModel):
    decision: Literal["scam", "call_me", "ok"]
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None = None


# --- Số liệu, gói ---


class PublicStats(BaseModel):
    threat_domains: int
    official_domains: int
    checks: int
    data_updated_at: datetime | None


class PlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Literal["free", "family"]
    name: str
    price_month_vnd: int
    price_year_vnd: int
    ai_checks_per_day: int
    features: list[str]


class PlanList(BaseModel):
    items: list[PlanOut]
    note: str


# --- Tài khoản ---

Name = Annotated[str, short(40)]


class RegisterIn(BaseModel):
    email: Email
    password: Password
    display_name: Name
    accept_terms: Literal[True]
    ai_processing: bool


class LoginIn(BaseModel):
    email: Email
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class PasswordIn(BaseModel):
    current: Annotated[str, StringConstraints(min_length=1, max_length=200)]
    new: Password


class DeleteMeIn(BaseModel):
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class Consents(BaseModel):
    ai_processing: bool
    history: bool
    push: bool
    alert_risk: bool
    alert_open: bool
    alert_call: bool
    listen_calls: bool
    listen_all: bool


class ConsentsPatch(BaseModel):
    ai_processing: bool | None = None
    history: bool | None = None
    push: bool | None = None
    alert_risk: bool | None = None
    alert_open: bool | None = None
    alert_call: bool | None = None
    listen_calls: bool | None = None
    listen_all: bool | None = None


class RecipientOrder(BaseModel):
    model_config = ConfigDict(extra="forbid")
    member_ids: list[UUID] = Field(max_length=3, json_schema_extra={"uniqueItems": True})

    @field_validator("member_ids")
    @classmethod
    def distinct(cls, members: list[UUID]) -> list[UUID]:
        if len(set(members)) != len(members):
            raise ValueError("Mỗi người chỉ được chọn một lần.")
        return members


class Member(BaseModel):
    id: UUID
    display_name: str
    relation: str | None
    can_receive: bool
    priority: int | None = Field(default=None, ge=1, le=3)
    is_phone: bool = False  # máy của người thân ghép bằng mã 6 số (P2-23): chỉ gửi lời báo, không nhận


class Circle(BaseModel):
    id: UUID
    name: str
    members: list[Member]


class Me(BaseModel):
    id: UUID
    email: str
    display_name: str
    role: Literal["user", "admin"]
    plan: Literal["free", "family"]
    large_text: bool
    save_history: bool
    consents: Consents
    circle: Circle | None
    unread_alerts: int


class AppToken(BaseModel):
    """`/v2/auth/app-token`: token phiên cho app điện thoại, gửi lại bằng `Authorization: Bearer` (spec 062)."""

    token: str
    me: Me


class MePatch(BaseModel):
    display_name: Name | None = None
    large_text: bool | None = None
    save_history: bool | None = None
    consents: ConsentsPatch | None = None


# --- Vòng tin cậy, thông báo, khoảng dừng ---


class InviteCreated(BaseModel):
    code: str
    url: str
    expires_at: datetime


class InviteInfo(BaseModel):
    circle_name: str
    owner_name: str


class PhoneCodeIn(BaseModel):
    """`name`: người mời gọi chủ máy là gì ("Mẹ", "Ông ngoại"); hiện trong lời báo gửi về."""

    name: Annotated[str, short(20)]


class PhoneCode(BaseModel):
    code: str
    expires_at: datetime


class AcceptIn(BaseModel):
    relation: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None


class MemberPatch(BaseModel):
    relation: Annotated[str, short(30)] | None = None
    can_receive: bool | None = None


class PushKey(BaseModel):
    key: str


class PushKeys(BaseModel):
    p256dh: Annotated[str, StringConstraints(max_length=128)]
    auth: Annotated[str, StringConstraints(max_length=64)]


class PushIn(BaseModel):
    """Đúng dạng `PushSubscription.toJSON()` của trình duyệt."""

    endpoint: Annotated[str, StringConstraints(max_length=1024)]
    keys: PushKeys
    resync: bool = False  # máy tự khai lại, không phải người dùng vừa bấm Bật


class LogoutIn(BaseModel):
    """`endpoint`: đăng ký thông báo của trình duyệt đang thoát, nếu có."""

    endpoint: Annotated[str, StringConstraints(max_length=1024)] | None = None


class UnsubscribeIn(BaseModel):
    endpoint: Annotated[str, StringConstraints(max_length=1024)]


class Created(BaseModel):
    id: UUID


class PauseIn(BaseModel):
    source: Literal["ios_automation", "manual", "share"]


class PausePatch(BaseModel):
    outcome: Literal["called", "stopped", "continued", "none"]
    answered: dict[Annotated[str, StringConstraints(max_length=40)], bool] = Field(default={}, max_length=10)


# --- Giờ vàng ---


class Bank(BaseModel):
    """`tel`: số bấm gọi được (đã bỏ dấu cách; số mở đầu bằng `*` thì thay bằng số phụ vì iPhone không gọi được)."""

    id: str
    name: str
    short: str
    kind: str
    hotline: str | None
    hotline_alt: str | None
    tel: str | None
    hotline_source_url: str | None
    checked_at: str
    lock_hint: str


class BankDirectory(BaseModel):
    version: str
    banks: list[Bank]
    agencies: list[dict[str, Any]]


Method = Literal["bank_transfer", "card", "ewallet", "cash", "other"]
Amount = Annotated[int, Field(ge=0, le=1_000_000_000_000)]


class IncidentIn(BaseModel):
    happened_at: datetime
    method: Method
    amount_vnd: Amount | None = None
    bank_id: Annotated[str, StringConstraints(max_length=32)] | None = None
    category: Category | None = None


class StepOut(BaseModel):
    code: str
    title: str
    detail: str
    tel: str | None
    done_at: datetime | None


class IncidentOut(BaseModel):
    id: UUID
    happened_at: datetime
    amount_vnd: int | None
    method: Method
    bank: Bank | None
    category: Category | None
    status: Literal["open", "reported", "closed"]
    steps: list[StepOut]
    report: str | None
    created_at: datetime


class IncidentList(BaseModel):
    items: list[IncidentOut]


class IncidentPatch(BaseModel):
    """`steps`: mã bước → đã làm hay chưa."""

    steps: dict[Annotated[str, StringConstraints(max_length=40)], bool] = Field(default={}, max_length=20)
    amount_vnd: Amount | None = None
    status: Literal["open", "reported", "closed"] | None = None


class ReportDraftIn(BaseModel):
    story: Annotated[str, StringConstraints(strip_whitespace=True, max_length=3000)] = ""
    ai: bool = True


class ReportDraft(BaseModel):
    text: str
    ai: AiOut
    note: str


# --- Diễn tập ---


class DrillCard(BaseModel):
    id: str
    title: str
    summary: str
    channel: Literal["call", "chat"]
    category: Category
    max_turns: int


class DrillList(BaseModel):
    items: list[DrillCard]
    notice: str
    is_drill: Literal[True] = True


class DrillStart(BaseModel):
    scenario: Annotated[str, StringConstraints(max_length=48)]


class DrillSay(BaseModel):
    text: Annotated[str, short(500)]
    ai: bool = True


class DrillMessage(BaseModel):
    role: Literal["scammer", "you"]
    text: str
    at: datetime


class DrillPoint(BaseModel):
    text: str
    quote: str


class DrillFeedback(BaseModel):
    """`good`: việc làm đúng; `watch`: chỗ đã mắc bẫy; `flags`: dấu hiệu lừa đảo có trong bài."""

    headline: str
    good: list[DrillPoint]
    watch: list[DrillPoint]
    flags: list[str]
    remember: str


class DrillRunOut(BaseModel):
    id: UUID
    scenario: str
    title: str
    channel: Literal["call", "chat"]
    messages: list[DrillMessage]
    turns_left: int
    can_continue: bool
    ai: AiOut
    score: int | None
    feedback: DrillFeedback | None
    notice: str
    is_drill: Literal[True] = True


# --- Tố giác, đơn, tổ chức ---


class ReportIn(BaseModel):
    kind: Literal["domain", "phone", "account"]
    domain: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2048)] | None = None
    h1: H1 | None = None
    last3: Last3 | None = None
    category: Category | None = None
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None


class OrderIn(BaseModel):
    plan: Literal["family"]
    period: Literal["month", "year"]


class OrderOut(BaseModel):
    """`payment` luôn null: chưa có pháp nhân nên chưa thu tiền."""

    ref: str
    plan: Literal["family"]
    period: Literal["month", "year"]
    price_vnd: int
    status: Literal["reserved", "awaiting_payment", "paid", "cancelled"]
    payment: None = None
    note: str
    created_at: datetime


class LeadIn(BaseModel):
    org: Annotated[str, short(120, 2)]
    contact_name: Annotated[str, short(80, 2)]
    email: Email
    segment: Literal["bank", "insurance", "school", "gov", "company", "other"]
    message: Annotated[str, short(1000)]
    accept: Literal[True]


# --- Quản trị ---


class UserPatch(BaseModel):
    status: Literal["active", "blocked"] | None = None
    plan: Literal["free", "family"] | None = None
    role: Literal["user", "admin"] | None = None


class ReportReview(BaseModel):
    status: Literal["pending", "approved", "rejected"]


class OrderPatch(BaseModel):
    status: Literal["reserved", "awaiting_payment", "paid", "cancelled"]


class LeadPatch(BaseModel):
    status: Literal["new", "contacted", "closed"]
