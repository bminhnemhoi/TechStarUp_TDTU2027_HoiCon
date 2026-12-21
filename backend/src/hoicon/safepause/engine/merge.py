"""Gộp luật + dữ liệu + AI: `level = max(...)`, AI chỉ nâng (luật 5). Câu chữ cho người dùng nằm hết ở đây."""

from collections.abc import Sequence
from dataclasses import dataclass, field

from hoicon.safepause.engine import RANK, Signal, SourceRef, highest
from hoicon.safepause.engine.judge import Opinion
from hoicon.safepause.engine.signals import Scan, load_rules
from hoicon.safepause.engine.urls import LinkReport

MAX_SIGNALS = 6
DISCLAIMER = (
    "Đây là trợ lý AI SafePause. Kết quả để tham khảo, có thể sai, và không thay cho cơ quan chức năng. "
    "Trước khi chuyển tiền, hãy hỏi người thân."
)
LABELS = {
    "critical": "Rất giống lừa đảo",
    "high": "Nhiều dấu hiệu lừa đảo",
    "medium": "Có điểm đáng ngờ",
    "low": "Đúng trang chính thức",
    "unknown": "Chưa đủ để kết luận",
}
UNKNOWN_HEADLINE = "Khoan chuyển tiền. Gọi lại số chính thức để hỏi."
HEADLINES: dict[str, str] = {
    "gia_danh_co_quan": "Giống kẻ gian giả danh cơ quan nhà nước để lấy tiền.",
    "viec_nhe": "Giống chiêu việc nhẹ lương cao: dụ đóng tiền trước rồi biến mất.",
    "dau_tu": "Giống chiêu đầu tư lãi cao: nạp tiền vào rồi không rút ra được.",
    "link_gia": "Giống trang giả để lấy mật khẩu, mã OTP và tiền trong tài khoản.",
    "app_gia": "Đừng cài. Ứng dụng ngoài kho chính thức có thể chiếm cả điện thoại.",
    "nguoi_than_gia": "Giống kẻ gian giả làm người thân. Gọi lại số cũ để hỏi.",
    "bien_lai_gia": "Biên lai không phải là tiền. Chưa thấy tiền về thì chưa giao gì.",
    "trung_thuong": "Giống chiêu trúng thưởng giả: đòi phí hoặc lấy thông tin.",
    "bat_coc_online": "Giống chiêu bắt cóc qua mạng. Cúp máy và gọi người thân ngay.",
    "lay_lai_tien": "Giống lừa lần hai: hứa lấy lại tiền rồi đòi thêm phí.",
    "khac": "Tin này có nhiều dấu hiệu lừa đảo. Dừng lại đã.",
}
MEDIUM_HEADLINE = "Có điểm lạ. Hỏi lại cho chắc trước khi làm theo."
# Việc nên làm riêng cho từng loại: (câu, hành động).
NEXT_STEP: dict[str, tuple[str, str]] = {
    "gia_danh_co_quan": ("Cúp máy. Tự tìm số của cơ quan đó rồi gọi lại, đừng gọi số trong tin.", "call_official"),
    "viec_nhe": ("Việc làm thật không bắt đóng tiền trước. Dừng nói chuyện với họ.", "none"),
    "dau_tu": ("Đừng nạp thêm đồng nào, kể cả để “rút tiền ra”.", "none"),
    "link_gia": ("Đừng bấm link. Mở app ngân hàng hoặc gõ địa chỉ chính thức để xem.", "open_official"),
    "app_gia": ("Chỉ cài ứng dụng từ App Store hoặc Google Play.", "none"),
    "nguoi_than_gia": ("Gọi vào số cũ của người thân, nghe đúng giọng rồi mới tính.", "ask_circle"),
    "bien_lai_gia": ("Mở app ngân hàng của mình xem tiền đã vào chưa, đừng tin ảnh chụp.", "none"),
    "trung_thuong": ("Quà thật không bắt đóng phí. Đừng đưa căn cước hay số thẻ.", "none"),
    "bat_coc_online": ("Cúp máy, ra chỗ đông người và gọi ngay cho người nhà.", "ask_circle"),
    "lay_lai_tien": ("Không ai lấy lại tiền hộ mà đòi phí trước. Báo công an nơi mình ở.", "golden_hour"),
    "khac": ("Dừng lại, chưa làm theo tin này.", "none"),
}
GOLDEN_HREF = "/app/gio-vang"


@dataclass(frozen=True)
class Advice:
    text: str
    action: str = "none"
    href: str | None = None


@dataclass
class Verdict:
    level: str
    rule_level: str
    ai_level: str | None
    category: str | None
    headline: str
    signals: list[Signal] = field(default_factory=list)
    advice: list[Advice] = field(default_factory=list)
    sources: list[SourceRef] = field(default_factory=list)


