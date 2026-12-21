"""Tố giác, giữ chỗ, tổ chức, quản trị, và các lệnh vận hành (nạp tên miền, dọn quá hạn, cấp quyền) của spec 060."""

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from sp_support import SpWorld, h1
from sqlalchemy import func, select, update

from hoicon.db.session import get_engine, get_sessionmaker
from hoicon.ops import make_admin
from hoicon.ops.threat_domains import ImportRefusedError, import_domains, load_official, parse
from hoicon.safepause.models import (
    OfficialDomain,
    SpAlert,
    SpAudit,
    SpCheck,
    SpDrillRun,
    SpInvite,
    SpPauseEvent,
    SpSession,
    ThreatDomain,
)
from hoicon.safepause.services.cleanup import purge

pytestmark = pytest.mark.integration


async def test_reported_domain_blocks_only_after_approval(sp: SpWorld) -> None:
    admin, guest, name = await sp.user(role="admin"), sp.browser(), sp.domain()
    link = {"kind": "link", "links": [f"https://{name}/nhan-qua"]}
    for _ in range(2):
        body = {"kind": "domain", "domain": f"https://www.{name}/x?sdt=0900000009", "note": "gọi 0900000009"}
        assert (await guest.post("/reports", body)).status_code == 201
    assert (await guest.check(**link))["level"] != "critical"
    queue = [item for item in (await admin.get("/admin/reports")).json()["items"] if item["domain"] == name]
    assert len(queue) == 1 and queue[0]["note"] == "gọi [SĐT ***009]"  # báo hai lần vẫn một phiếu
    path = f"/admin/reports/{queue[0]['id']}"
    assert (await admin.patch(path, {"status": "approved"})).json()["status"] == "approved"
    blocked = await guest.check(**link)
    assert blocked["level"] == "critical" and "Người dùng SafePause báo" in blocked["sources"][0]["name"]
    await admin.patch(path, {"status": "rejected"})
    assert (await guest.check(**link))["level"] != "critical"


@pytest.mark.parametrize(
    ("body", "code"),
    [
        ({"kind": "domain", "domain": "https://facebook.com/abc"}, "invalid"),
        ({"kind": "domain", "domain": "github.io"}, "invalid"),
        ({"kind": "domain", "domain": "không phải link"}, "invalid"),
        ({"kind": "domain", "domain": "https://vietcombank.com.vn"}, "official_domain"),
        ({"kind": "domain"}, "invalid"),
        ({"kind": "phone"}, "invalid"),
        ({"kind": "phone", "h1": "0900000010", "last3": "010"}, "invalid"),
    ],
)
async def test_reports_that_would_hurt_innocent_sites_are_refused(sp: SpWorld, body: dict[str, Any], code: str) -> None:
    response = await sp.browser().post("/reports", body)
    assert (response.status_code, response.json()["code"]) == (422, code)


async def test_orders_are_reservations_without_payment(sp: SpWorld) -> None:
    user, admin = await sp.user(), await sp.user(role="admin")
    order = (await user.post("/orders", {"plan": "family", "period": "year"})).json()
    assert (order["price_vnd"], order["status"], order["payment"]) == (490_000, "reserved", None)
    assert (await user.post("/orders", {"plan": "family", "period": "year"})).json()["ref"] == order["ref"]
    month = (await user.post("/orders", {"plan": "family", "period": "month"})).json()
    assert month["price_vnd"] == 49_000 and month["ref"] != order["ref"]
    assert (await user.get(f"/orders/{order['ref'].lower()}")).json() == order
    row = next(o for o in (await admin.get("/admin/orders")).json()["items"] if o["ref_code"] == order["ref"])
    assert row["email"] == user.email
    changed = await admin.patch(f"/admin/orders/{row['id']}", {"status": "cancelled"})
    assert changed.json()["status"] == "cancelled"
    plans = (await sp.browser().get("/plans")).json()
    assert [(p["id"], p["price_month_vnd"]) for p in plans["items"]] == [("free", 0), ("family", 49_000)]


