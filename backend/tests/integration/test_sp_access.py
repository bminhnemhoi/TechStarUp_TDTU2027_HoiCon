"""Ai gọi được gì ở `/v2` (spec 060 mục 6, 8). Đọc OpenAPI nên route mới quên khai báo sẽ làm test đỏ.

Tính chất chính: thứ "của người khác" và thứ "không tồn tại" cho CÙNG mã và CÙNG thân; người thường không biết có trang
quản trị; lệnh ghi từ trang lạ bị từ chối."""

import re
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

import pytest
from sp_support import Browser, SpWorld
from sqlalchemy import select

from hoicon.api.main import app
from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpCircleMember

pytestmark = pytest.mark.integration

ROUTES = sorted(
    (method.upper(), path)
    for path, methods in app.openapi()["paths"].items()
    if path.startswith("/v2/")
    for method in methods
)
# Khách gọi được. Còn lại phải là 401, hoặc 404 với `/v2/admin`.
PUBLIC = {
    ("POST", "/v2/checks"),
    ("GET", "/v2/checks/{check_id}"),
    ("DELETE", "/v2/checks/{check_id}"),
    ("POST", "/v2/checks/{check_id}/feedback"),
    ("POST", "/v2/alerts"),
    ("GET", "/v2/alerts/{alert_id}"),
    ("GET", "/v2/shared/{token}"),
    ("POST", "/v2/shared/{token}/reply"),
    ("POST", "/v2/auth/register"),
    ("POST", "/v2/auth/login"),
    ("POST", "/v2/auth/app-token"),  # spec 062: app Android đăng nhập lấy token
    ("POST", "/v2/auth/logout"),
    ("GET", "/v2/invites/{code}"),
    ("GET", "/v2/push/key"),
    ("GET", "/v2/golden/banks"),
    ("GET", "/v2/drills"),
    ("POST", "/v2/drills/runs"),
    ("POST", "/v2/drills/runs/{run_id}/messages"),
    ("POST", "/v2/drills/runs/{run_id}/finish"),
    ("POST", "/v2/reports"),
    ("POST", "/v2/leads"),
    ("GET", "/v2/stats/public"),
    ("GET", "/v2/plans"),
}


@dataclass(frozen=True)
class Cell:
    """Một route có id: thử với tài nguyên của người khác và với id không có thật."""

    method: str
    template: str
    body: dict[str, Any] | None = None
    guest: bool = False  # chủ là khách, nhận ra bằng cookie thiết bị


CELLS = [
    Cell("GET", "/v2/checks/{check_id}", guest=True),
    Cell("POST", "/v2/checks/{check_id}/feedback", {"correct": False}, guest=True),
    Cell("DELETE", "/v2/checks/{check_id}", guest=True),
    Cell("GET", "/v2/alerts/{alert_id}", guest=True),
    Cell("POST", "/v2/alerts/{alert_id}/seen"),
    Cell("POST", "/v2/alerts/{alert_id}/reply", {"decision": "ok"}),
    Cell("PATCH", "/v2/circle/members/{member_id}", {"can_receive": False}),
    Cell("DELETE", "/v2/circle/members/{member_id}"),
    Cell("PATCH", "/v2/pause/events/{event_id}", {"outcome": "called"}),
    Cell("PATCH", "/v2/golden/incidents/{incident_id}", {"status": "closed"}),
    Cell("POST", "/v2/golden/incidents/{incident_id}/report", {"story": ""}),
    Cell("POST", "/v2/drills/runs/{run_id}/messages", {"text": "Ai đấy?"}, guest=True),
    Cell("POST", "/v2/drills/runs/{run_id}/finish", guest=True),
    Cell("GET", "/v2/orders/{ref}"),
]
BY_TOKEN = {  # mã 256 bit chính là quyền; có test riêng ở test_sp_family
    ("GET", "/v2/shared/{token}"),
    ("POST", "/v2/shared/{token}/reply"),
    ("GET", "/v2/invites/{code}"),
    ("POST", "/v2/invites/{code}/accept"),
}


def fill(template: str, value: Any) -> str:
    return re.sub(r"\{\w+\}", str(value), template).removeprefix("/v2")


async def belongings(owner: Browser) -> dict[str, str]:
    """Một món của mỗi loại, thuộc về `owner` (tài khoản hoặc khách)."""
    check = await owner.check("Trúng thưởng xe máy, đóng phí hồ sơ 2 triệu để nhận")
    alert = (await owner.post("/alerts", {"kind": "check", "check_id": check["id"]})).json()
    run = (await owner.post("/drills/runs", {"scenario": "ma_otp"})).json()
    ids = {"check_id": check["id"], "alert_id": alert["id"], "run_id": run["id"]}
    if owner.email is None:
        return ids
    incident = {"happened_at": datetime.now(UTC).isoformat(), "method": "cash"}
    return ids | {
        "event_id": (await owner.post("/pause/events", {"source": "manual"})).json()["id"],
        "incident_id": (await owner.post("/golden/incidents", incident)).json()["id"],
        "ref": (await owner.post("/orders", {"plan": "family", "period": "month"})).json()["ref"],
    }


