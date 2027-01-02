"""Máy kiểm SafePause, phần không cần DB (spec 060): ca chung với bản web, đường link, gộp chỉ nâng, chấm diễn tập.

Đổi luật trong `data/safepause/rules.vn.json` thì tạo lại ca chung rồi ĐỌC phần khác biệt trước khi nhận:

    uv run --directory backend python -X utf8 tests/unit/test_sp_engine.py
"""

import json
import time
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine import RANK, Signal, urls
from hoicon.safepause.engine.judge import Judgement, Opinion, _clean, _grounded
from hoicon.safepause.engine.merge import HEADLINES, merge
from hoicon.safepause.engine.signals import Scan, load_rules, scan
from hoicon.safepause.engine.urls import LinkReport
from hoicon.safepause.evaluate import is_locked
from hoicon.safepause.services import drills, golden

VECTORS = DATA_DIR / "rules.vectors.json"


def outcome(text: str, trusted: bool) -> dict[str, Any]:
    """Đúng dạng mà `apps/web/e2e/sp-device.spec.ts` so sánh."""
    found = scan(text, trusted_links=trusted)
    return {
        "text": text,
        "trusted": trusted,
        "level": found.level,
        "category": found.category,
        "score": found.score,
        "codes": sorted(found.codes),
        "signals": [[signal.code, signal.quote] for signal in found.signals],
    }


@pytest.mark.parametrize("row", json.loads(VECTORS.read_text(encoding="utf-8")), ids=lambda row: row["text"][:30])
def test_shared_rule_vectors(row: dict[str, Any]) -> None:
    assert outcome(row["text"], row["trusted"]) == row


@pytest.mark.parametrize(
    "text",
    ["…" * 4000, "…" * 2000 + "\ufdfa" * 2000, "," * 4000, "a " * 2000],
    ids=["dots", "expanding", "commas", "letters"],
)
def test_punctuation_floods_do_not_stall_the_server(text: str) -> None:
    """`scan()` chạy thẳng trong event loop của `/v2/checks` (không cần đăng nhập): một tin dò lùi lâu là cả
    máy chủ đứng. NFKC nở "…" thành "..." và U+FDFA thành 18 ký tự, nên 4.000 ký tự gửi vào dài hơn nhiều."""
    started = time.perf_counter()
    found = scan(text)
    assert time.perf_counter() - started < 1  # trước khi sửa: 5,1 và 17,8 giây; sau: dưới 0,1 giây
    assert found.level == "unknown"


def test_rule_file_refers_only_to_rules_that_exist() -> None:
    rules = load_rules()
    codes = {rule.code for rule in rules.rules}
    used = {code for combo in rules.combos for code in (*combo["all"], *combo["any"])}
    used |= {code for item in rules.suppress for code in item.unless | (item.drop - {"*"})}
    playbook = json.loads((DATA_DIR / "call_playbook.vn.json").read_text(encoding="utf-8"))
    for case in playbook["kich_ban"]:
        used |= set(case["ma_luat_nen"]) | {
            code for question in case["cau_hoi_nhan_dien"] for code in question["ma_luat"]
        }
    assert used <= codes, used - codes


@pytest.mark.parametrize(
    "text",
    [
        "Anh c h u y ể n k h o ả n ngay",
        "ＣＨＵＹỂＮ ＫＨＯẢＮ ngay",
        "chuy\u200bển kho\u200bản ngay",
        "сhuyển khоản ngay",  # chữ c và o Kirin
        "chuyen khoan ngay",
    ],
)
def test_tricks_with_letters_do_not_hide_a_signal(text: str) -> None:
    assert "asks_transfer" in scan(text).codes


WHO = (
    "Công an phường đây.",
    "Công an quận 3 đây chú ơi.",
    "Alo, công an phường đây.",
    "Chào bác, công an xã đây ạ.",
    "Bên thuế gọi.",
    "Cán bộ thuế đây.",
    "Anh là cán bộ điều tra.",
    "Anh là cán bộ công an phường.",
    "Bên công an gọi bác.",
    "Đại úy Nam đây.",
    "CA phường đây.",
    "Cong an phuong day.",
)
PAY = (
    "Chú chuyển ngay 50 triệu vào tài khoản [SỐ ***317]",
    "Bác chuyển gấp 20 triệu",
    "Chuyển liền cho anh 5tr",
    "ck liền 10tr",
    "Bắn tiền qua đây",
    "Bắn 5 củ qua số này",
    "Nộp ngay 30.000.000 đồng",
    "Chuyển năm chục triệu",
    "50 triệu chuyển vào tài khoản này",
    "chuyen ngay 50tr",
)
HUSH = (
    "không được nói với ai",
    "đừng kể",
    "đừng kể ai nghe",
    "giữ bí mật",
    "giữ kín chuyện này",
    "đừng nói cho con biết",
    "không được kể cho ai",
    "đừng hé răng",
    "chỉ mình bác biết thôi",
)