async def test_leads(sp: SpWorld) -> None:
    admin = await sp.user(role="admin")
    body = {"org": "Trường Mẫu", "contact_name": "Cô Mẫu", "email": "SP-Lead@example.com", "segment": "school"}
    body |= {"message": "Liên hệ 0900000011 nhé", "accept": True}
    assert (await sp.browser().post("/leads", body | {"accept": False})).status_code == 422
    assert (await sp.browser().post("/leads", body)).status_code == 201
    lead = next(x for x in (await admin.get("/admin/leads")).json()["items"] if x["email"] == "sp-lead@example.com")
    assert lead["message"] == "Liên hệ [SĐT ***011] nhé" and lead["status"] == "new"
    await admin.patch(f"/admin/leads/{lead['id']}", {"status": "contacted"})
    assert (await admin.get(f"/admin/leads/{lead['id']}")).json()["status"] == "contacted"


async def test_admin_changes_are_audited(sp: SpWorld) -> None:
    admin, user = await sp.user(role="admin"), await sp.user("Người Được Tìm")
    found = (await admin.get(f"/admin/users?q={user.email[:12].upper()}")).json()
    assert [row["id"] for row in found["items"]] == [user.me["id"]] and found["page_size"] == 50
    assert "password_hash" not in found["items"][0]
    path = f"/admin/users/{user.me['id']}"
    assert (await admin.patch(path, {"plan": "family"})).json()["plan"] == "family"
    assert (await user.get("/me")).json()["plan"] == "family"
    own = await admin.patch(f"/admin/users/{admin.me['id']}", {"role": "user"})
    assert (own.status_code, own.json()["code"]) == (409, "own_account")
    (entry,) = [
        row for row in (await admin.get("/admin/audit")).json()["items"] if row["target"].endswith(user.me["id"])
    ]
    assert entry["actor_id"] == admin.me["id"] and entry["detail"] == {
        "from": {"plan": "free"},
        "to": {"plan": "family"},
    }


async def test_admin_sees_text_only_when_the_user_reported_it(sp: SpWorld) -> None:
    admin, user = await sp.user(role="admin"), await sp.user()
    silent, reported = await user.check("Tin thứ nhất của tôi"), await user.check("Tin thứ hai của tôi")
    await user.post(f"/checks/{reported['id']}/feedback", {"correct": False})
    rows = {row["id"]: row for row in (await admin.get("/admin/checks")).json()["items"]}
    assert rows[silent["id"]]["excerpt"] is None and rows[reported["id"]]["excerpt"] == "Tin thứ hai của tôi"
    assert not {"user_id", "email", "device_hash"} & set(rows[silent["id"]])


async def test_overview_and_public_stats(sp: SpWorld) -> None:
    admin = await sp.user(role="admin")
    await sp.listed()
    await admin.check("xin chào")
    overview = (await admin.get("/admin/overview")).json()
    assert overview["users"] >= 1 and overview["checks_day"] >= 1 and overview["latency_ms"]["p50"] >= 0
    stats = (await sp.browser().get("/stats/public")).json()
    assert stats["threat_domains"] >= 1 and stats["official_domains"] >= 100 and stats["checks"] >= 1
    sources = (await admin.get("/admin/data-sources")).json()
    assert sources["official"]["count"] == stats["official_domains"]
    assert any(item["source"] == "chong_lua_dao" and item["active"] for item in sources["threat_sources"])


async def test_make_admin(sp: SpWorld, capsys: pytest.CaptureFixture[str]) -> None:
    user = await sp.user()
    assert await make_admin.run("sp-khong-co@example.com") == 2
    assert await make_admin.run(f" {user.email.upper()} ") == 0
    assert (await user.get("/me")).json()["role"] == "admin"
    assert user.email not in capsys.readouterr().out
    async with get_sessionmaker()() as session:
        query = select(SpAudit.action).where(SpAudit.target == f"user:{user.me['id']}")
        assert list(await session.scalars(query)) == ["admin.grant"]


# --- Nạp tên miền ----------------------------------------------------------------------------------------------------


def test_parse_drops_shared_official_and_broken_lines() -> None:
    lines = [
        "# ghi chú",
        "",
        "lua-dao.top",
        "https://www.Lua-Dao.top/x",
        "http://a.weebly.com/dang-nhap",
        "facebook.com",
    ]
    lines += ["github.io", "dangnhap.vietcombank.com.vn", "10.0.0.1", "khong hop le", "nhà-quà.top"]
    domains, skipped = parse(lines, {"vietcombank.com.vn"})
    assert domains == {"lua-dao.top", "a.weebly.com", "nhà-quà.top".encode("idna").decode()}
    assert skipped["thuộc sổ chính thức"] == 1 and skipped["dùng chung hoặc sai định dạng"] == 4


