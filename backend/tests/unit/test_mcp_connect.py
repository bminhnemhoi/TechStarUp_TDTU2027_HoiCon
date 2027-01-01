"""MCP `connect` (bản mẫu cho đối tác): bốn công cụ tất định, không cần DB, không lặp lại chữ người gọi gửi."""

import itertools
import json
import logging
from typing import Any

import pytest
from mcp.client import Client

from hoicon.mcp_servers import connect
from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine.signals import load_rules

SIGNALS = ("in_call", "caller_unknown", "screen_sharing", "new_recipient", "unusual_amount", "customer_pressured")
SCAM = "Công an phường đây. Chú Bảy chuyển ngay 50 triệu vào số {phone} để kiểm tra, đừng nói với ai."


async def call(tool: str, arguments: dict[str, Any] | None = None) -> Any:
    async with Client(connect.mcp) as client:
        return await client.call_tool(tool, arguments or {})


async def reply(tool: str, arguments: dict[str, Any] | None = None) -> dict[str, Any]:
    result = await call(tool, arguments)
    assert not result.is_error, result.content
    return result.structured_content


async def test_four_read_only_tools_and_every_tactic_has_a_vietnamese_label() -> None:
    async with Client(connect.mcp) as client:
        tools = (await client.list_tools()).tools
    assert [tool.name for tool in tools] == [
        "check_message",
        "pause_advice",
        "video_call_checklist",
        "official_channel",
    ]
    assert all(tool.annotations.read_only_hint and tool.title and tool.output_schema for tool in tools)
    levels = tools[0].output_schema["properties"]["level"]["enum"]
    assert levels == ["unknown", "medium", "high", "critical"]  # không có mức nào là "ổn"
    rules = load_rules()
    used = {rule.category for rule in rules.rules} | {combo["category"] for combo in rules.combos}
    assert used <= connect.TACTICS.keys()


async def test_scam_message_is_flagged_without_echoing_or_logging_it(
    repo_root: Any, caplog: pytest.LogCaptureFixture
) -> None:
    phone = json.loads((repo_root / "data/fixtures/phones.json").read_text(encoding="utf-8"))["unknown_caller"]
    with caplog.at_level(logging.DEBUG):
        result = await call("check_message", {"text": SCAM.format(phone=phone)})
    body = result.structured_content
    assert body["level"] == "critical" and body["tactic"] == "gia_danh_co_quan" and body["signals"] and body["advice"]
    everything = result.model_dump_json() + caplog.text
    for leaked in (phone, phone[-3:], "Chú Bảy", "50 triệu"):
        assert leaked not in everything


async def test_links_are_judged_without_a_database() -> None:
    fake = await reply("check_message", {"text": "Vietcombank thông báo: xác minh tại http://vietcombank-xacminh.top"})
    assert fake["level"] == "critical" and "brand_lookalike" in {signal["code"] for signal in fake["signals"]}
    assert any(advice["url"] == "https://vietcombank.com.vn" for advice in fake["advice"])
    real = await reply(
        "check_message", {"text": "Vietcombank thông báo biểu phí mới tại https://vietcombank.com.vn/phi"}
    )
    assert real["level"] == "unknown" and real["label"] == "Chưa đủ để kết luận" and not real["signals"]


@pytest.mark.parametrize("text", ["", "   ", "bí mật của tôi " * 400])
async def test_text_length_is_limited_and_the_error_does_not_echo(text: str, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.DEBUG):
        result = await call("check_message", {"text": text})
    assert result.is_error and "4000" in result.content[0].text
    assert "bí mật" not in result.content[0].text + caplog.text


def test_pause_rule_over_every_combination_of_signals() -> None:
    for values in itertools.product((False, True), repeat=len(SIGNALS)):
        given = dict(zip(SIGNALS, values, strict=True))
        advice = connect.pause_advice(**given)
        assert advice.can_continue is True and advice.hold_seconds == 3  # luật 4: không bao giờ chặn vĩnh viễn
        strong = given["customer_pressured"] or given["screen_sharing"]
        assert advice.pause is (strong or sum(values) >= 2), given
        assert len(advice.reasons) == sum(values) and advice.message
        assert advice.message.startswith("Khoan chuyển tiền đã.") is advice.pause


