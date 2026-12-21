"""Claude đọc tin: chỉ được NÂNG mức (luật 5). Đầu vào là chữ đã che; đầu ra có cấu trúc, bị lọc lại trước khi hiện."""

import re
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel

from hoicon.agents.llm_router import load_prompt
from hoicon.domain.pii import mask_text
from hoicon.safepause import llm
from hoicon.safepause.engine import Category, Signal
from hoicon.safepause.engine.signals import Scan
from hoicon.safepause.engine.urls import LinkReport

PROMPT = load_prompt("safepause_check")
MAX_TOKENS = 450
MAX_SIGNALS = 3
HEADLINE_MAX = 90
# Lời trấn an không bao giờ được hiện: AI có thể sai, và người đọc có thể chuyển tiền vì một câu này. Danh sách đen thì
# luôn hẹp ⇒ thà bỏ nhầm một câu dấu hiệu (luật vẫn còn) còn hơn để lọt "tin thật, cứ làm theo". "thật" chỉ chặn ở
# dạng hẹp: "thật sự đáng ngờ" là câu dấu hiệu hợp lệ.
_REASSURING = re.compile(
    r"an toàn|yên tâm|đáng tin|uy tín|tin cậy được|hợp lệ|an toan|chính chủ|bình thường|làm theo"
    r"|(?:không|chẳng|chưa) (?:phải|có dấu hiệu|thấy dấu hiệu)"
    r"|(?:không|chẳng) (?:hề |có )?(?:lừa|sao|vấn đề|đáng lo)"
    r"|(?:tin|là) thật\b(?! sự)|đúng là của|cứ (?:làm|chuyển|bấm)",
    re.IGNORECASE,
)
# Chỉ chặn ở tiêu đề (câu to nhất, được đọc to): mô tả dấu hiệu thật hay có các chữ này ("dụ kết bạn Zalo").
_HEADLINE_ONLY = re.compile(r"liên hệ|zalo|kết bạn", re.IGNORECASE)
LINKISH = re.compile(r"https?://|www\.|\b[\w-]+\.(?:com|vn|net|org|top|xyz|info)\b", re.IGNORECASE)
# Lỗi của router → lý do ngắn trong hợp đồng `ai.reason`.
REASONS = {
    "consent": "consent",
    "no_api_key": "not_configured",
    "budget_exhausted": "budget",
    "budget_unknown": "unavailable",
    "TimeoutError": "timeout",
    "APITimeoutError": "timeout",
}


class JudgeSignal(BaseModel):
    text: str
    quote: str | None


class Judgement(BaseModel):
    # Không đặt ràng buộc độ dài ở đây: dài quá thì cắt, không vứt cả kết quả của một lượt đã trả tiền.
    # Thứ tự trường có chủ ý: chép việc tin bắt làm, rồi chốt mức và loại, giải thích sau cùng
    # (R7: đòi giải thích trước làm đổi nhãn).
    ask: Literal[
        "none", "send_money", "give_code", "open_link", "install_app", "move_channel", "share_screen", "keep_secret"
    ]
    ask_quote: str | None
    level: Literal["unknown", "medium", "high", "critical"]
    category: Category | None
    signals: list[JudgeSignal]
    headline: str


@dataclass(frozen=True)
class Opinion:
    used: bool = False
    reason: str | None = None
    level: str | None = None
    ask: str | None = None  # việc tin bắt làm, theo AI
    grounded: bool = False  # AI chỉ ra được, bằng lời có thật trong tin, việc gây hại mà tin bắt làm
    category: str | None = None
    headline: str | None = None
    signals: tuple[Signal, ...] = field(default=())
    model: str | None = None
    cost_usd: Decimal = Decimal(0)


def _clean(text: str, limit: int, *, headline: bool = False) -> str | None:
    """Câu của AI chỉ được hiện khi không trấn an, không kèm link, không kèm dãy số."""
    text = " ".join(mask_text(text).split())
    if len(text) < 8 or _REASSURING.search(text) or LINKISH.search(text):
        return None
    if headline and _HEADLINE_ONLY.search(text):
        return None
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _quote(quote: str | None, text: str) -> str | None:
    """Trích đoạn phải có thật trong tin, không thì bỏ (AI hay viết lại cho gọn)."""
    quote = " ".join((quote or "").split()).strip("\"'“”")
    return quote[:90] if quote and quote.lower() in " ".join(text.split()).lower() else None


def _grounded(answer: Judgement, text: str, links: LinkReport) -> bool:
    """AI không có luật hay dữ liệu nào đỡ thì phải có bằng chứng kiểm được, không thì tin thật bị báo nhầm."""
    if answer.ask == "none" or len(_quote(answer.ask_quote, text) or "") < 6:
        return False
    return answer.ask != "open_link" or not links.trusted


async def judge(*, kind: str, text: str, scan: Scan, links: LinkReport, consented: bool) -> Opinion:
    subject = text.strip() or "\n".join(links.hosts)
    if not subject:
        return Opinion(reason="not_needed")
    official = {row.domain for row in links.official}
    context = {
        "kind": kind,
        "rule_level": scan.level,
        "signals_found": [signal.text for signal in (*scan.signals, *links.signals)],
        "domains": [
            {"domain": host, "official": any(host == d or host.endswith(f".{d}") for d in official)}
            for host in links.hosts
        ],
    }
    result = await llm.ask(
        prompt=PROMPT,
        context=context,
        output=Judgement,
        fallback=Judgement(ask="none", ask_quote=None, level="unknown", category=None, headline="", signals=[]),
        consented=consented,
        untrusted=subject,
        max_tokens=MAX_TOKENS,
    )
    if result.fallback_used:
        return Opinion(reason=REASONS.get(result.error or "", "unavailable"), cost_usd=result.cost_usd)
    answer = result.output
    signals = []
    for item in answer.signals[:MAX_SIGNALS] if answer.level != "unknown" else ():
        reason = _clean(item.text, HEADLINE_MAX)
        if reason is not None:
            signals.append(Signal("ai_note", reason, "ai", _quote(item.quote, text), category=answer.category))
    return Opinion(
        used=True,
        level=answer.level,
        ask=answer.ask,
        grounded=_grounded(answer, text, links),
        category=answer.category if answer.level != "unknown" else None,
        headline=_clean(answer.headline, HEADLINE_MAX, headline=True) if answer.level != "unknown" else None,
        signals=tuple(signals),
        model=result.model,
        cost_usd=result.cost_usd,
    )