async def test_import_is_repeatable_retires_missing_rows_and_refuses_stubs(sp: SpWorld) -> None:
    source = "sp_test_nguon"
    names = [sp.domain() for _ in range(5)]
    first = await import_domains(get_engine(), source, set(names))
    again = await import_domains(get_engine(), source, set(names))
    assert (first["added"], again["added"], again["deactivated"]) == (5, 0, 0)
    assert (await import_domains(get_engine(), source, set(names[:4])))["deactivated"] == 1
    with pytest.raises(ImportRefusedError, match="tải dở"):
        await import_domains(get_engine(), source, {names[0]})
    with pytest.raises(ImportRefusedError):
        await import_domains(get_engine(), source, set())
    assert (await import_domains(get_engine(), source, {names[4]}, force=True))["deactivated"] == 4
    async with get_sessionmaker()() as session:
        active = select(ThreatDomain.domain).where(ThreatDomain.source == source, ThreatDomain.active.is_(True))
        assert list(await session.scalars(active)) == [names[4]]


async def test_official_register_mirrors_the_file(sp: SpWorld, tmp_path: Path) -> None:
    async def count() -> int:
        async with get_sessionmaker()() as session:
            return await session.scalar(select(func.count()).select_from(OfficialDomain)) or 0

    loaded = await load_official(get_sessionmaker())
    assert await count() == loaded >= 100
    small = tmp_path / "so.json"
    row = {"domain": "vietcombank.com.vn", "org": "VCB", "kind": "bank", "source_url": "https://x"}
    small.write_text(json.dumps({"domains": [row | {"checked_at": "2026-12-21"}]}), encoding="utf-8")
    try:
        assert await load_official(get_sessionmaker(), small) == 1 == await count()
    finally:
        await load_official(get_sessionmaker())
    assert await count() == loaded


# --- Hạn lưu ---------------------------------------------------------------------------------------------------------


async def test_retention_removes_only_expired_rows(sp: SpWorld) -> None:
    user, guest = await sp.user(), sp.browser()
    now = datetime.now(UTC)
    old, fresh = await user.check("tin cũ"), await user.check("tin mới")
    alert = (await user.post("/alerts", {"kind": "help"})).json()
    await user.post("/circle/invites")
    pause = (await user.post("/pause/events", {"source": "manual"})).json()
    drill = (await guest.post("/drills/runs", {"scenario": "ma_otp"})).json()
    async with get_sessionmaker().begin() as session:
        for model, row_id, values in (
            (SpCheck, old["id"], {"expires_at": now - timedelta(seconds=1)}),
            (SpAlert, alert["id"], {"expires_at": now - timedelta(days=31)}),
            (SpPauseEvent, pause["id"], {"created_at": now - timedelta(days=366)}),
            (SpDrillRun, drill["id"], {"created_at": now - timedelta(days=2)}),
        ):
            await session.execute(update(model).where(model.id == row_id).values(**values))
        mine = SpInvite.circle_id == user.me["circle"]["id"]
        await session.execute(update(SpInvite).where(mine).values(expires_at=now - timedelta(days=1)))
    planned = await purge(get_sessionmaker(), now=now, dry_run=True)
    tables = ("sp_checks", "sp_alerts", "sp_invites", "sp_pause_events", "sp_drill_runs")
    assert all(planned[name] >= 1 for name in tables), planned
    assert (await user.get(f"/alerts/{alert['id']}")).status_code == 200  # chạy thử thì chưa xóa gì
    assert await purge(get_sessionmaker(), now=now) == planned
    assert not any((await purge(get_sessionmaker(), now=now)).values())
    assert (await user.get(f"/checks/{fresh['id']}")).status_code == 200
    async with get_sessionmaker()() as session:
        assert await session.scalar(select(SpSession.id).where(SpSession.user_id == user.me["id"])) is not None


async def test_values_are_hashed_before_they_reach_the_database(sp: SpWorld) -> None:
    admin, user = await sp.user(role="admin"), await sp.user()
    ref = {"h1": h1("hoicon:acct:v1:1903000111333"), "last3": "333"}
    await user.post("/reports", {"kind": "account", **ref})
    queue = (await admin.get("/admin/reports")).json()["items"]
    report = next(item for item in queue if item["value_hint"] == "333")
    assert ref["h1"] not in str(report) and report["kind"] == "account"
