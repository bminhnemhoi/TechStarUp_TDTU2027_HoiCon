"""P2-23: con xin mã trên web, máy ba mẹ nhập một mã là vào vòng tin cậy và tự báo được, không cần email."""

import json
from collections.abc import AsyncIterator, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID

import pytest
from consent_support import SHA
from consent_support import purge_family as drop_family
from httpx import ASGITransport, AsyncClient, Response
from jsonschema import Draft202012Validator
from sp_support import ORIGIN, Browser, SpWorld
from sqlalchemy import delete, func, select, update

from hoicon.api import auth
from hoicon.api.main import app
from hoicon.api.routers import pairing
from hoicon.db.models import Consent, Device, DeviceHeartbeat, Family, Job, PairingCode
from hoicon.db.session import get_sessionmaker
from hoicon.ops import devices as ops_devices
from hoicon.safepause.models import SpSession, SpUser
from hoicon.safepause.services import accounts, push
from hoicon.services import coach_service, consent_gate
from hoicon.services.purge_service import purge_family

pytestmark = pytest.mark.integration
SCHEMA = Path(__file__).resolve().parents[3] / "docs" / "schemas" / "pair_response.v1.json"


@pytest.fixture(autouse=True)
def fresh_limits() -> Iterator[None]:
    pairing.reset_limits()
    yield
    pairing.reset_limits()


@pytest.fixture
async def families(sp: SpWorld) -> AsyncIterator[set[str]]:
    """Gia đình tạo ra trong test; dọn cả sổ đồng ý, job còn chờ và tài khoản của máy (CASCADE)."""
    made: set[str] = set()
    yield made
    async with get_sessionmaker().begin() as session:
        await session.execute(delete(Job).where(Job.payload["family_id"].astext.in_(made)))
    for family in made:
        await drop_family(UUID(family))


async def redeem(code: str) -> Response:
    transport = ASGITransport(app=app, client=("203.0.113.90", 50000))
    body = {"code": code, "app_version": "0.4.1", "rules_version": "0.3.0", "platform": "android"}
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/v1/pair", json=body)


async def code_for(child: Browser, name: str = "Mẹ") -> str:
    response = await child.post("/circle/phone-codes", {"name": name})
    assert response.status_code == 201, response.text
    assert response.headers["cache-control"] == "no-store"
    return response.json()["code"]


async def paired(child: Browser, families: set[str], name: str = "Mẹ") -> dict[str, Any]:
    response = await redeem(await code_for(child, name))
    assert response.status_code == 200, response.text
    families.add(response.json()["family_id"])
    return response.json()


class Phone:
    """App Android: gửi cookie phiên như `AlertApi.kt`."""

    def __init__(self, token: str) -> None:
        self.headers = ORIGIN | {"Cookie": f"sp_session={token}"}

    async def send(self, method: str, path: str, body: Any = None) -> Response:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://safepause.test") as client:
            return await client.request(method, f"/v2{path}", json=body, headers=self.headers)


async def test_one_code_pairs_the_phone_and_lets_it_alert_the_child(sp: SpWorld, families: set[str]) -> None:
    child = await sp.user("Con Mẫu")
    data = await paired(child, families)
    assert [
        e.message for e in Draft202012Validator(json.loads(SCHEMA.read_text(encoding="utf-8"))).iter_errors(data)
    ] == []
    assert data["family_name"] == "Con Mẫu"
    phone = Phone(data["alert_session"])

    me = (await phone.send("GET", "/me")).json()
    assert me["display_name"] == "Mẹ"
    assert [(m["display_name"], m["can_receive"]) for m in me["circle"]["members"]] == [("Con Mẫu", True)]
    assert not any(me["consents"].values())  # ghép xong KHÔNG tự bật mục đích nào

    auto = {"kind": "pause", "auto": "risk", "message": "Hãy gọi lại cho mình nhé."}
    assert (await phone.send("POST", "/alerts", auto)).json()["code"] == "no_consent"
    assert (await phone.send("PATCH", "/me", {"consents": {"alert_risk": True}})).status_code == 200
    sent = await phone.send("POST", "/alerts", auto)
    assert sent.status_code == 201, sent.text

    inbox = (await child.get("/alerts")).json()["items"]
    assert [(a["from_name"], a["direction"]) for a in inbox] == [("Mẹ", "received")]
    members = (await child.get("/me")).json()["circle"]["members"]
    assert [(m["display_name"], m["is_phone"], m["can_receive"]) for m in members] == [("Mẹ", True, False)]