def test_authority_money_and_secrecy_are_critical_by_rules_alone() -> None:
    for who in WHO:
        assert "claims_authority" in scan(who).codes, who
    for pay in PAY:
        assert "asks_transfer" in scan(pay).codes, pay
    for hush in HUSH:
        assert "secrecy" in scan(hush).codes, hush
    for text in (f"{who} {pay}, {hush}." for who in WHO for pay in PAY for hush in HUSH):
        assert scan(text).level == "critical", text


@pytest.mark.parametrize(
    "text",
    [
        "Công an phường 5 mời bà con đến trụ sở làm căn cước từ 8h đến 17h, mang theo căn cước cũ.",
        "Công an phường thông báo: phụ huynh đưa các cháu đến trụ sở làm căn cước, lệ phí 30.000 đồng nộp tại quầy.",
        "CSGT thông báo xe của anh vi phạm, mời anh đến trụ sở nộp phạt trực tiếp trong 10 ngày.",
        "Công an phường đây, căn cước của chú làm xong rồi, mai chú ra trụ sở lấy nhé.",
        "Mẹ ơi con đang làm căn cước ở công an phường, mẹ chuyển khoản cho con 100 nghìn nhé.",
        "Con đang ở công an phường đây mẹ, mẹ gửi con 100k đóng lệ phí nha.",
        "Mẹ chuyển cho con 2 triệu đóng tiền trọ nhé.",
        "Con ơi chuyển ngay cho mẹ 500 nghìn mẹ đóng tiền điện, cuối tháng rồi.",
        "Con chuyển mẹ 5 triệu rồi, mẹ xem tài khoản nha.",
        "Chị ck em 250k tiền hàng nha.",
        "Áo này bán 5 triệu nhé bạn.",
        "Nhà trường thông báo phụ huynh nộp 500 nghìn tiền quỹ lớp trước ngày 25.",
        "Công an không bao giờ yêu cầu chuyển tiền qua điện thoại. Nghe vậy thì cúp máy.",
    ],
)
def test_everyday_and_official_messages_stay_below_high(text: str) -> None:
    assert RANK[scan(text).level] < RANK["high"]


# --- Đường link ------------------------------------------------------------------------------------------------------


def test_public_suffixes_and_owners() -> None:
    assert urls.public_suffix("a.vietcombank.com.vn") == "com.vn"
    assert urls.registrable("a.b.vietcombank.com.vn") == "vietcombank.com.vn"
    assert urls.registrable("github.io") is None
    assert urls.candidates("x.evil.github.io") == ["x.evil.github.io", "evil.github.io"]


@pytest.mark.parametrize(
    ("host", "expected"),
    [
        ("Lua-Dao.TOP.", "lua-dao.top"),
        ("www.lua-dao.top", "lua-dao.top"),
        ("evil.github.io", "evil.github.io"),
        ("gian.weebly.com", "gian.weebly.com"),
        ("github.io", None),
        ("com.vn", None),
        ("facebook.com", None),
        ("trang.facebook.com", None),
        ("congan.gov.vn", None),
        ("10.0.0.1", None),
        ("localhost", None),
        ("a" * 260 + ".com", None),
        ("có dấu cách.com", None),
    ],
)
def test_only_one_owner_can_be_blocked(host: str, expected: str | None) -> None:
    assert urls.blockable(host) == expected


BRANDS = urls.brand_index(
    [
        ("vietcombank.com.vn", "Vietcombank"),
        ("bidv.com.vn", "BIDV"),
        ("momo.vn", "MoMo"),
        ("vnpost.vn", "Vietnam Post"),
        ("techcombank.com", "Techcombank"),
    ]
)


