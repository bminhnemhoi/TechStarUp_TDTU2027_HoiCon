"""Giờ vàng: danh bạ ngân hàng có nguồn, các việc cần làm, và đơn trình báo soạn bằng mẫu. AI chỉ sắp lại câu chữ của
lời kể, không thêm được con số nào; không có AI thì đơn vẫn đủ."""

import json
import re
from datetime import datetime
from functools import lru_cache
from typing import Any

from pydantic import BaseModel

from hoicon.agents.llm_router import VN, load_prompt
from hoicon.domain.pii import mask_text
from hoicon.safepause import DATA_DIR, llm
from hoicon.safepause.engine.judge import REASONS
from hoicon.safepause.models import SpIncident

PROMPT = load_prompt("safepause_report")
STORY_MIN = 40  # kể một câu ngắn thì không có gì để sắp lại
REPORT_NOTE = (
    "Đây là bản nháp do trợ lý AI SafePause soạn. Bạn đọc lại, sửa cho đúng và tự điền các chỗ trống. "
    "SafePause không lưu họ tên, số căn cước hay số tài khoản đầy đủ."
)
METHODS = {
    "bank_transfer": "chuyển khoản ngân hàng",
    "card": "thẻ ngân hàng",
    "ewallet": "ví điện tử",
    "cash": "tiền mặt",
    "other": "hình thức khác",
}
# (mã, việc cần làm, cách làm). Thứ tự là thứ tự nên làm.
STEPS: tuple[tuple[str, str, str], ...] = (
    (
        "call_bank",
        "Gọi ngân hàng ngay, xin khóa khẩn cấp",
        "Nói: “Tôi nghi bị lừa, xin khóa tài khoản và giữ lại giao dịch vừa rồi.” Ghi lại giờ gọi và mã yêu cầu.",
    ),
    (
        "stop_contact",
        "Cúp máy, ngừng trả lời kẻ gian",
        "Đừng chuyển thêm đồng nào, kể cả khi họ nói chuyển thêm mới lấy lại được.",
    ),
    (
        "secure_device",
        "Gỡ ứng dụng lạ và đổi mật khẩu",
        "Nếu đã cài ứng dụng theo lời họ: tắt mạng, gỡ ứng dụng đó, rồi đổi mật khẩu ngân hàng bằng một máy khác.",
    ),
    (
        "keep_evidence",
        "Giữ lại bằng chứng",
        "Chụp màn hình tin nhắn, biên lai, số tài khoản nhận và số điện thoại của họ. Đừng xóa cuộc trò chuyện.",
    ),
    (
        "report_police",
        "Trình báo công an nơi gần nhất",
        "Mang theo bằng chứng và đơn trình báo. Có thể gửi qua VNeID, mục kiến nghị, phản ánh về an ninh trật tự.",
    ),
    ("tell_family", "Kể cho một người thân", "Người thân giúp gọi điện, đi cùng và canh chừng các cuộc gọi tiếp theo."),
    (
        "beware_second",
        "Cảnh giác người hứa lấy lại tiền",
        "Sau vài ngày có thể có “luật sư”, “an ninh mạng” tự liên hệ đòi phí. Đó là lừa lần hai.",
    ),
)
STEP_CODES = frozenset(code for code, _, _ in STEPS)


@lru_cache
def directory() -> dict[str, Any]:
    data = json.loads((DATA_DIR / "banks.vn.json").read_text(encoding="utf-8"))
    for bank in data["banks"]:
        bank["tel"] = _dialable(bank["hotline"]) or _dialable(bank["hotline_alt"])
    return data


def _dialable(number: str | None) -> str | None:
    if not number or number.startswith("*"):
        return None
    return "".join(ch for ch in number if ch.isdigit() or ch == "+")


def bank_by_id(bank_id: str | None) -> dict[str, Any] | None:
    return next((bank for bank in directory()["banks"] if bank["id"] == bank_id), None)


def render(incident: SpIncident) -> dict[str, Any]:
    bank = bank_by_id(incident.bank_id)
    steps = []
    for code, title, detail in STEPS:
        tel = None
        if code == "call_bank":
            if incident.method == "cash":
                continue
            if bank is not None:
                title, detail, tel = f"Gọi {bank['short']} ngay, xin khóa khẩn cấp", bank["lock_hint"], bank["tel"]
            else:
                detail += " Số tổng đài in ở mặt sau thẻ hoặc trong ứng dụng ngân hàng."
        done = incident.steps.get(code)
        steps.append({"code": code, "title": title, "detail": detail, "tel": tel, "done_at": done})
    return {
        "id": incident.id,
        "happened_at": incident.happened_at,
        "amount_vnd": incident.amount_vnd,
        "method": incident.method,
        "bank": bank,
        "category": incident.category,
        "status": incident.status,
        "steps": steps,
        "report": incident.report_masked,
        "created_at": incident.created_at,
    }