async def test_the_phone_never_reads_or_receives_what_the_child_sends(sp: SpWorld, families: set[str]) -> None:
    child = await sp.user("Con Mẫu")
    phone = Phone((await paired(child, families))["alert_session"])
    assert (await child.post("/alerts", {"kind": "help", "message": "Xem giúp mình"})).status_code == 201
    assert (await phone.send("GET", "/alerts")).json()["items"] == []


async def refresh(data: dict[str, Any], **changes: str) -> Response:
    body = {k: data[k] for k in ("device_id", "refresh_token", "alert_session")} | changes
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        return await client.post("/v1/auth/refresh", json=body)


def sessions_of(data: dict[str, Any]) -> Any:
    return SpSession.user_id.in_(select(SpUser.id).where(SpUser.family_id == UUID(data["family_id"])))


async def test_refresh_keeps_an_old_phone_alerting_past_thirty_days(sp: SpWorld, families: set[str]) -> None:
    data = await paired(await sp.user("Con Mẫu"), families)
    async with get_sessionmaker().begin() as session:  # phiên sắp chết: còn một phút
        await session.execute(
            update(SpSession).where(sessions_of(data)).values(expires_at=func.now() + timedelta(minutes=1))
        )

    response = await refresh(data)
    assert response.status_code == 200, response.text
    schema = json.loads(SCHEMA.with_name("auth_refresh.v1.json").read_text(encoding="utf-8"))
    assert [e.message for e in Draft202012Validator(schema).iter_errors(response.json())] == []
    assert response.json()["can_alert"] is True
    claims = auth.decode_access_token(response.json()["access_token"])
    assert (str(claims.device_id), str(claims.family_id)) == (data["device_id"], data["family_id"])
    async with get_sessionmaker()() as session:
        left = await session.scalar(select(SpSession.expires_at - func.now()).where(sessions_of(data)))
    assert left is not None and left > timedelta(days=29)


async def test_refresh_refuses_a_wrong_token_and_a_revoked_phone(sp: SpWorld, families: set[str]) -> None:
    data = await paired(await sp.user("Con Mẫu"), families)
    assert (await refresh(data, refresh_token="x" * 43)).status_code == 401
    assert (await refresh(data, device_id=data["family_id"])).status_code == 401
    assert (await refresh(data, refresh_token="ngan")).status_code == 422

    assert await ops_devices.revoke(UUID(data["device_id"])) == "revoked"
    assert (await refresh(data)).status_code == 401
    # Máy mất: người cầm máy cũng không được gửi lời nhắn dưới tên mẹ nữa.
    assert (await Phone(data["alert_session"]).send("GET", "/me")).status_code == 401


@pytest.mark.parametrize("dead", ["revoked", "expired", "blocked", "removed"])
async def test_refresh_says_when_nobody_can_be_told(sp: SpWorld, families: set[str], dead: str) -> None:
    """Token thiết bị còn sống mà không báo được ai: app phải biết, và phiên đã chết không sống lại."""
    child = await sp.user("Con Mẫu")
    data = await paired(child, families)
    if dead == "removed":
        member = (await child.get("/me")).json()["circle"]["members"][0]["id"]
        assert (await child.delete(f"/circle/members/{member}")).status_code == 204
    async with get_sessionmaker().begin() as session:
        if dead == "blocked":
            phone = SpUser.family_id == UUID(data["family_id"])
            await session.execute(update(SpUser).where(phone).values(status="blocked"))
        elif dead != "removed":
            change = {"revoked_at": func.now()} if dead == "revoked" else {"expires_at": func.now() - timedelta(days=1)}
            await session.execute(update(SpSession).where(sessions_of(data)).values(change))
    response = await refresh(data)
    assert (response.status_code, response.json()["can_alert"]) == (200, False)
    assert (await Phone(data["alert_session"]).send("GET", "/me")).status_code == (200 if dead == "removed" else 401)


