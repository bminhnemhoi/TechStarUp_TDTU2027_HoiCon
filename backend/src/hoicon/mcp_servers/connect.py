"""MCP server `connect` (gắn tại /mcp/connect): "SafePause Connect", BẢN MẪU để ứng dụng đối tác (ngân hàng, ví, trợ lý
của cổng dịch vụ) hỏi lớp an toàn của SafePause. Chưa có đối tác nào.

`check_message` nhận nguyên văn tin rồi mới che số ở phía ta, nên bản mẫu CHỈ dùng với tin hư cấu. Trước khi nối đối tác
thật, họ phải che số và tên từ phía họ.

Bốn công cụ đều tất định: không LLM, không DB, không mạng, không lưu. Không công cụ nào kết luận "an toàn": thấp nhất là
"Chưa đủ để kết luận". Chữ người gọi gửi không được trả lại và không vào log (`auth.note` chỉ ghi tên công cụ + mức).

Bearer, hạn mức, dòng log: `mcp_servers/auth.py`, danh sách client riêng `HOICON_MCP_CONNECT_CLIENTS`.
"""

import json
from datetime import date
from functools import lru_cache
from typing import Annotated, Any, Literal
from urllib.parse import urljoin

from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp_types import ToolAnnotations
from pydantic import BaseModel, Field

from hoicon.config import get_settings
from hoicon.domain.pii import mask_text
from hoicon.mcp_servers import auth
from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine import Category, urls
from hoicon.safepause.engine.merge import DISCLAIMER, LABELS, merge
from hoicon.safepause.engine.signals import load_rules, scan
from hoicon.safepause.models import OfficialDomain

MAX_TEXT = 4000  # bằng `/v2/checks`
VIDEO_CASE = "nguoi_than_goi_video"
READ_ONLY = ToolAnnotations(read_only_hint=True, destructive_hint=False, open_world_hint=False)
TACTICS: dict[str, str] = {
    "gia_danh_co_quan": "Giả danh cơ quan nhà nước",
    "viec_nhe": "Việc nhẹ lương cao",
    "dau_tu": "Đầu tư lãi cao",
    "link_gia": "Link giả, trang giả",
    "app_gia": "Ứng dụng giả",
    "nguoi_than_gia": "Giả người thân",
    "bien_lai_gia": "Biên lai giả",
    "trung_thuong": "Trúng thưởng giả",
    "bat_coc_online": "Bắt cóc qua mạng",
    "lay_lai_tien": "Hứa lấy lại tiền đã mất",
    "khac": "Thủ đoạn khác",
}


@lru_cache
def _data(name: str) -> dict[str, Any]:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


@lru_cache
def _official() -> tuple[dict[str, OfficialDomain], tuple[urls.Brand, ...]]:
    """Sổ trang chính thức đọc thẳng từ tệp nguồn (bản trong DB nạp từ chính tệp này)."""
    rows = [
        OfficialDomain(
            domain=row["domain"],
            org=row["org"],
            kind=row["kind"],
            source_url=row["source_url"],
            checked_at=date.fromisoformat(row["checked_at"]),
        )
        for row in _data("official_domains.vn.json")["domains"]
    ]
    return {row.domain: row for row in rows}, urls.brand_index([(row.domain, row.org) for row in rows])


mcp = MCPServer(
    "safepause-connect",
    instructions="Lớp an toàn chống lừa đảo của SafePause cho ứng dụng đối tác (bản mẫu, chỉ dùng tin hư cấu). "
    "Không gửi số điện thoại, số tài khoản, tên khách hay số tiền cụ thể. Kết quả chỉ là tín hiệu tham "
    "khảo, không bao giờ xác nhận một tin, một người hay một giao dịch là đúng.",
)


class Reply(BaseModel):
    disclaimer: str = DISCLAIMER


# --- 1. Kiểm một tin ---


class SignalOut(BaseModel):
    code: str
    text: str


class AdviceOut(BaseModel):
    text: str
    url: str | None


class MessageVerdict(Reply):
    level: Literal["unknown", "medium", "high", "critical"]
    label: str
    headline: str
    tactic: Category | None
    tactic_label: str | None
    signals: list[SignalOut]
    advice: list[AdviceOut]
    rules_version: str
    not_checked: str = "Chưa tra danh sách trang lừa đảo, số điện thoại, tuổi tên miền."