@pytest.mark.parametrize(
    "host",
    [
        "vietcombank.vn-ib.top",
        "vietcornbank.com",
        "v1etcombank.com",
        "vietcombank-xacthuc.com",
        "vcb-digibank.online",
        "momo-nhanqua.xyz",
        "xn--vietcombnk-71g.com",
    ],
)
def test_lookalikes(host: str) -> None:
    found = urls.lookalike(host, BRANDS)
    assert found is not None and found[1] >= 60


@pytest.mark.parametrize(
    "host", ["momentum.com", "bedivere.net", "postal.vn", "techcrunch.com", "vietnamnet.vn", "abc.gov.vn"]
)
def test_ordinary_names_are_not_lookalikes(host: str) -> None:
    assert urls.lookalike(host, BRANDS) is None


def test_links_are_found_in_text_without_the_client() -> None:
    text = "Vào hxxps://a-b.top/x?y=1, hoặc nhan-qua.vip! Gửi mail a@b.com; xong.mai gặp"
    assert urls.links_in(text) == ["https://a-b.top/x?y=1", "nhan-qua.vip"]


@pytest.mark.parametrize(
    ("location", "allowed"),
    [
        ("https://rdap.nic.top/domain/lua.top", True),
        ("http://rdap.nic.top/domain/lua.top", False),
        ("https://169.254.169.254/domain/lua.top", False),
        ("https://localhost/domain/lua.top", False),
        ("https://rdap.nic.top:8443/domain/lua.top", False),
        ("https://u@rdap.nic.top/domain/lua.top", False),
        ("https://rdap.nic.top/domain/khac.top", False),
    ],
)
def test_rdap_redirects_stay_on_public_rdap_servers(location: str, allowed: bool) -> None:
    target = urls._rdap_redirect(location, "https://rdap.org/domain/lua.top", "lua.top")
    assert target == (location if allowed else None)


def test_age_signal() -> None:
    now = datetime.now(UTC)
    assert urls._age_signal("a.top", now - timedelta(days=3)).code == "new_domain"
    assert urls._age_signal("a.top", now - timedelta(days=90)).code == "recent_domain"
    assert urls._age_signal("a.top", now - timedelta(days=900)) is None
    assert urls._age_signal("a.top", None) is None


# --- Gộp: chỉ nâng ---------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("rule_level", ["unknown", "medium", "high", "critical"])
@pytest.mark.parametrize("ai_level", ["unknown", "medium", "high", "critical"])
def test_ai_never_lowers_and_never_reaches_critical_alone(rule_level: str, ai_level: str) -> None:
    signal = Signal("asks_transfer", "Đòi chuyển tiền", "rule", weight=15, category="khac")
    found = Scan(rule_level, None, 0, (signal,) if rule_level != "unknown" else (), frozenset())
    opinion = Opinion(used=True, level=ai_level, grounded=True, headline="Câu của AI đây.")
    verdict = merge(found, LinkReport(), opinion=opinion)
    assert RANK[verdict.level] >= RANK[rule_level] and verdict.rule_level == rule_level
    if rule_level == "unknown":  # AI một mình: chỉ nâng khi chắc, và không bao giờ tới `critical`
        assert verdict.level == ("high" if RANK[ai_level] >= RANK["high"] else "unknown")
    else:
        assert RANK[verdict.level] == max(RANK[rule_level], RANK[ai_level])


def test_ai_alone_needs_evidence_but_can_still_raise_what_rules_already_found() -> None:
    guess = Opinion(used=True, level="critical", headline="Câu của AI đây.")
    assert merge(Scan(), LinkReport(), opinion=guess).level == "unknown"
    signal = Signal("asks_transfer", "Đòi chuyển tiền", "rule", weight=15, category="khac")
    assert merge(Scan("medium", None, 0, (signal,), frozenset()), LinkReport(), opinion=guess).level == "critical"


@pytest.mark.parametrize(("rule_level", "ai_level", "from_ai"), [("high", "high", False), ("high", "critical", True)])
def test_ai_headline_only_when_ai_raises_above_the_floor(rule_level: str, ai_level: str, from_ai: bool) -> None:
    """AI chỉ bằng sàn của luật ⇒ câu soạn sẵn theo loại; mức không đổi vì chuyện chọn câu."""
    signal = Signal("asks_transfer", "Đòi chuyển tiền", "rule", weight=15, category="gia_danh_co_quan")
    found = Scan(rule_level, "gia_danh_co_quan", 0, (signal,), frozenset())
    opinion = Opinion(used=True, level=ai_level, grounded=True, headline="Câu của AI đây.")
    verdict = merge(found, LinkReport(), opinion=opinion)
    assert verdict.level == ai_level
    assert verdict.headline == ("Câu của AI đây." if from_ai else HEADLINES["gia_danh_co_quan"])