def mark_steps(current: dict[str, Any], changes: dict[str, bool], now: datetime) -> dict[str, Any]:
    out = dict(current)
    for code, done in changes.items():
        if code not in STEP_CODES:
            continue
        if not done:
            out.pop(code, None)
        else:
            out.setdefault(code, now.isoformat())
    return out


def _amount(value: int | None) -> str:
    return f"{value:,}".replace(",", ".") + " đồng" if value is not None else "........................ đồng"


class Summary(BaseModel):
    summary: str


def _faithful(summary: str, source: str) -> bool:
    """AI không được thêm con số: mọi dãy số trong bản viết lại phải có sẵn trong lời kể hoặc dữ kiện đã khai."""
    known = set(re.findall(r"\d+", source))
    return 20 <= len(summary) <= 2500 and set(re.findall(r"\d+", summary)) <= known


async def _arrange(incident: SpIncident, story: str, *, ai_block: str | None) -> tuple[str, str | None]:
    """⇒ (lời kể để in vào đơn, lý do không dùng AI hoặc None)."""
    if ai_block is not None or len(story) < STORY_MIN:
        return story, ai_block or "not_needed"
    facts = {
        "happened_at": incident.happened_at.astimezone(VN).strftime("%H:%M ngày %d/%m/%Y"),
        "amount": _amount(incident.amount_vnd) if incident.amount_vnd is not None else None,
        "method": METHODS[incident.method],
    }
    result = await llm.ask(
        prompt=PROMPT,
        context=facts,
        output=Summary,
        fallback=Summary(summary=story),
        consented=True,
        untrusted=story,
        max_tokens=900,
    )
    if result.fallback_used:
        return story, REASONS.get(result.error or "", "unavailable")
    summary = mask_text(result.output.summary.strip())
    if not _faithful(summary, story + json.dumps(facts, ensure_ascii=False)):
        return story, "unavailable"
    return summary, None


async def draft_report(incident: SpIncident, story: str, *, ai_block: str | None) -> tuple[str, str | None]:
    """Đơn trình báo dạng chữ. Ô định danh để trống cho người dùng tự điền trên giấy hoặc trong máy của họ."""
    story, reason = await _arrange(incident, mask_text(story), ai_block=ai_block)
    when = incident.happened_at.astimezone(VN)
    bank = bank_by_id(incident.bank_id)
    blank = "........................................"
    lines = [
        "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM",
        "Độc lập - Tự do - Hạnh phúc",
        "",
        "ĐƠN TRÌNH BÁO",
        "(Về việc bị lừa đảo chiếm đoạt tài sản)",
        "",
        f"Kính gửi: Công an {blank}",
        "",
        f"Họ và tên: {blank}",
        f"Ngày sinh: {blank}",
        f"Số căn cước: {blank}",
        f"Nơi ở hiện nay: {blank}",
        f"Số điện thoại: {blank}",
        "",
        "1. Thông tin sự việc",
        f"- Thời gian: {when:%H:%M} ngày {when:%d/%m/%Y}",
        f"- Số tiền bị chiếm đoạt: {_amount(incident.amount_vnd)}",
        f"- Hình thức: {METHODS[incident.method]}",
    ]
    if incident.method != "cash":
        lines += [
            f"- Ngân hàng hoặc ví của tôi: {bank['name'] if bank is not None else blank}",
            f"- Tài khoản nhận tiền (số, tên, ngân hàng): {blank}",
            f"- Mã giao dịch: {blank}",
        ]
    lines += [
        f"- Số điện thoại hoặc tài khoản mạng của kẻ gian: {blank}",
        "",
        "2. Nội dung sự việc",
        story or f"{blank}\n{blank}\n{blank}",
        "",
        "3. Tài liệu gửi kèm",
        "- Ảnh chụp tin nhắn, cuộc gọi",
        "- Biên lai hoặc sao kê giao dịch",
        "",
        "Tôi cam đoan nội dung trên là đúng sự thật và đề nghị cơ quan công an xem xét, giải quyết.",
        "",
        "........, ngày ..... tháng ..... năm ........",
        "Người trình báo",
        "(Ký, ghi rõ họ tên)",
    ]
    return "\n".join(lines), reason