async def test_refresh_extends_an_email_login_and_stays_silent_without_one(sp: SpWorld, families: set[str]) -> None:
    data = await paired(await sp.user("Con Mẫu"), families)
    body = {k: data[k] for k in ("device_id", "refresh_token")}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert "can_alert" not in (await client.post("/v1/auth/refresh", json=body)).json()
    mother = await sp.user("Mẹ Mẫu")  # đăng nhập bằng email, chưa mời ai: không phải "mất kết nối"
    async with get_sessionmaker().begin() as session:
        token = accounts.open_session(session, await session.get_one(SpUser, UUID(mother.me["id"])), "Android")
    assert (await refresh(data, alert_session=token)).json()["can_alert"] is True


async def test_removing_the_phone_stops_its_alerts(sp: SpWorld, families: set[str]) -> None:
    child = await sp.user("Con Mẫu")
    phone = Phone((await paired(child, families))["alert_session"])
    await phone.send("PATCH", "/me", {"consents": {"alert_risk": True}})
    member = (await child.get("/me")).json()["circle"]["members"][0]["id"]
    assert (await child.delete(f"/circle/members/{member}")).status_code == 204
    assert (await phone.send("GET", "/me")).json()["circle"]["members"] == []
    await phone.send("POST", "/alerts", {"kind": "pause", "auto": "risk", "message": "Hãy gọi lại cho mình nhé."})
    assert (await child.get("/alerts")).json()["items"] == []


async def test_a_new_code_kills_the_old_one_and_a_code_works_once(sp: SpWorld, families: set[str]) -> None:
    child = await sp.user("Con Mẫu")
    first, second = await code_for(child), await code_for(child, "Ba")
    if first != second:
        assert (await redeem(first)).status_code == 400
    ok = await redeem(second)
    families.add(ok.json()["family_id"])
    assert ok.status_code == 200 and (await redeem(second)).status_code == 400
    async with get_sessionmaker()() as session:
        mine = select(func.count()).select_from(PairingCode).where(PairingCode.invited_by == UUID(child.me["id"]))
        assert await session.scalar(mine) == 1  # mã cũ và gia đình trống của nó đã đi


async def test_expired_code_and_blocked_account_get_the_same_answer(sp: SpWorld) -> None:
    child = await sp.user("Con Mẫu")
    me = UUID(child.me["id"])
    code = await code_for(child)
    async with get_sessionmaker().begin() as session:
        await session.execute(update(SpUser).where(SpUser.id == me).values(status="blocked"))
    assert (await redeem(code)).json() == {"detail": pairing.BAD_CODE}
    async with get_sessionmaker().begin() as session:
        await session.execute(update(SpUser).where(SpUser.id == me).values(status="active"))
        await session.execute(
            update(PairingCode).where(PairingCode.invited_by == me).values(expires_at=func.now() - timedelta(seconds=1))
        )
    assert (await redeem(code)).json() == {"detail": pairing.BAD_CODE}


async def test_guests_cannot_ask_for_a_code_and_a_full_circle_says_so(sp: SpWorld, families: set[str]) -> None:
    assert (await sp.browser().post("/circle/phone-codes", {"name": "Mẹ"})).status_code == 401
    child = await sp.user("Con Mẫu")
    assert (await child.post("/circle/phone-codes", {"name": " "})).status_code == 422
    for name in ("Mẹ", "Ba", "Bà"):
        await paired(child, families, name)
    full = await child.post("/circle/phone-codes", {"name": "Ông"})
    assert (full.status_code, full.json()["code"]) == (409, "circle_full")


