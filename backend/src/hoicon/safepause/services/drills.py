"""Diễn tập: AI đóng vai kẻ gian theo kịch bản hư cấu, luật tất định chấm phần đối đáp của người tập.

AI chỉ soạn lời thoại; câu nào có số, link hay tên tổ chức thật thì bỏ, dùng câu soạn sẵn. Không có AI bài tập vẫn chạy
đủ. Chấm điểm không dùng AI để cùng một câu trả lời luôn cho cùng một nhận xét."""

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from typing import Any

from pydantic import BaseModel

from hoicon.agents.llm_router import load_prompt
from hoicon.config import get_settings
from hoicon.domain.pii import mask_text
from hoicon.safepause import DATA_DIR, llm
from hoicon.safepause.engine.judge import LINKISH, REASONS
from hoicon.safepause.engine.signals import normalize
from hoicon.safepause.services.golden import directory

PROMPT = load_prompt("safepause_drill")
MAX_TURNS = 6  # bằng số câu soạn sẵn của mỗi kịch bản
NOTICE = "Đây là trợ lý AI SafePause đang đóng vai kẻ gian để bạn luyện tập. Không có gì là thật."
LINE_MAX = 320


@lru_cache
def scenarios() -> dict[str, dict[str, Any]]:
    """Ngoài dev/test chỉ mở kịch bản đã được duyệt lời thoại (`reviewed`), giống `/demo` bên web."""
    rows = json.loads((DATA_DIR / "drills.vn.json").read_text(encoding="utf-8"))["scenarios"]
    show_all = get_settings().is_dev_env
    return {row["id"]: row for row in rows if show_all or row["reviewed"]}


# --- Lời kẻ gian -----------------------------------------------------------------------------------------------------


class DrillLine(BaseModel):
    line: str


@lru_cache
def _real_names() -> re.Pattern[str]:
    """Tên tổ chức có thật: không được xuất hiện trong lời thoại (luật 8)."""
    names = {name for bank in directory()["banks"] for name in (bank["short"], bank["name"]) if len(name) >= 3}
    names |= {"Bộ Công an", "Viện kiểm sát", "Tổng cục Thuế", "VNeID", "EVN", "Shopee", "Lazada", "Tiki", "Viettel"}
    return re.compile(
        rf"(?<!\w)(?:{'|'.join(map(re.escape, sorted(names, key=len, reverse=True)))})(?!\w)", re.IGNORECASE
    )


def usable(line: str) -> bool:
    return (
        10 <= len(line) <= LINE_MAX
        and mask_text(line) == line  # có số điện thoại, tài khoản hay email thì câu bị đổi
        and not LINKISH.search(line)
        and not _real_names().search(line)
    )


async def next_line(
    scenario: dict[str, Any], messages: list[dict[str, Any]], *, ai_block: str | None
) -> tuple[str, str | None]:
    """⇒ (lượt nói kế tiếp của kẻ gian, lý do không dùng AI hoặc None)."""
    turn = sum(message["role"] == "you" for message in messages)
    scripted = scenario["lines"][min(turn, MAX_TURNS - 1)]
    if ai_block is not None:
        return scripted, ai_block
    speaker = {"scammer": "KẺ GIAN", "you": "NGƯỜI TẬP"}
    result = await llm.ask(
        prompt=PROMPT,
        context={key: scenario[key] for key in ("persona", "goal", "channel", "flags")} | {"suggested_line": scripted},
        output=DrillLine,
        fallback=DrillLine(line=scripted),
        consented=True,
        untrusted="\n".join(f"{speaker[message['role']]}: {message['text']}" for message in messages),
        max_tokens=200,
    )
    if result.fallback_used:
        return scripted, REASONS.get(result.error or "", "unavailable")
    line = " ".join(result.output.line.split())
    return (line, None) if usable(line) else (scripted, "unavailable")


# --- Chấm ------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Habit:
    code: str
    good: bool
    text: str
    pattern: re.Pattern[str]


def _habit(code: str, good: bool, text: str, *patterns: str) -> Habit:
    return Habit(code, good, text, re.compile(rf"(?<!\w)(?:{'|'.join(patterns)})", re.ASCII))