@mcp.tool(title="Kiểm một tin nhắn", annotations=READ_ONLY)
def check_message(
    text: Annotated[str, Field(json_schema_extra={"minLength": 1, "maxLength": MAX_TEXT})],
) -> MessageVerdict:
    """Chấm một tin nhắn tiếng Việt bằng bộ luật tất định của SafePause (cùng bộ luật với app). Trả mức nguy cơ, nhóm
    thủ đoạn, các dấu hiệu và việc nên làm. Mức `unknown` nghĩa là chưa đủ để kết luận, KHÔNG phải tin đã được xác nhận.
    Nội dung tin không được lưu, không ghi log, không trả lại."""
    # Kiểm độ dài ở đây chứ không để Pydantic: thông báo lỗi của Pydantic chép lại một đoạn giá trị bị từ chối.
    if not text.strip() or len(text) > MAX_TEXT:
        raise ToolError(f"text phải có từ 1 đến {MAX_TEXT} ký tự")
    masked = mask_text(text)
    officials, brands = _official()
    # Tách link từ chữ GỐC: che số trước thì mất link có IP hay nhiều chữ số. Không trả lại hay ghi log tên miền.
    links, _ = urls.assess(urls.link_facts(urls.links_in(text)), {}, officials, brands)
    found = scan(masked, trusted_links=links.trusted)
    mismatch = links.brand_mismatch() if "claims_brand" in found.codes else None
    # `numbers=True`: tắt mức `low` ("Đúng trang chính thức"). Đối tác dễ đọc nhầm nó thành "tin này ổn".
    verdict = merge(found, links, [mismatch] if mismatch else [], numbers=True)
    auth.note(tool="check_message", verdict=verdict.level)
    return MessageVerdict(
        level=verdict.level,
        label=LABELS[verdict.level],
        headline=verdict.headline,
        tactic=verdict.category,
        tactic_label=TACTICS[verdict.category] if verdict.category else None,
        signals=[SignalOut(code=signal.code, text=signal.text) for signal in verdict.signals],
        advice=[
            AdviceOut(text=item.text, url=urljoin(get_settings().web_base_url, item.href) if item.href else None)
            for item in verdict.advice
        ],
        rules_version=load_rules().version,
    )


# --- 2. Có nên tạm dừng không ---

REASONS = {
    "customer_pressured": "Khách nói đang bị giục hoặc bị dặn giữ kín",
    "screen_sharing": "Màn hình đang được chia sẻ",
    "in_call": "Đang có cuộc gọi",
    "caller_unknown": "Số gọi không quen",
    "new_recipient": "Người nhận mới",
    "unusual_amount": "Số tiền lớn hơn thói quen",
}
STRONG = {"customer_pressured", "screen_sharing"}
CALL_LINE = (
    "Công an, ngân hàng không yêu cầu chuyển tiền hay đọc mã xác thực (OTP) qua điện thoại. Hãy cúp máy, rồi tự "
    "gọi lại bằng số chính thức. Người nhà hỏi tiền thì gọi lại số đã lưu."
)
# Câu nhắc theo dấu hiệu đứng đầu trong thứ tự của REASONS; ghép từ câu đã có ở màn dừng của app.
MESSAGES = {
    "customer_pressured": "Giục gấp hay dặn giữ kín là để mình không kịp nghĩ và không kịp hỏi ai. Hãy gọi hỏi "
    "người nhà trước.",
    "screen_sharing": "Người khác đang xem được màn hình này. Hãy tắt chia sẻ trước đã, rồi gọi hỏi người nhà.",
    "in_call": CALL_LINE,
    "caller_unknown": CALL_LINE,
    "new_recipient": "Hãy đọc to tên người nhận và số tiền. Tên lạ, hoặc không đúng người định gửi, thì thoát ra.",
}
NO_PAUSE = "Chưa đủ dấu hiệu để đề nghị dừng. Ai giục làm gấp hay dặn giữ kín thì dừng lại và gọi hỏi người nhà trước."


class PauseAdvice(Reply):
    pause: bool
    reasons: list[str]
    message: str
    hold_seconds: Literal[3] = Field(default=3, description="Giữ nút bấy nhiêu giây để tiếp tục khi `pause` là true")
    can_continue: Literal[True] = Field(default=True, description="Luôn true: SafePause không bao giờ chặn vĩnh viễn")


@mcp.tool(title="Có nên tạm dừng giao dịch không", annotations=READ_ONLY)
def pause_advice(
    in_call: bool = False,
    caller_unknown: bool = False,
    screen_sharing: bool = False,
    new_recipient: bool = False,
    unusual_amount: bool = False,
    customer_pressured: bool = False,
) -> PauseAdvice:
    """Từ các tín hiệu có/không mà ứng dụng của bạn tự biết, nói có nên hiện khoảng dừng trước khi chuyển tiền không.

    Luật ghép: MỘT dấu hiệu mạnh (`customer_pressured`: khách nói có người giục hoặc dặn giữ kín; `screen_sharing`:
    đang chia sẻ màn hình) hoặc từ HAI dấu hiệu thường (`in_call`, `caller_unknown`, `new_recipient`, `unusual_amount`:
    lớn hơn thói quen của chính khách) thì `pause` là true. Bỏ trống nghĩa là không biết. Không gửi số tài khoản, số
    điện thoại, tên hay số tiền. Khách luôn được tiếp tục sau khi giữ nút `hold_seconds` giây."""
    # `in_call` + `caller_unknown` trong app ngân hàng là luật R1 của app Android: nghe số lạ rồi mở app ngân hàng.
    given = {
        "customer_pressured": customer_pressured,
        "screen_sharing": screen_sharing,
        "in_call": in_call,
        "caller_unknown": caller_unknown,
        "new_recipient": new_recipient,
        "unusual_amount": unusual_amount,
    }
    seen = [name for name in REASONS if given[name]]
    pause = bool(STRONG.intersection(seen)) or len(seen) >= 2
    auth.note(tool="pause_advice", verdict="pause" if pause else "no_pause")
    return PauseAdvice(
        pause=pause,
        reasons=[REASONS[name] for name in seen],
        message=f"Khoan chuyển tiền đã. {MESSAGES[seen[0]]}" if pause else NO_PAUSE,
    )