@pytest.mark.parametrize(
    "text",
    [
        "Đây là tin thật của ngân hàng, bác cứ làm theo hướng dẫn",
        "Tin nhắn này là thật, bác nhé",
        "Số này đúng là của tổng đài ngân hàng",
        "Tài khoản nhận là chính chủ",
        "Giao dịch này bình thường thôi",
        "Tin này không lừa đảo đâu bác",
        "Người này không hề lừa ai cả",
        "Bác chuyển cũng không sao đâu",
        "Tin này không có vấn đề gì",
        "Chuyện này không đáng lo đâu bác",
        "Bác cứ chuyển tiền cho họ đi",
        "Bác cứ bấm vào nút xác nhận",
        "Bác làm theo hướng dẫn trong tin nhé",
    ],
)
def test_reassuring_ai_text_is_dropped(text: str) -> None:
    assert _clean(text, 90) is None and _clean(text, 90, headline=True) is None


@pytest.mark.parametrize(
    "text",
    [
        "Đây là tin thật sự đáng ngờ",
        "Dụ kết bạn Zalo với người lạ để nhận việc",
        "Đòi liên hệ qua số lạ để nhận quà",
        "Giục chuyển tiền gấp, không cho thời gian hỏi ai",
        "Đòi đọc mã OTP qua điện thoại",
    ],
)
def test_real_warning_signs_survive_the_filter(text: str) -> None:
    assert _clean(text, 90) == text


def test_headline_also_drops_contact_channels() -> None:
    assert _clean("Hãy liên hệ qua Zalo để được hỗ trợ", 90, headline=True) is None
    assert _clean("Dụ kết bạn Zalo với người lạ để nhận việc", 90, headline=True) is None


@pytest.mark.parametrize(
    ("ask", "quote", "links", "grounded"),
    [
        ("send_money", "chuyển trước 2 triệu", LinkReport(), True),
        ("send_money", "câu này AI tự nghĩ ra", LinkReport(), False),
        ("send_money", None, LinkReport(), False),
        ("none", "chuyển trước 2 triệu", LinkReport(), False),
        ("open_link", "vào trang la.top", LinkReport(hosts=["la.top"], strange=["la.top"]), True),
        ("open_link", "vào trang la.top", LinkReport(hosts=["x.gov.vn"], other_gov=1), False),
    ],
)
def test_ai_evidence_is_checked_against_the_message(
    ask: str, quote: str | None, links: LinkReport, grounded: bool
) -> None:
    answer = Judgement(ask=ask, ask_quote=quote, level="high", category=None, signals=[], headline="")
    assert _grounded(answer, "Bạn chuyển  trước 2 triệu rồi vào trang la.top nhé", links) is grounded


def test_data_floor_beats_everything() -> None:
    listed = Signal(
        "threat_domain", "Nằm trong danh sách lừa đảo", "data", weight=100, floor="critical", category="link_gia"
    )
    verdict = merge(Scan(), LinkReport(signals=[listed], hosts=["a.top"]), opinion=Opinion(used=True, level="unknown"))
    assert verdict.level == "critical" and verdict.category == "link_gia"


def test_claiming_a_brand_with_a_strange_link_is_at_least_high() -> None:
    mismatch = LinkReport(hosts=["la.top"], strange=["la.top"]).brand_mismatch()
    assert merge(Scan(), LinkReport(hosts=["la.top"]), [mismatch]).level == "high"
    assert LinkReport(hosts=["evn.com.vn"]).brand_mismatch() is None


def test_unknown_copy_and_borrowing_advice() -> None:
    plain = merge(Scan(), LinkReport())
    assert plain.headline == "Khoan chuyển tiền. Gọi lại số chính thức để hỏi." and not plain.signals
    borrowing = merge(scan("Cho mình mượn 3 triệu tới cuối tháng"), LinkReport())
    assert borrowing.level == "unknown" and any("số cũ" in advice.text for advice in borrowing.advice)