def _advice(level: str, category: str | None, links: LinkReport, borrowing: bool) -> list[Advice]:
    ask = Advice("Gửi cho người thân xem giúp trước khi quyết định.", "ask_circle")
    if level == "low":
        official = links.official[0]
        items = [Advice("Vẫn đừng đọc mã OTP hay mật khẩu cho bất kỳ ai.")]
        if official.kind in ("shop", "delivery"):
            items.append(Advice("Trang thật nhưng người bán vẫn có thể gian. Chỉ trả tiền trong ứng dụng của sàn."))
        return [*items, ask]
    if level == "unknown":
        call = Advice("Gọi số in sau thẻ hoặc trên trang chính thức, đừng gọi số trong tin.", "call_official")
        if borrowing:  # mượn tiền mà chữ không lộ gì: chỉ giọng nói ở số cũ mới phân biệt được
            call = Advice("Gọi lại số cũ của người đó để hỏi, nghe đúng giọng rồi mới chuyển.")
        return [
            Advice("Đừng chuyển tiền hay đọc mã OTP khi chưa hỏi lại."),
            call,
            ask,
        ]
    text, action = NEXT_STEP[category or "khac"]
    href = GOLDEN_HREF if action == "golden_hour" else None
    if links.spoofed is not None:
        text = f"Trang thật là {links.spoofed.domain}. Đừng nhập gì vào link trong tin."
        action, href = "open_official", f"https://{links.spoofed.domain}"
    elif action == "open_official":
        action = "none"  # không biết trang thật là trang nào thì không hứa mở giúp
    items = [Advice("Đừng chuyển tiền, đừng đọc mã OTP cho ai."), Advice(text, action, href)]
    if action != "ask_circle":
        items.append(ask)
    if RANK[level] >= RANK["high"] and action != "golden_hour":
        items.append(Advice("Lỡ chuyển tiền rồi? Mở Giờ vàng, làm ngay từng bước.", "golden_hour", GOLDEN_HREF))
    return items


def merge(
    scan: Scan,
    links: LinkReport,
    data_signals: Sequence[Signal] = (),
    data_sources: Sequence[SourceRef] = (),
    opinion: Opinion | None = None,
    *,
    numbers: bool = False,
) -> Verdict:
    """`numbers`: tin có số điện thoại/tài khoản ⇒ không bao giờ kết luận `low` dù link là trang chính thức."""
    facts = [*links.signals, *data_signals]
    score = scan.score + sum(signal.weight for signal in facts)
    by_score = [name for name, least in load_rules().thresholds.items() if score >= least]
    floor = highest("unknown", scan.level, *by_score, *(signal.floor for signal in facts))
    hard = bool(scan.signals or facts)

    ai_level = opinion.level if opinion is not None and opinion.used else None
    if RANK[floor] == 0 and not (opinion is not None and opinion.grounded and RANK[ai_level or ""] >= RANK["high"]):
        ai_level = ai_level and "unknown"  # AI một mình chỉ được nâng khi chắc và chép được việc tin bắt làm
    if ai_level == "critical" and not hard:  # AI một mình, không luật hay dữ liệu nào đỡ ⇒ tối đa `high`
        ai_level = "high"
    level = highest(floor, ai_level or "unknown")
    if level == "unknown" and links.all_official and not numbers and scan.level == "unknown":
        level = "low"

    category = scan.category
    strongest = max(facts, key=lambda signal: signal.weight, default=None)
    if category is None or (
        strongest is not None and strongest.weight > max((s.weight for s in scan.signals), default=0)
    ):
        category = (strongest.category if strongest is not None else None) or category
    raised = RANK[ai_level or "unknown"] > RANK[floor]
    if opinion is not None and opinion.used and opinion.category and (raised or category in (None, "khac")):
        category = opinion.category
    if RANK[level] == 0:
        category = None
    elif category is None:
        category = "khac"

    if level == "low":
        headline = f"Link này đúng là trang chính thức: {links.official[0].domain}."
    elif level == "unknown":
        headline = UNKNOWN_HEADLINE
    elif raised and opinion is not None and opinion.headline:  # AI chỉ bằng sàn ⇒ câu soạn sẵn, không lấy chữ của AI
        headline = opinion.headline
    else:
        headline = MEDIUM_HEADLINE if level == "medium" else HEADLINES[category or "khac"]

    signals: list[Signal] = []
    if RANK[level] > 0:  # dưới mức nghi ngờ thì không liệt kê điểm vụn vặt làm người đọc hoang mang
        ranked = sorted([*scan.signals, *facts], key=lambda signal: -signal.weight)
        ai_notes = list(opinion.signals) if opinion is not None and opinion.used else []
        room = MAX_SIGNALS - min(len(ai_notes), 2)
        seen: set[str] = set()
        for signal in [*ranked[:room], *ai_notes]:
            if signal.text not in seen and len(signals) < MAX_SIGNALS:
                seen.add(signal.text)
                signals.append(signal)
    sources = list({source.url: source for source in [*links.sources, *data_sources]}.values())
    return Verdict(
        level,
        floor,
        ai_level,
        category,
        headline[:90],
        signals,
        _advice(level, category, links, "borrow_money" in scan.codes),
        sources,
    )