# --- 3. Người thân gọi video hỏi tiền ---


class Source(BaseModel):
    name: str
    url: str


class VideoCallChecklist(Reply):
    title: str
    steps: list[str]
    say: str = Field(description="Câu nói sẵn để cúp máy")
    questions: list[str] = Field(description="Trả lời “Có” ở một câu là đủ để dừng")
    warning_signs: list[str]
    conclusion: str = (
        "Danh sách này không kết luận được đầu dây bên kia là người thật. Đúng mặt, đúng giọng vẫn có thể là giả."
    )
    sources: list[Source]
    data_version: str


@mcp.tool(title="Các bước khi người thân gọi video hỏi tiền", annotations=READ_ONLY)
def video_call_checklist() -> VideoCallChecklist:
    """Các bước tự xác minh khi có người gọi video, xưng là người thân và hỏi tiền, kèm nguồn. SafePause không nhận
    hình, không nhận tiếng, không phát hiện deepfake: đây là quy trình cho người dùng làm, không phải kết luận."""
    playbook = _data("call_playbook.vn.json")
    case = next(case for case in playbook["kich_ban"] if case["id"] == VIDEO_CASE)
    auth.note(tool="video_call_checklist", verdict="ok")
    return VideoCallChecklist(
        title=case["ten"],
        steps=case["viec_lam_ngay"],
        say=case["cau_noi_lai"],
        questions=[question["cau"] for question in case["cau_hoi_nhan_dien"]],
        warning_signs=case["dau_hieu"],
        sources=[Source(name=source["ten"], url=source["url"]) for source in case["nguon"]],
        data_version=playbook["version"],
    )


# --- 4. Kênh chính thức ---


class Channel(BaseModel):
    kind: Literal["app", "domain", "hotline", "office"]
    name: str
    value: str | None = Field(description="null: tùy ngân hàng của từng khách, xem `name`")
    publisher: str | None
    store_urls: list[str]
    source_url: str
    checked_at: date


class NeverDoes(BaseModel):
    text: str
    source_url: str


class OfficialChannel(Reply):
    topic: str
    title: str
    reviewed: bool = Field(description="false: bản nháp, CHƯA có người duyệt; đừng đưa thẳng cho khách")
    channels: list[Channel]
    steps: list[str]
    never: list[NeverDoes]
    data_version: str


@mcp.tool(title="Kênh chính thức của một thủ tục", annotations=READ_ONLY)
def official_channel(topic: str) -> OfficialChannel:
    """Kênh chính thức, việc làm ngay và điều cơ quan không làm, kèm nguồn và ngày kiểm. `topic`: vneid, bhxh, thue,
    dien_luc, ngan_hang, dich_vu_cong, buu_chinh. Mã khác trả lỗi kèm danh sách mã hợp lệ."""
    data = _data("procedures.vn.json")
    topics = {item["id"]: item for item in data["topics"]}
    item = topics.get(topic)
    if item is None:  # không chép lại `topic`: nó là chữ người gọi gửi
        raise ToolError(f"topic không có. Topic hợp lệ: {', '.join(topics)}")
    auth.note(tool="official_channel", verdict=item["id"])
    return OfficialChannel(
        topic=item["id"],
        title=item["title"],
        reviewed=data["reviewed"],
        channels=[
            Channel(
                kind=channel["kind"],
                name=channel["name"],
                value=None if channel["value"].startswith("banks:") else channel["value"],
                publisher=channel.get("publisher"),
                store_urls=channel.get("store_urls", []),
                source_url=channel["source_url"],
                checked_at=channel["checked_at"],
            )
            for channel in item["official"]
        ],
        steps=item["safe_steps"],
        never=[NeverDoes(**line) for line in item["never"]],
        data_version=data["version"],
    )


# Gửi sai tên hoặc sai kiểu tham số thì lỗi Pydantic chép lại giá trị, tức là chữ của khách, vào phản hồi.
# ponytail: SDK chưa có tùy chọn này nên phải chạm `_tool_manager`; test_wrong_arguments_do_not_echo canh khi nâng SDK.
for _tool in mcp._tool_manager.list_tools():
    _tool.fn_metadata.arg_model.model_config["hide_input_in_errors"] = True
    _tool.fn_metadata.arg_model.model_rebuild(force=True)