async def test_the_child_is_told_when_the_phone_stops_protecting(
    sp: SpWorld, families: set[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    """Gia đình ghép qua web không có Zalo: mất bảo vệ phải tới người con bằng thông báo đẩy, mỗi đợt một lần."""
    sent: list[tuple[list[str], str, str]] = []

    async def record(people: list[UUID], **message: Any) -> int:
        sent.append(([str(person) for person in people], message["body"], message["tag"]))
        return len(people)

    monkeypatch.setattr(push, "send_to", record)
    child = await sp.user("Con Mẫu")
    data = await paired(child, families)
    family, device, member = (UUID(data[key]) for key in ("family_id", "device_id", "member_id"))
    now = datetime(2027, 1, 5, 3, tzinfo=UTC)  # 10:00 giờ Việt Nam
    async with get_sessionmaker().begin() as session:
        await session.execute(
            update(Device).where(Device.id == device).values(last_heartbeat_at=now - timedelta(hours=25))
        )
        session.add(DeviceHeartbeat(device_id=device, slot=now - timedelta(hours=25), protected=True))
        session.add(guardian_consent(family, member, granted=True))

    async def watch() -> int:
        consent_gate.reset_cache()
        return await coach_service.run_protection_watch(get_sessionmaker(), now=now, enabled=True, family_id=family)

    assert [await watch(), await watch()] == [1, 0]
    async with get_sessionmaker()() as session:
        job = await session.scalar(select(Job).where(Job.idempotency_key.startswith(f"protection:{device}:")))
    assert job is not None and job.kind == "notify_circle"
    assert await coach_service.send_to_circle(get_sessionmaker(), job.payload) == 1
    assert await coach_service.send_to_circle(get_sessionmaker(), job.payload) == 1
    (people, body, tag), retried = sent
    assert people == [child.me["id"]]
    assert retried[2] == tag and str(family) in tag  # job chạy lại thì thay thông báo cũ, không kêu thêm
    sent.clear()
    assert body.startswith("Điện thoại của Mẹ chưa báo về SafePause từ 09:00 ngày 4 tháng 1.")

    async with get_sessionmaker().begin() as session:
        session.add(guardian_consent(family, member, granted=False))
    consent_gate.reset_cache()
    assert await coach_service.send_to_circle(get_sessionmaker(), job.payload) == 0 and not sent


def guardian_consent(family: UUID, member: UUID, *, granted: bool) -> Consent:
    return Consent(
        family_id=family,
        member_id=member,
        purpose="guardian_alerts",
        granted=granted,
        consent_version="v1.0",
        text_sha256=SHA,
        channel="app",
    )


async def test_a_phone_account_has_no_password_to_guess(sp: SpWorld, families: set[str]) -> None:
    phone = Phone((await paired(await sp.user("Con Mẫu"), families))["alert_session"])
    email = (await phone.send("GET", "/me")).json()["email"]
    assert email.endswith("@may.invalid")
    login = await sp.browser().post("/auth/login", {"email": email, "password": "mat-khau-thu-123"})
    assert login.status_code in (401, 422)


async def test_deleting_data_on_the_phone_removes_its_account_too(sp: SpWorld, families: set[str]) -> None:
    child = await sp.user("Con Mẫu")
    data = await paired(child, families)

    async def no_thread(_: str) -> None: ...

    await purge_family(get_sessionmaker(), no_thread, UUID(data["family_id"]))
    assert (await Phone(data["alert_session"]).send("GET", "/me")).status_code == 401
    assert (await child.get("/me")).json()["circle"]["members"] == []
    async with get_sessionmaker()() as session:
        family = UUID(data["family_id"])
        assert await session.scalar(select(func.count()).select_from(SpUser).where(SpUser.family_id == family)) == 0
        assert await session.scalar(select(func.count()).select_from(Consent).where(Consent.family_id == family)) == 0


async def test_deleting_the_child_account_leaves_no_named_leftover(sp: SpWorld) -> None:
    child = await sp.user("Con Mẫu Riêng")
    await code_for(child)
    assert (await child.delete("/me", {"password": "mat-khau-thu-123"})).status_code == 204
    async with get_sessionmaker()() as session:
        left = select(func.count()).select_from(Family).where(Family.display_name == "Con Mẫu Riêng")
        assert await session.scalar(left) == 0
        assert (
            await session.scalar(
                select(func.count()).select_from(SpSession).where(SpSession.user_id == UUID(child.me["id"]))
            )
            == 0
        )
