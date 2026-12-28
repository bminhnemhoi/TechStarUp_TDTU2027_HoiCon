"""SC-8 (spec 060): số điện thoại, số tài khoản, căn cước, OTP và email thô không có trong log, DB hay lời gọi Claude,
kể cả khi trình duyệt quên che. Quét MỌI bảng `sp_*` nên bảng mới tự được kiểm."""

import logging
import re
from datetime import UTC, datetime
from typing import Any

import pytest
from sp_support import FakeClaude, SpWorld, judged
from sqlalchemy import text

from hoicon.db.base import Base
from hoicon.db.session import get_engine, get_sessionmaker
from hoicon.ops.privacy_report import DATA_MAP

pytestmark = pytest.mark.integration

PHONE, ACCOUNT, CARD, OTP, MAIL = "0900000012", "1903000111444", "001190012345", "482913", "nguoi.la@example.com"
RAW = (PHONE, ACCOUNT, CARD, OTP, MAIL)
DIRTY = f"Gọi {PHONE}, chuyển vào STK {ACCOUNT}, CCCD {CARD}, mã OTP là {OTP}, gửi {MAIL} nhé công an đang chờ"


async def everything_written() -> str:
    """Toàn bộ nội dung các bảng `sp_*` và `threat_domains` nguồn cộng đồng, dạng chữ."""
    names = [name for name in Base.metadata.tables if name.startswith("sp_")]
    out = []
    async with get_engine().connect() as connection:
        for name in names:
            rows = await connection.execute(text(f"SELECT to_jsonb(t)::text FROM {name} t"))  # noqa: S608
            out += [f"{name}: {row}" for row in rows.scalars()]
    return "\n".join(out)


async def test_nothing_raw_is_stored_logged_or_sent(sp: SpWorld, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)

    def answer(request: dict[str, Any]) -> Any:
        fields = request["output_format"].model_fields
        if "level" in fields:
            return judged("critical", f"Tin này bảo gọi {PHONE} để lừa tiền của bạn.")
        return request["output_format"](**{next(iter(fields)): f"Họ bảo tôi gọi {PHONE} và chuyển tiền ngay lúc đó."})

    sp.claude = FakeClaude(answer)
    user, guest, son = await sp.user(f"Bà {PHONE}"), sp.browser(), await sp.user()
    await sp.link(user, son, f"Con {PHONE}")
    for browser in (user, guest):
        result = await browser.check(DIRTY)
        assert not any(value in str(result) for value in RAW)
        await browser.post(f"/checks/{result['id']}/feedback", {"correct": False, "note": DIRTY})
        alert = (await browser.post("/alerts", {"kind": "check", "check_id": result["id"], "message": DIRTY})).json()
        link = f"/shared/{alert['share_url'].removeprefix('/x/')}"
        await sp.browser().post(f"{link}/reply", {"decision": "scam", "responder_label": PHONE, "note": DIRTY})
        run = (await browser.post("/drills/runs", {"scenario": "ma_otp"})).json()
        await browser.post(f"/drills/runs/{run['id']}/messages", {"text": DIRTY})
        if browser is user:
            await browser.post(f"/drills/runs/{run['id']}/finish")
    incident = {"happened_at": datetime.now(UTC).isoformat(), "method": "card"}
    made = (await user.post("/golden/incidents", incident)).json()
    await user.post(f"/golden/incidents/{made['id']}/report", {"story": DIRTY})
    await user.post("/reports", {"kind": "domain", "domain": f"https://{sp.domain()}/?sdt={PHONE}", "note": DIRTY})
    lead = {"org": "Tổ chức", "contact_name": f"A {PHONE}", "email": "sp-l@example.com", "segment": "other"}
    await guest.post("/leads", lead | {"message": DIRTY, "accept": True})

    written, logged, sent = await everything_written(), caplog.text, "\n".join(sp.claude.sent)
    assert len(sp.claude.sent) >= 5 and "[SĐT ***012]" in written
    for value in RAW:
        assert value not in written, value
        assert value not in logged, value
        assert value not in sent, value
    # Email tài khoản chỉ nằm ở `sp_users`; token, cookie và mật khẩu không nằm ở đâu cả.
    assert {line.split(":")[0] for line in written.splitlines() if user.email in line} == {"sp_users"}
    assert user.email not in logged and user.email not in sent
    for browser in (user, guest):
        for cookie in browser.http.cookies.jar:
            assert cookie.value not in written and cookie.value not in logged


async def test_no_long_digit_runs_anywhere_in_saved_text(sp: SpWorld) -> None:
    user = await sp.user()
    await user.check("Gọi +84 900 000 013 hoặc 0 9 0 0 0 0 0 0 1 4, stk 1903-0001-1155")
    (item,) = (await user.get("/checks")).json()["items"]
    assert item["excerpt"].count("***") == 3 and not re.search(r"\d[\d .-]{3,}\d", item["excerpt"])


def test_every_table_is_in_the_data_map() -> None:
    tables = {name for name in Base.metadata.tables if name.startswith("sp_")}
    assert tables | {"threat_domains", "official_domains"} <= set(DATA_MAP)


async def test_log_lines_for_failures_carry_no_content(sp: SpWorld, caplog: pytest.LogCaptureFixture) -> None:
    class Broken:
        def with_options(self, **_: Any) -> Any:
            return self

        @property
        def messages(self) -> Any:
            return self

        async def parse(self, **_: Any) -> Any:
            raise RuntimeError(f"nhà cung cấp lặp lại {DIRTY}")

    caplog.set_level(logging.DEBUG)
    sp.claude = Broken()  # type: ignore[assignment]
    result = await sp.browser().check(DIRTY)
    assert result["ai"] == {"used": False, "reason": "unavailable"}
    assert PHONE not in caplog.text and "RuntimeError" in caplog.text


async def test_a_broken_database_write_still_answers(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    """Không lưu được thì kết luận vẫn tới tay người hỏi, chỉ thiếu id để nhờ người thân bằng lượt đó."""
    from hoicon.safepause.services import checks

    class Down:
        def begin(self) -> Any:
            raise ConnectionError("mất DB")

    monkeypatch.setattr(checks, "get_sessionmaker", lambda: Down())
    result = await sp.browser().check("Công an yêu cầu chuyển tiền vào tài khoản an toàn")
    assert result["level"] == "critical" and result["id"] is None
    assert get_sessionmaker() is not None