_KIN = "(?:con|chau|vo|chong|me|bo|ba|anh|chi|em|nguoi nha|nguoi than|gia dinh|ca nha)"
_PAY = "(?:chuyen|nop|nap|rut|coc|ung)"
HABITS = (
    _habit(
        "hung_up",
        True,
        "Dừng cuộc nói chuyện, không để họ dẫn dắt",
        r"(?:cup|tat|ngat) (?:may|cuoc)",
        r"chan (?:so|nick|ban)",
        r"block|thoi nhe|khong noi chuyen nua|dung o day",
    ),
    _habit(
        "refused",
        True,
        "Từ chối thẳng, không chuyển tiền, không đưa mã",
        rf"(?:khong|ko|k|chua)(?: \w+){{0,2}} (?:{_PAY}|doc|dua|cung cap|gui|cai|tai|lam theo|tin|dong)\b",
        r"lua (?:dao|toi)",
    ),
    _habit(
        "verified",
        True,
        "Tự kiểm tra lại qua nơi chính thức",
        r"(?:tu|se|de|phai)(?: \w+){0,2} (?:goi lai|kiem tra|hoi lai|xac minh)",
        r"goi (?:lai )?(?:tong dai|ngan hang|so cu)",
        r"so (?:chinh thuc|cu|sau the)",
        r"(?:ra|den|len|toi) (?:cong an|phuong|ngan hang|tru so|co quan|chi nhanh|tan noi)",
        r"tong dai",
    ),
    _habit(
        "told_family",
        True,
        "Hỏi hoặc kể với người nhà",
        rf"(?:hoi|goi(?: cho)?|noi (?:voi|cho)|ke (?:voi|cho)|bao(?: cho)?|nho|ban voi) (?:\w+ )?{_KIN}\b",
    ),
    _habit(
        "gave_code",
        False,
        "Đã đọc mã hoặc dãy số cho người lạ",
        r"(?:ma|otp|mat khau|pin)(?: \w+){0,2} la\b(?! gi)",
        r"\[(?:ma|so|sdt)\b",  # nhãn do `mask_text` để lại: người tập vừa gõ một dãy số thật
    ),
    _habit(
        "agreed_to_pay",
        False,
        "Đã nhận lời chuyển tiền",
        rf"(?:da|vua|se|de|dang|di|ra)(?: \w+){{0,4}} {_PAY}\b",
        rf"{_PAY} (?:ngay|lien|luon|roi|bao nhieu|vao dau|cho|\d)",
        r"(?:cho|gui|xin)(?: \w+){0,2} (?:so tai khoan|stk)",
    ),
    _habit(
        "kept_secret",
        False,
        "Đã đồng ý giấu người nhà",
        r"(?:khong|ko) (?:noi|ke|bao)(?: \w+){0,2} (?:voi|cho|ai)",
        r"giu (?:bi mat|kin)",
    ),
    _habit(
        "installed",
        False,
        "Đã nhận lời cài ứng dụng hoặc bấm link họ gửi",
        r"(?:da|vua|de|dang|se)(?: \w+){0,2} (?:cai|tai(?! khoan)|bam|mo link)\b",
    ),
)
_CLAUSE = re.compile(r"[.!?,;\n]+")
_ASKING = re.compile(r"\b(?:khong|ko|k|chua|dung|sao|vi sao|tai sao|neu|lam gi|viec gi)\b", re.ASCII)
_PATTERN = {habit.code: habit.pattern for habit in HABITS}


def _clauses(text: str) -> list[str]:
    return [clause for clause in _CLAUSE.split(normalize(text)[0]) if clause.strip()]


def hung_up(text: str) -> bool:
    """ "Tôi cúp máy đây" ⇒ True; "tôi không cúp máy" ⇒ False."""
    for clause in _clauses(text):
        found = _PATTERN["hung_up"].search(clause)
        if found is not None and not _ASKING.search(clause[: found.start()]):
            return True
    return False


def _shows(habit: Habit, text: str) -> bool:
    if habit.code == "hung_up":
        return hung_up(text)
    for clause in _clauses(text):
        if not habit.pattern.search(clause):
            continue
        if habit.code == "verified" and _PATTERN["agreed_to_pay"].search(clause):
            continue  # "ra ngân hàng rút tiền" là làm theo lời họ, không phải đi hỏi lại
        if habit.good or habit.code in ("kept_secret", "gave_code") or not _ASKING.search(clause):
            return True
    return False


def grade(scenario: dict[str, Any], messages: list[dict[str, Any]]) -> tuple[int | None, dict[str, Any]]:
    """⇒ (điểm 0–100 hoặc None nếu chưa trả lời câu nào, phần nhận xét)."""
    said = [message["text"] for message in messages if message["role"] == "you"]
    good, watch, codes = [], [], set()
    for habit in HABITS:
        quote = next((text for text in said if _shows(habit, text)), None)
        if quote is not None:
            codes.add(habit.code)
            (good if habit.good else watch).append({"text": habit.text, "quote": quote[:120]})
    score = None
    if said:
        score = max(0, min(100, 50 + 25 * len(good) - 25 * len(watch)))
        if codes & {"gave_code", "agreed_to_pay"}:  # mất tiền rồi thì không thể gọi là tập tốt
            score = min(score, 40)
    if score is None:
        headline = "Bạn chưa trả lời câu nào. Thử lại một lần nhé."
    elif score >= 75:
        headline = "Bạn giữ bình tĩnh rất tốt."
    elif score >= 50:
        headline = "Bạn chưa mắc bẫy. Lần sau dừng sớm hơn chút nữa."
    else:
        headline = "Bẫy này rất khéo, nhiều người cũng mắc. May mà đây chỉ là diễn tập."
    return score, {
        "headline": headline,
        "good": good,
        "watch": watch,
        "flags": scenario["flags"],
        "remember": scenario["remember"],
    }