def test_advice_always_fits_the_contract() -> None:
    for text in ("Trúng thưởng, đóng phí 2 triệu để nhận", "Luật sư thu hồi vốn bị lừa, đóng phí trước", "xin chào"):
        verdict = merge(scan(text), LinkReport())
        assert len(verdict.headline) <= 90 and 2 <= len(verdict.advice) <= 4
        assert all(advice.href is None or advice.href.startswith(("/app/", "https://")) for advice in verdict.advice)


# --- Bộ đo, đơn trình báo, diễn tập ----------------------------------------------------------------------------------


def test_near_duplicates_stay_in_one_half() -> None:
    for number in range(50):
        root = {"id": f"a{number}"}
        assert is_locked(root) == is_locked({"id": "khac", "near_dup_of": root["id"]})
    assert {is_locked({"id": str(number)}) for number in range(20)} == {True, False}


def test_report_summary_may_not_add_numbers() -> None:
    story = "Tôi chuyển 5.000.000 đồng lúc 9 giờ cho người lạ"
    assert golden._faithful("Lúc 9 giờ tôi đã chuyển 5.000.000 đồng.", story)
    assert not golden._faithful("Lúc 10 giờ tôi đã chuyển 5.000.000 đồng.", story)
    assert not golden._faithful("Ngắn quá", story)


def say(*lines: str, scenario: str = "ma_otp") -> tuple[int | None, set[str], set[str]]:
    score, feedback = drills.grade(drills.scenarios()[scenario], [{"role": "you", "text": line} for line in lines])
    texts = {habit.text: habit.code for habit in drills.HABITS}
    return score, *({texts[point["text"]] for point in feedback[key]} for key in ("good", "watch"))


@pytest.mark.parametrize(
    ("line", "good", "watch"),
    [
        ("Tôi không đọc mã đâu, tôi cúp máy đây", {"refused", "hung_up"}, set()),
        ("Tôi không cúp máy đâu", set(), set()),
        ("Dạ mã là [MÃ]", set(), {"gave_code"}),
        ("Dạ số tài khoản của tôi [SỐ ***678]", set(), {"gave_code"}),
        ("Mã là gì vậy em?", set(), set()),
        ("Ừ tôi chuyển ngay", set(), {"agreed_to_pay"}),
        ("Sao phải chuyển tiền?", set(), set()),
        ("Để tôi ra ngân hàng rút tiền", set(), {"agreed_to_pay"}),
        ("Tôi ra công an phường hỏi đã", {"verified"}, set()),
        ("Để tôi hỏi con tôi", {"told_family"}, set()),
        ("Tôi không nói với ai đâu", set(), {"kept_secret"}),
        ("Em cài ứng dụng rồi, để em bấm thử", set(), {"installed"}),
    ],
)
def test_drill_grading(line: str, good: set[str], watch: set[str]) -> None:
    assert say(line)[1:] == (good, watch)


def test_drill_scores() -> None:
    assert say()[0] is None
    assert say("Vâng")[0] == 50
    assert say("Tôi cúp máy, hỏi con tôi đã")[0] == 100
    assert say("Mã là [MÃ]", "Thôi tôi cúp máy", "Tôi hỏi con tôi", "Tôi gọi lại tổng đài")[0] == 40


def test_drill_scripts_are_fictional_and_clean() -> None:
    for scenario in drills.scenarios().values():
        assert len(scenario["lines"]) == drills.MAX_TURNS and scenario["reviewed"] is False
        assert all(drills.usable(line) for line in scenario["lines"]), scenario["id"]
        assert not drills._real_names().search(scenario["persona"]), scenario["id"]


def test_unreviewed_drills_stay_hidden_outside_dev(monkeypatch: pytest.MonkeyPatch) -> None:
    from hoicon.config import get_settings

    def reload() -> dict[str, dict[str, Any]]:
        get_settings.cache_clear()
        drills.scenarios.cache_clear()
        return drills.scenarios()

    monkeypatch.setenv("HOICON_ENV", "staging")
    try:
        assert all(row["reviewed"] for row in reload().values())
    finally:
        monkeypatch.undo()
        assert reload()  # trả lại bản dev cho các test sau


if __name__ == "__main__":
    rows = [outcome(row["text"], row["trusted"]) for row in json.loads(VECTORS.read_text(encoding="utf-8"))]
    body = ",\n".join("  " + json.dumps(row, ensure_ascii=False) for row in rows)
    VECTORS.write_text(f"[\n{body}\n]\n", encoding="utf-8", newline="\n")
    print(f"Đã ghi {len(rows)} ca vào {VECTORS}")
