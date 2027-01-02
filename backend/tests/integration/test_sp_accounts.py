"""Tài khoản SafePause (spec 060 mục 6, 8): đăng ký, khóa sau 8 lần sai, đồng ý, xuất và xóa toàn bộ."""

from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import pytest
from sp_support import PASSWORD, SpWorld
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError

from hoicon.db.session import get_engine, get_sessionmaker
from hoicon.safepause.models import SpAudit, SpBase, SpConsent, SpSession, SpUser
from hoicon.safepause.services import accounts, consents

pytestmark = pytest.mark.integration


def signup(email: str) -> dict[str, Any]:
    body = {"email": email, "password": PASSWORD, "display_name": "Bác Mẫu", "accept_terms": True}
    return body | {"ai_processing": True}


async def test_register_login_logout(sp: SpWorld) -> None:
    browser = sp.browser()
    email = "sp-Dang.Ky@Example.com"
    sp.emails.add(email.lower())
    made = await browser.post("/auth/register", signup(f"  {email} "))
    assert made.status_code == 201
    me = made.json()
    assert me["email"] == email.lower() and me["role"] == "user" and me["plan"] == "free"
    assert me["consents"] == {  # tự báo người thân: tắt cho tới khi chính người dùng chọn (spec 062)
        "ai_processing": True,
        "history": True,
        "push": False,
        "alert_risk": False,
        "alert_open": False,
        "alert_call": False,
        "listen_calls": False,
        "listen_all": False,
    }
    assert me["circle"]["members"] == [] and me["unread_alerts"] == 0
    cookie = made.headers["set-cookie"]
    assert "sp_session=" in cookie and "HttpOnly" in cookie and "SameSite=lax" in cookie and "Path=/" in cookie

    token = browser.http.cookies["sp_session"]
    async with get_sessionmaker()() as session:
        user = await session.scalar(select(SpUser).where(SpUser.email == email.lower()))
        stored = await session.scalar(select(SpSession.token_hash).where(SpSession.user_id == user.id))
    assert token not in stored and user.password_hash.startswith("scrypt$15$8$") and PASSWORD not in user.password_hash

    taken = await sp.browser().post("/auth/register", signup(email))
    assert (taken.status_code, taken.json()["code"]) == (409, "email_taken")
    assert (await browser.post("/auth/logout")).status_code == 204
    browser.http.cookies.set("sp_session", token, domain="safepause.test")
    assert (await browser.get("/me")).status_code == 401  # token cũ hết dùng được, không chỉ xóa cookie
    assert (await browser.post("/auth/login", {"email": email, "password": PASSWORD})).status_code == 200
    assert (await browser.get("/me")).json()["id"] == me["id"]