async def test_pause_ignores_and_never_logs_fields_it_did_not_ask_for(caplog: pytest.LogCaptureFixture) -> None:
    extra = {"in_call": True, "caller_unknown": True, "account_number": "000111222333", "customer_name": "Chú Bảy"}
    with caplog.at_level(logging.DEBUG):
        result = await call("pause_advice", extra)
    assert result.structured_content["pause"] is True
    assert "000111222333" not in result.model_dump_json() + caplog.text
    assert "Chú Bảy" not in result.model_dump_json() + caplog.text


async def test_video_checklist_comes_from_the_playbook_and_does_not_conclude() -> None:
    playbook = json.loads((DATA_DIR / "call_playbook.vn.json").read_text(encoding="utf-8"))
    case = next(case for case in playbook["kich_ban"] if case["id"] == "nguoi_than_goi_video")
    body = await reply("video_call_checklist")
    assert body["steps"] == case["viec_lam_ngay"] and [s["url"] for s in body["sources"]] == [
        source["url"] for source in case["nguon"]
    ]
    assert "không kết luận được" in body["conclusion"]


async def test_official_channel_covers_every_topic_and_says_it_is_not_reviewed() -> None:
    data = json.loads((DATA_DIR / "procedures.vn.json").read_text(encoding="utf-8"))
    for topic in data["topics"]:
        assert topic["id"] in connect.official_channel.__doc__
        body = await reply("official_channel", {"topic": topic["id"]})
        assert body["reviewed"] is data["reviewed"]
        assert body["channels"] and body["steps"] == topic["safe_steps"] and len(body["never"]) == len(topic["never"])
        assert all(channel["checked_at"] and channel["source_url"] for channel in body["channels"])
        assert "banks:" not in json.dumps(body)


async def test_unknown_topic_lists_the_valid_ones_without_echoing(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.DEBUG):
        result = await call("official_channel", {"topic": "Chú Bảy hỏi vay"})
    message = result.content[0].text
    assert result.is_error and "vneid" in message and "buu_chinh" in message
    assert "Chú Bảy" not in message + caplog.text


async def test_no_reply_ever_concludes_that_something_is_safe() -> None:
    replies = [
        await reply("check_message", {"text": text})
        for text in ("Tối nay mẹ nấu canh chua, con về ăn nhé", "Xem https://vietcombank.com.vn", SCAM)
    ]
    replies += [await reply("pause_advice"), await reply("video_call_checklist")]
    topics = json.loads((DATA_DIR / "procedures.vn.json").read_text(encoding="utf-8"))["topics"]
    replies += [await reply("official_channel", {"topic": topic["id"]}) for topic in topics]
    for body in replies:
        assert body["disclaimer"].startswith("Đây là trợ lý AI SafePause.")
        text = json.dumps(body, ensure_ascii=False).lower()
        # Dấu hiệu "Bảo chuyển tiền vào “tài khoản an toàn”" trích lời kẻ gian, không phải kết luận.
        assert "an toàn" not in text.replace("“tài khoản an toàn”", ""), body


@pytest.mark.parametrize("host", ["203.0.113.45", "vietcombank2468.com", "vietcombank.com.vn@xacminh.example"])
async def test_links_with_digits_or_at_sign_survive_masking(host: str) -> None:
    result = await reply("check_message", {"text": f"Vietcombank thông báo: xác minh tại http://{host}/login"})
    assert result["level"] in ("high", "critical")
    assert host not in json.dumps(result)


@pytest.mark.parametrize("arguments", [{"message": "bí mật của tôi"}, {"text": ["bí mật của tôi"]}])
async def test_wrong_arguments_do_not_echo(arguments: dict[str, Any], caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.DEBUG):
        result = await call("check_message", arguments)
    assert result.is_error and "bí mật" not in result.model_dump_json() + caplog.text