def test_every_v2_route_with_an_id_is_covered() -> None:
    with_id = {(method, path) for method, path in ROUTES if "{" in path and not path.startswith("/v2/admin")}
    assert with_id == {(cell.method, cell.template) for cell in CELLS} | BY_TOKEN
    assert set(ROUTES) >= PUBLIC


@pytest.mark.parametrize(("method", "path"), [route for route in ROUTES if route not in PUBLIC])
async def test_private_routes_need_a_session(sp: SpWorld, method: str, path: str) -> None:
    response = await sp.browser().send(method, fill(path, uuid4()), {})
    if path.startswith("/v2/admin"):
        assert (response.status_code, response.json()["code"]) == (404, "not_found")
    else:
        assert (response.status_code, response.json()["code"]) == (401, "unauthorized")


async def test_admin_routes_look_missing_to_ordinary_users(sp: SpWorld) -> None:
    user, admin = await sp.user(), await sp.user(role="admin")
    missing = (await user.get("/khong-co-trang-nay")).json()
    for method, path in ROUTES:
        if path.startswith("/v2/admin"):
            response = await user.send(method, fill(path, uuid4()), {})
            assert (response.status_code, response.json()) == (404, missing), path
            if method == "GET" and "{" not in path:
                assert (await admin.get(path.removeprefix("/v2"))).status_code == 200, path


async def test_other_peoples_things_look_like_missing_things(sp: SpWorld) -> None:
    owner, guest, stranger, son = await sp.user(), sp.browser(), await sp.user(), await sp.user()
    await sp.link(owner, son)
    owned, by_guest = await belongings(owner), await belongings(guest)
    async with get_sessionmaker()() as session:
        mine = SpCircleMember.circle_id == owner.me["circle"]["id"]
        owned["member_id"] = str(await session.scalar(select(SpCircleMember.id).where(mine)))
    for cell in CELLS:
        name = re.search(r"\{(\w+)\}", cell.template).group(1)
        targets = [owned[name]] + ([by_guest[name]] if cell.guest else [])
        absent = "SPKHONGCO1" if name == "ref" else uuid4()
        for browser in [stranger] + ([sp.browser()] if cell.guest else []):
            nothing = await browser.send(cell.method, fill(cell.template, absent), cell.body)
            assert nothing.status_code == 404, cell
            for target in targets:
                found = await browser.send(cell.method, fill(cell.template, target), cell.body)
                assert (found.status_code, found.json()) == (404, nothing.json()), cell
    # Chủ vẫn dùng được, tức là 404 ở trên do quyền chứ không do dữ liệu thiếu.
    assert (await owner.get(f"/checks/{owned['check_id']}")).status_code == 200
    assert (await guest.get(f"/alerts/{by_guest['alert_id']}")).status_code == 200
    assert (await guest.post(f"/drills/runs/{by_guest['run_id']}/finish")).status_code == 200
    # Người trong vòng tin cậy đọc được lời nhắn, nhưng không đọc được lượt kiểm gốc.
    assert (await son.get(f"/alerts/{owned['alert_id']}")).status_code == 200
    assert (await son.get(f"/checks/{owned['check_id']}")).status_code == 404


async def test_writes_with_our_cookie_must_come_from_our_page(sp: SpWorld) -> None:
    user, guest = await sp.user(), sp.browser()
    await guest.check("xin chào")  # nhận cookie thiết bị
    evil = {"Origin": "https://evil.example"}
    for browser in (user, guest):
        for method, path, body in (
            ("POST", "/checks", {"kind": "text", "text": "x"}),
            ("POST", "/alerts", {"kind": "help"}),
            ("DELETE", "/me", {"password": "x"}),
            ("PATCH", "/me", {"large_text": True}),
        ):
            response = await browser.send(method, path, body, evil)
            assert (response.status_code, response.json()["code"]) == (403, "bad_origin"), path
    for path in ("/auth/login", "/auth/register", "/leads"):  # kể cả khi chưa có cookie nào
        body = {
            "email": "sp-x@example.com", "password": "mat-khau-thu-123", "display_name": "X", "accept_terms": True,
            "ai_processing": False, "org": "Tổ chức", "contact_name": "Người", "segment": "other", "message": "x",
            "accept": True,
        }  # fmt: skip
        assert (await sp.browser().send("POST", path, body, evil)).json()["code"] == "bad_origin"
    same_site = {"Origin": "", "Sec-Fetch-Site": "same-origin"}
    assert (await user.send("PATCH", "/me", {"large_text": True}, same_site)).status_code == 200