async def test_phone_app_signs_in_with_a_bearer_token(sp: SpWorld) -> None:
    """Spec 062: app Android nhận token trong thân, gửi lại bằng Bearer; không cookie, không cần Origin."""
    web = await sp.user()
    app = sp.browser()
    no_origin = {"origin": "", "sec-fetch-site": ""}
    wrong = await app.post("/auth/app-token", {"email": web.email, "password": "sai-mat-khau-1"}, no_origin)
    assert (wrong.status_code, wrong.json()["code"]) == (401, "bad_credentials")
    made = await app.post("/auth/app-token", {"email": web.email, "password": PASSWORD}, no_origin)
    assert made.status_code == 200 and "set-cookie" not in made.headers
    token, me = made.json()["token"], made.json()["me"]
    assert me["id"] == web.me["id"] and me["consents"]["alert_risk"] is False

    bearer = {"authorization": f"Bearer {token}"} | no_origin
    got = await app.http.get("/v2/me", headers=bearer)
    assert got.status_code == 200 and got.json()["id"] == me["id"]
    sent = await app.http.post("/v2/alerts", json={"kind": "pause", "message": "Thử"}, headers=bearer)
    assert sent.status_code == 201, sent.text  # lệnh ghi bằng Bearer không bị chặn vì thiếu Origin
    auto = await app.http.post("/v2/alerts", json={"kind": "pause", "auto": "risk"}, headers=bearer)
    assert (auto.status_code, auto.json()["code"]) == (403, "no_consent")  # máy chủ vẫn đọc sổ đồng ý
    call = {"kind": "help", "auto": "call", "message": "Mình đang nghe máy số lạ …123"}
    assert (await app.http.post("/v2/alerts", json=call, headers=bearer)).status_code == 403  # alert_call riêng

    # app Android ghi đồng ý nghe cuộc gọi và mức báo vào sổ (chỉ ghi thêm), không đụng alert_open của nút dừng web
    choices = {"listen_calls": True, "alert_risk": True, "alert_call": True}
    patched = await app.http.patch("/v2/me", json={"consents": choices}, headers=bearer)
    assert patched.status_code == 200, patched.text
    assert patched.json()["consents"] | choices == patched.json()["consents"]
    assert patched.json()["consents"]["alert_open"] is False and patched.json()["consents"]["listen_all"] is False
    assert (await app.http.post("/v2/alerts", json=call, headers=bearer)).status_code == 201
    risk = await app.http.post(
        "/v2/alerts", json={"kind": "pause", "auto": "risk", "message": "«chuyển tiền»"}, headers=bearer
    )
    assert risk.status_code == 201
    shown = (await app.http.get(f"/v2/alerts/{risk.json()['id']}", headers=bearer)).json()
    assert shown["level"] == "high"  # luật trên máy đã thấy nhiều dấu hiệu, không hiện "Chưa đủ để kết luận"
    async with get_sessionmaker()() as session:
        rows = await session.execute(
            select(SpConsent.purpose, SpConsent.version).where(SpConsent.user_id == UUID(me["id"]))
        )
        versions = dict(rows.tuples().all())
        assert versions["alert_risk"] == versions["alert_call"] == consents.VERSION
        assert versions["listen_calls"] == "2026-12-21c"  # đúng văn bản app đã hiện (Store.LISTEN_TEXT_VERSION)

    assert (await app.http.post("/v2/auth/logout", headers=bearer)).status_code == 204
    assert (await app.http.get("/v2/me", headers=bearer)).status_code == 401
    # phiên chết mà coi là khách thì app nói "đã gửi lời nhắn" trong khi không ai nhận
    dead = await app.http.post("/v2/alerts", json={"kind": "pause", "message": "Thử"}, headers=bearer)
    assert (dead.status_code, dead.json()["code"]) == (401, "unauthorized")
    long = await app.http.post("/v2/alerts", json={"kind": "pause"}, headers={"authorization": "Bearer " + "x" * 101})
    assert long.status_code == 401
    assert (await app.http.get("/v2/me", headers={"authorization": "Bearer khong-hop-le"})).status_code == 401
    assert (await web.get("/me")).status_code == 200  # phiên trình duyệt không bị ảnh hưởng


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"password": "ngan"}, "password"),
        ({"email": "khong-phai-email"}, "email"),
        ({"accept_terms": False}, "accept_terms"),
        ({"display_name": "   "}, "display_name"),
        ({"display_name": "x" * 41}, "display_name"),
    ],
)
async def test_bad_sign_up(sp: SpWorld, changes: dict[str, Any], field: str) -> None:
    response = await sp.browser().post("/auth/register", signup("sp-sai@example.com") | changes)
    assert response.status_code == 422 and response.json()["fields"] == [field]


async def test_wrong_password_and_unknown_email_look_the_same_then_lock(sp: SpWorld) -> None:
    user = await sp.user()
    login = {"email": user.email, "password": "mat-khau-sai-roi"}
    ghost = await sp.browser().post("/auth/login", login | {"email": "sp-ma@example.com"})
    wrong = await sp.browser().post("/auth/login", login)
    assert wrong.status_code == ghost.status_code == 401 and wrong.json() == ghost.json()
    for _ in range(7):
        assert (await sp.browser().post("/auth/login", login)).status_code == 401
    right = login | {"password": PASSWORD}
    locked = await sp.browser().post("/auth/login", right)
    assert (locked.status_code, locked.json()["code"]) == (429, "locked")  # lần thứ 9: đúng mật khẩu cũng phải đợi
    assert 0 < int(locked.headers["retry-after"]) <= 900
    assert (await sp.browser("198.51.100.77").post("/auth/login", right)).status_code == 200  # nơi khác vẫn vào được


async def test_password_change_signs_out_other_devices(sp: SpWorld) -> None:
    user, phone = await sp.user(), sp.browser()
    await phone.post("/auth/login", {"email": user.email, "password": PASSWORD})
    new = "mat-khau-moi-456"
    assert (await user.post("/auth/password", {"current": "sai", "new": new})).status_code == 401
    assert (await user.post("/auth/password", {"current": PASSWORD, "new": new})).status_code == 204
    assert (await user.get("/me")).status_code == 200
    assert (await phone.get("/me")).status_code == 401
    assert (await phone.post("/auth/login", {"email": user.email, "password": PASSWORD})).status_code == 401
    assert (await phone.post("/auth/login", {"email": user.email, "password": new})).status_code == 200


async def test_expired_session_is_refused(sp: SpWorld) -> None:
    user = await sp.user()
    async with get_sessionmaker().begin() as session:
        row = await session.scalar(select(SpSession).where(SpSession.user_id == user.me["id"]))
        row.expires_at = datetime.now(UTC)
    assert (await user.get("/me")).status_code == 401


async def test_settings_and_append_only_consents(sp: SpWorld) -> None:
    user = await sp.user()
    changed = await user.patch("/me", {"display_name": "Bà 0900000006", "large_text": True, "role": "admin"})
    assert changed.json()["display_name"] == "Bà [SĐT ***006]" and changed.json()["large_text"] is True
    assert changed.json()["role"] == "user"  # trường lạ bị bỏ qua, không tự nâng quyền được
    await user.patch("/me", {"consents": {"ai_processing": False}})
    await user.patch("/me", {"consents": {"ai_processing": False}})
    async with get_sessionmaker()() as session:
        rows = await session.scalars(
            select(SpConsent.granted)
            .where(SpConsent.user_id == user.me["id"], SpConsent.purpose == "ai_processing")
            .order_by(SpConsent.recorded_at)
        )
        assert list(rows) == [True, False]
    for statement in ("UPDATE sp_consents SET granted = true", "DELETE FROM sp_consents"):
        with pytest.raises(DBAPIError, match="sp_consents"):
            async with get_engine().begin() as connection:
                await connection.execute(text(f"{statement} WHERE user_id = :id"), {"id": user.me["id"]})


async def furnish(sp: SpWorld) -> Any:
    """Một tài khoản có dữ liệu ở mọi bảng của mình."""
    user, friend = await sp.user("Chủ"), await sp.user("Bạn")
    await sp.link(user, friend)
    check = await user.check("Trúng thưởng, đóng phí hồ sơ 2 triệu")
    await user.post("/alerts", {"kind": "check", "check_id": check["id"]})
    hers = (await friend.post("/alerts", {"kind": "help"})).json()
    await user.post(f"/alerts/{hers['id']}/reply", {"decision": "call_me"})
    await user.post("/pause/events", {"source": "manual"})
    await user.post("/golden/incidents", {"happened_at": datetime.now(UTC).isoformat(), "method": "cash"})
    await user.post("/drills/runs", {"scenario": "ma_otp"})
    await user.post("/reports", {"kind": "domain", "domain": sp.domain()})
    await user.post("/orders", {"plan": "family", "period": "year"})
    lead = {"org": "Tổ chức", "contact_name": "Người", "email": user.email, "segment": "school", "message": "Hỏi"}
    await user.post("/leads", lead | {"accept": True})
    from hoicon.safepause.models import SpPushSub

    async with get_sessionmaker().begin() as session:
        session.add(
            SpPushSub(user_id=user.me["id"], endpoint=f"https://x/{user.email}", p256dh="a", auth="b", platform="x")
        )
    return user


async def test_export_has_every_table_and_no_secrets(sp: SpWorld) -> None:
    user = await furnish(sp)
    response = await user.get("/me/export")
    assert "attachment" in response.headers["content-disposition"]
    data = response.json()
    lists = {name: rows for name, rows in data.items() if isinstance(rows, list)}
    assert all(lists.values()), {name for name, rows in lists.items() if not rows}
    assert len(lists) == len(accounts.owned_tables() - {"sp_users"}) + 2  # + sổ đồng ý và tổ chức (không có cột chủ)
    keys = {key for rows in lists.values() for row in rows for key in row} | set(data["account"])
    assert not keys & accounts._SECRET_COLUMNS
    assert data["account"]["email"] == user.email


async def test_delete_account_leaves_only_the_audit_line(sp: SpWorld) -> None:
    user = await furnish(sp)
    assert (await user.delete("/me", {"password": "sai-mat-khau"})).status_code == 401
    assert (await user.get("/me")).status_code == 200
    assert (await user.delete("/me", {"password": PASSWORD})).status_code == 204
    assert (await user.get("/me")).status_code == 401
    columns = ("user_id", "owner_id", "from_user", "responder_user")
    async with get_sessionmaker()() as session:
        for model in [*SpBase.__subclasses__(), SpConsent]:
            for name in columns:
                if name in model.__table__.columns:
                    mine = model.__table__.columns[name] == user.me["id"]
                    assert await session.scalar(select(func.count()).where(mine)) == 0, model.__tablename__
        assert await session.get(SpUser, user.me["id"]) is None
        audit = list(await session.scalars(select(SpAudit).where(SpAudit.actor_id == user.me["id"])))
    assert [(row.action, row.detail) for row in audit] == [("account.delete", {})]


async def test_blocked_account(sp: SpWorld) -> None:
    admin, user = await sp.user(role="admin"), await sp.user()
    assert (await admin.patch(f"/admin/users/{user.me['id']}", {"status": "blocked"})).status_code == 200
    assert (await user.get("/me")).status_code == 401  # phiên đang mở bị cắt ngay
    again = await user.post("/auth/login", {"email": user.email, "password": PASSWORD})
    assert (again.status_code, again.json()["code"]) == (403, "blocked")
