"""Hỏi người thân, vòng tin cậy, sự kiện trực tiếp, thông báo đẩy, khoảng dừng (spec 060 mục 6)."""

import asyncio
import json
import os
import subprocess
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from uuid import UUID

import httpx
import pytest
from sp_support import PASSWORD, Browser, SpWorld
from sqlalchemy import select, text, update
from sqlalchemy.exc import DBAPIError, IntegrityError

from hoicon.config import get_settings
from hoicon.db.session import get_engine, get_sessionmaker
from hoicon.safepause.deps import Actor, ApiError
from hoicon.safepause.models import (
    SpAlert,
    SpAlertReply,
    SpConsent,
    SpInvite,
    SpPauseEvent,
    SpPushSub,
    SpSession,
    SpUser,
)
from hoicon.safepause.routers import alerts as alerts_router
from hoicon.safepause.routers import circle
from hoicon.safepause.services import alerts as alerts_service
from hoicon.safepause.services import notify, push

pytestmark = pytest.mark.integration

SCAM = "Công an yêu cầu chuyển tiền vào tài khoản an toàn, gọi lại 0900000004"
GONE = timedelta(minutes=1)
BACKEND = Path(__file__).resolve().parents[2]


async def change(model: Any, row_id: str, **values: Any) -> None:
    async with get_sessionmaker().begin() as session:
        await session.execute(update(model).where(model.id == row_id).values(**values))


async def ask(browser: Browser, **body: Any) -> tuple[dict[str, Any], str]:
    """⇒ (lời nhắn vừa tạo, đường dẫn API của link công khai)."""
    response = await browser.post("/alerts", {"kind": "help", **body})
    assert response.status_code == 201, response.text
    return response.json(), f"/shared/{response.json()['share_url'].removeprefix('/x/')}"


async def test_guest_asks_a_relative_by_link(sp: SpWorld) -> None:
    guest, relative = sp.browser(), sp.browser("198.51.100.20")
    check = await guest.check(SCAM)
    alert, link = await ask(guest, kind="check", check_id=check["id"], message="Con xem giúp mẹ, số 0900000004")
    assert alert["delivered"] == {"push": 0}

    seen = (await relative.get(link)).json()
    assert seen["from_name"] == "Người thân của bạn" and seen["level"] == "critical" and seen["status"] == "open"
    assert "[SĐT ***004]" in seen["summary"] and "0900000004" not in seen["summary"]
    assert "id" not in seen and "trợ lý AI SafePause" in seen["disclaimer"]

    refused = await relative.post(f"{link}/reply", {"decision": "ok", "responder_label": "Con gái"})
    assert refused.status_code == 422  # người cầm link không nói "không sao" được
    body = {"decision": "scam", "responder_label": "Con gái", "note": "Mẹ đừng chuyển, gọi con 0900000005"}
    assert (await relative.post(f"{link}/reply", body)).status_code == 200

    mine = (await guest.get(f"/alerts/{alert['id']}")).json()
    assert mine["status"] == "answered" and mine["direction"] == "sent" and mine["level"] == "critical"
    (reply,) = mine["replies"]
    assert (reply["decision"], reply["responder_label"], reply["from_member"]) == ("scam", "Con gái", False)
    assert reply["note"] == "Mẹ đừng chuyển, gọi con [SĐT ***005]"


async def test_link_expires_and_wrong_link_is_not_found(sp: SpWorld) -> None:
    alert, link = await ask(sp.browser())
    assert (await sp.browser().get("/shared/" + "x" * 43)).status_code == 404
    await change(SpAlert, alert["id"], expires_at=datetime.now(UTC) - GONE)
    for response in (
        await sp.browser().get(link),
        await sp.browser().post(f"{link}/reply", {"decision": "scam", "responder_label": "A"}),
    ):
        assert (response.status_code, response.json()["code"]) == (410, "expired")


async def test_link_holders_see_no_private_note_or_real_name(sp: SpWorld) -> None:
    """Link có thể lọt tới kẻ gian: họ chỉ thấy quan hệ, không thấy tên thật hay lời nhắn riêng. Người gửi thấy đủ."""
    mother, son, aunt = await sp.user("Mẹ"), await sp.user("Anh Ba"), await sp.user("Dì Tư")
    await sp.link(mother, son)  # quan hệ "Con trai"
    await sp.link(mother, aunt, "")  # không ghi quan hệ
    alert, link = await ask(mother, kind="pause")
    # Let both members receive it before either replies. Public viewers still see neither private note.
    await change(SpAlert, alert["id"], next_recipient_at=datetime.now(UTC) - GONE)
    assert await notify.advance_due()
    for who, body in (
        (son, {"decision": "call_me", "note": "Con ở nhà riêng, tối con qua"}),
        (aunt, {"decision": "scam", "note": "Dì đang ở quê"}),
    ):
        assert (await who.post(f"/alerts/{alert['id']}/reply", body)).status_code == 200
    by_link = {"decision": "scam", "responder_label": "Cháu Năm", "note": "Bác đừng chuyển"}
    assert (await sp.browser("198.51.100.21").post(f"{link}/reply", by_link)).status_code == 200

    public = await sp.browser().get(link)
    assert [(r["responder_label"], r["note"], r["from_member"]) for r in public.json()["replies"]] == [
        ("Con trai", None, True),
        ("Người trong vòng tin cậy", None, True),
        ("Cháu Năm", None, False),
    ]
    assert not any(secret in public.text for secret in ("Anh Ba", "Dì Tư", "nhà riêng", "ở quê", "đừng chuyển"))
    owner = (await mother.get(f"/alerts/{alert['id']}")).json()["replies"]
    assert [(r["responder_label"], r["note"]) for r in owner] == [
        ("Anh Ba", "Con ở nhà riêng, tối con qua"),
        ("Dì Tư", "Dì đang ở quê"),
        ("Cháu Năm", "Bác đừng chuyển"),
    ]


async def test_link_holders_cannot_crowd_out_the_family(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    mother, son = await sp.user("Mẹ"), await sp.user("Con")
    await sp.link(mother, son)
    alert, link = await ask(mother)
    stranger, body = sp.browser("198.51.100.22"), {"decision": "scam", "responder_label": "Người lạ"}
    for _ in range(alerts_router.MAX_LINK_REPLIES):
        assert (await stranger.post(f"{link}/reply", body)).status_code == 200
    full = await stranger.post(f"{link}/reply", body)
    assert (full.status_code, full.json()["code"]) == (409, "too_many_replies")
    assert (await son.post(f"/alerts/{alert['id']}/reply", {"decision": "call_me"})).status_code == 200
    monkeypatch.setattr(alerts_router, "MAX_REPLIES", alerts_router.MAX_LINK_REPLIES + 1)  # trần tổng vẫn còn
    over = await son.post(f"/alerts/{alert['id']}/reply", {"decision": "ok"})
    assert (over.status_code, over.json()["code"]) == (409, "too_many_replies")


async def test_reply_push_never_calls_a_link_holder_family(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    bodies: list[str] = []

    async def record(people: list[Any], **message: Any) -> int:
        bodies.append(message["body"])
        return len(people)

    monkeypatch.setattr(push, "send_to", record)
    mother, son = await sp.user("Mẹ"), await sp.user("Con")
    await sp.link(mother, son)
    alert, link = await ask(mother)
    bodies.clear()  # bỏ thông báo "Mẹ đang cần người nhà giúp" gửi cho con
    by_link = {"decision": "call_me", "responder_label": "Con gái"}
    assert (await sp.browser("198.51.100.23").post(f"{link}/reply", by_link)).status_code == 200
    assert (await son.post(f"/alerts/{alert['id']}/reply", {"decision": "call_me"})).status_code == 200
    assert bodies == [
        "Có người trả lời qua link. SafePause chưa xác minh đó là ai.",
        "Người thân vừa trả lời bạn. Mở ra xem nhé.",
    ]


async def test_database_refuses_ok_without_a_member(sp: SpWorld) -> None:
    alert, _ = await ask(sp.browser())
    with pytest.raises(IntegrityError, match="ok_needs_member"):
        async with get_sessionmaker().begin() as session:
            session.add(SpAlertReply(alert_id=alert["id"], responder_label="Lạ", decision="ok"))


async def test_circle_is_two_way_and_members_can_say_ok(sp: SpWorld) -> None:
    mother, son, stranger = await sp.user("Mẹ"), await sp.user("Con"), await sp.user("Người lạ")
    await sp.link(mother, son)
    circle_of_mother = (await mother.get("/me")).json()["circle"]["members"]
    circle_of_son = (await son.get("/me")).json()["circle"]["members"]
    assert [(m["display_name"], m["relation"]) for m in circle_of_mother] == [("Con", "Con trai")]
    assert [m["display_name"] for m in circle_of_son] == ["Mẹ"]

    check = await mother.check(SCAM)
    alert, _ = await ask(mother, kind="check", check_id=check["id"])
    assert (await son.get("/me")).json()["unread_alerts"] == 1
    assert (await stranger.get("/alerts")).json()["items"] == []
    (received,) = (await son.get("/alerts")).json()["items"]
    assert received["direction"] == "received" and received["from_name"] == "Mẹ"

    own = await mother.post(f"/alerts/{alert['id']}/reply", {"decision": "ok"})
    assert (own.status_code, own.json()["code"]) == (409, "own_alert")
    assert (await son.post(f"/alerts/{alert['id']}/reply", {"decision": "ok"})).status_code == 200
    (sent,) = (await mother.get("/alerts")).json()["items"]
    assert sent["replies"][0]["from_member"] and sent["replies"][0]["decision"] == "ok"
    assert sent["level"] == "critical"  # "không sao" không hạ mức cảnh báo
    assert (await son.get("/me")).json()["unread_alerts"] == 0

    member = circle_of_mother[0]["id"]
    changed = (await mother.patch(f"/circle/members/{member}", {"relation": "Cháu", "can_receive": False})).json()
    assert changed["relation"] == "Cháu" and changed["can_receive"] is False
    assert (await mother.delete(f"/circle/members/{member}")).status_code == 204
    assert (await son.get("/me")).json()["circle"]["members"] == []  # gỡ cả hai chiều
    assert (await son.get(f"/alerts/{alert['id']}")).status_code == 404


async def test_recipient_order_is_private_and_rejects_ineligible_members(sp: SpWorld) -> None:
    owner, a, b, c = [await sp.user(label) for label in ("Chủ vòng", "Một", "Hai", "Ba")]
    for person in (a, b, c):
        await sp.link(owner, person)
    members = (await owner.get("/me")).json()["circle"]["members"]
    first, second, third = [member["id"] for member in members]
    ordering = [third, first, second]
    route = "/circle/recipient-order"

    for _ in range(2):
        response = await owner.send("PUT", route, {"member_ids": ordering})
        assert response.status_code == 200 and response.json() == {"member_ids": ordering}
    assert (await a.send("PUT", route, {"member_ids": ordering})).status_code == 409
    for invalid in ([first, first], [*ordering, first]):
        assert (await owner.send("PUT", route, {"member_ids": invalid})).status_code == 422
    saved = (await owner.get("/me")).json()["circle"]["members"]
    assert [member["id"] for member in saved] == ordering
    assert [member["priority"] for member in saved] == [1, 2, 3]
    assert all(member["can_receive"] for member in saved)

    assert (await owner.patch(f"/circle/members/{first}", {"can_receive": False})).status_code == 200
    assert (await owner.send("PUT", route, {"member_ids": ordering})).status_code == 409
    changed = (await owner.get("/me")).json()["circle"]["members"]
    assert [member["id"] for member in changed if member["priority"]] == [third, second]
    assert (await owner.delete(f"/circle/members/{second}")).status_code == 204
    assert (await owner.send("PUT", route, {"member_ids": [second]})).status_code == 409
    assert (await owner.send("PUT", route, {"member_ids": []})).status_code == 200
    cleared = (await owner.get("/me")).json()["circle"]["members"]
    assert all(member["priority"] is None for member in cleared)
    assert {member["id"] for member in cleared if not member["can_receive"]} == {first}
    await change(SpUser, c.me["id"], status="blocked")
    assert (await owner.send("PUT", route, {"member_ids": [third]})).status_code == 409
    assert not any(m["can_receive"] for m in (await owner.get("/me")).json()["circle"]["members"])


async def test_handoffs_one_at_a_time(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    owner, a, b, c, extra = [await sp.user(label) for label in ("Chủ vòng", "Một", "Hai", "Ba", "Bốn")]
    await change(SpUser, owner.me["id"], plan="family")
    for person in (a, b, c, extra):
        await sp.link(owner, person)
    ids = [m["id"] for m in (await owner.get("/me")).json()["circle"]["members"]]
    assert (
        await owner.send("PUT", "/circle/recipient-order", {"member_ids": [ids[2], ids[0], ids[1]]})
    ).status_code == 200
    pushed: list[list[UUID]] = []

    async def record(people: list[UUID], **message: Any) -> int:
        pushed.append(people)
        return 1

    monkeypatch.setattr(push, "send_to", record)
    made, _ = await ask(owner)
    path = f"/alerts/{made['id']}"
    assert pushed == [[UUID(c.me["id"])]]
    assert (await c.get(path)).status_code == 200
    assert not await notify.advance_due()
    async with get_sessionmaker()() as session:
        alert = await session.get_one(SpAlert, made["id"])
        assert alert.next_recipient_at == alert.created_at + timedelta(seconds=120)
    assert (await owner.post(f"{path}/seen", {})).status_code == 404
    for waiting in (a, b, extra):
        assert (await waiting.get(path)).status_code == 404
        assert not (await waiting.get("/alerts")).json()["items"]
        assert (await waiting.get("/me")).json()["unread_alerts"] == 0
        assert (await waiting.post(f"{path}/seen", {})).status_code == 404
        assert (await waiting.post(f"{path}/reply", {"decision": "scam"})).status_code == 404

    # Changing the next order must not restart an active alert, even with simultaneous workers.
    assert (await owner.send("PUT", "/circle/recipient-order", {"member_ids": []})).status_code == 200
    for who in (a, b):
        await change(SpAlert, made["id"], next_recipient_at=datetime.now(UTC) - GONE)
        assert sum(await asyncio.gather(notify.advance_due(), notify.advance_due())) == 1
        assert (await who.get(path)).status_code == 200
        assert not await notify.advance_due()
    assert pushed == [[UUID(person.me["id"])] for person in (c, a, b)]
    assert (await extra.get(path)).status_code == 404
    async with get_sessionmaker()() as session:
        sent = await session.get_one(SpAlert, made["id"])
        assert sent.next_recipient_at is None and sent.pending_members is None


async def test_persisted_handoff_resumes_after_restart(sp: SpWorld) -> None:
    owner, first, next_user = [await sp.user(label) for label in ("Chủ vòng", "Một", "Hai")]
    await sp.link(owner, first)
    await sp.link(owner, next_user)
    made, _ = await ask(owner)
    await change(SpAlert, made["id"], next_recipient_at=datetime.now(UTC) - GONE)
    user_id = UUID(next_user.me["id"])
    stream = notify.hub.open(user_id)
    try:
        async with notify.handoffs(enabled=True):
            event, body = await asyncio.wait_for(stream.get(), timeout=5)
            assert event == "alert" and body["id"] == made["id"]
            assert (await next_user.get(f"/alerts/{made['id']}")).status_code == 200
        assert not await notify.advance_due()
    finally:
        notify.hub.close(user_id, stream)


async def test_member_stops_handoffs_but_a_link_cannot(sp: SpWorld) -> None:
    owner, first, other = [await sp.user(label) for label in ("Chủ vòng", "Một", "Hai")]
    await sp.link(owner, first)
    await sp.link(owner, other)
    for action in ("seen", "reply"):
        made, _ = await ask(owner)
        path = f"/alerts/{made['id']}"
        if action == "seen":
            for _ in range(2):
                assert (await first.post(f"{path}/seen", {})).status_code == 204
        else:
            assert (await first.post(f"{path}/reply", {"decision": "call_me"})).status_code == 200
        async with get_sessionmaker()() as session:
            alert = await session.get_one(SpAlert, made["id"])
            assert alert.pending_members is None and alert.next_recipient_at is None
        assert (await other.get(path)).status_code == 404
    made, link = await ask(owner)
    response = await sp.browser().post(f"{link}/reply", {"decision": "scam", "responder_label": "Khách"})
    assert response.status_code == 200
    await change(SpAlert, made["id"], next_recipient_at=datetime.now(UTC) - GONE)
    assert await notify.advance_due()
    assert (await other.get("/me")).json()["unread_alerts"] == 1
    assert (await other.get(f"/alerts/{made['id']}")).status_code == 200


async def test_handoffs_recheck_consent_expiration_and_membership(sp: SpWorld) -> None:
    owner, a, b, c = [await sp.user(label) for label in ("Chủ vòng", "Một", "Hai", "Ba")]
    for person in (a, b, c):
        await sp.link(owner, person)
    assert (await owner.patch("/me", {"consents": {"alert_risk": True}})).status_code == 200
    automatic, _ = await ask(owner, auto="risk")
    assert (await owner.patch("/me", {"consents": {"alert_risk": False}})).status_code == 200
    assert (await owner.patch("/me", {"consents": {"alert_risk": True}})).status_code == 200
    async with get_sessionmaker()() as session:
        alert = await session.get_one(SpAlert, automatic["id"])
        assert alert.pending_members is None and alert.next_recipient_at is None

    past = datetime.now(UTC) - GONE
    expired, _ = await ask(owner)
    await change(SpAlert, expired["id"], next_recipient_at=past, expires_at=past)
    assert await notify.advance_due()
    assert (await b.get(f"/alerts/{expired['id']}")).status_code == 404
    sent, _ = await ask(owner)
    middle = (await owner.get("/me")).json()["circle"]["members"][1]["id"]
    assert (await owner.patch(f"/circle/members/{middle}", {"can_receive": False})).status_code == 200
    await change(SpAlert, sent["id"], next_recipient_at=past)
    assert await notify.advance_due()
    assert (await b.get(f"/alerts/{sent['id']}")).status_code == 404
    assert (await c.get(f"/alerts/{sent['id']}")).status_code == 200


async def test_invites(sp: SpWorld) -> None:
    owner, friend = await sp.user("Bà Nội"), await sp.user("Cháu")
    made = (await owner.post("/circle/invites")).json()
    code = made["code"]
    assert made["url"] == f"/moi/{code}"
    assert (await sp.browser().get(f"/invites/{code}")).json() == {
        "circle_name": "Nhà của Bà Nội",
        "owner_name": "Bà Nội",
    }
    own = await owner.post(f"/invites/{code}/accept", {})
    assert (own.status_code, own.json()["code"]) == (409, "own_invite")
    for _ in range(2):  # bấm hai lần không tính hai lượt
        assert (await friend.post(f"/invites/{code}/accept", {"relation": "Cháu"})).status_code == 200
    async with get_sessionmaker()() as session:
        invite = await session.scalar(select(SpInvite).where(SpInvite.circle_id == owner.me["circle"]["id"]))
        assert invite.used_count == 1 and code not in invite.code_hash
    for name in ("Hai", "Ba"):
        await sp.link(owner, await sp.user(name))
    full = await (await sp.user("Bốn")).post(f"/invites/{code}/accept", {})
    assert (full.status_code, full.json()["code"]) == (409, "circle_full")  # gói miễn phí: 3 người
    await change(SpInvite, str(invite.id), expires_at=datetime.now(UTC) - GONE)
    assert (await sp.browser().get(f"/invites/{code}")).status_code == 410
    assert (await sp.browser().get("/invites/" + "k" * 43)).status_code == 404


async def actor_of(browser: Browser) -> tuple[Actor, SpUser]:
    async with get_sessionmaker()() as session:
        user = await session.get_one(SpUser, browser.me["id"])
        return Actor(user, await session.scalar(select(SpSession.id).where(SpSession.user_id == user.id)), None), user


async def test_live_events_reach_the_right_people(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    mother, son = await sp.user("Mẹ"), await sp.user("Con")
    await sp.link(mother, son)
    streams = [(await circle.live_events(*await actor_of(who))).body_iterator for who in (son, mother)]
    to_son, to_mother = streams
    for stream in streams:
        assert ": ping" in await anext(stream)
    alert, _ = await ask(mother)
    event = await asyncio.wait_for(anext(to_son), 2)
    assert event.startswith("event: alert\n") and alert["id"] in event
    await son.post(f"/alerts/{alert['id']}/reply", {"decision": "call_me"})
    assert json.loads((await asyncio.wait_for(anext(to_mother), 2)).split("data: ")[1]) == {"alert_id": alert["id"]}

    monkeypatch.setattr(circle, "PING_S", 0.01)
    assert await anext(to_son) == ": ping\n\n"
    await son.post("/auth/logout")
    with pytest.raises(StopAsyncIteration):  # đăng xuất ⇒ luồng tự đóng ở nhịp kế tiếp
        await anext(to_son)
    await to_mother.aclose()
    assert notify.hub._queues == {}


async def test_too_many_open_streams(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    user = await sp.user()
    monkeypatch.setattr(circle, "MAX_STREAMS", 0)
    with pytest.raises(ApiError, match="too_many_streams"):
        await circle.live_events(*await actor_of(user))


# --- Thông báo đẩy ---------------------------------------------------------------------------------------------------

ENDPOINT = "https://fcm.googleapis.com/fcm/send/sp-thu-"


@pytest.fixture
def vapid(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> SimpleNamespace:
    """Cặp khóa sinh tại chỗ cho máy chủ và một "trình duyệt" nhận tin."""
    public, private = push.generate_vapid()
    monkeypatch.setenv("HOICON_VAPID_PUBLIC_KEY", public)
    monkeypatch.setenv("HOICON_VAPID_PRIVATE_KEY", private)
    get_settings.cache_clear()
    return SimpleNamespace(public=public, browser_key=push.generate_vapid()[0], auth=push.b64(b"0123456789abcdef"))


def subscription(vapid: SimpleNamespace, tail: str) -> dict[str, Any]:
    return {"endpoint": ENDPOINT + tail, "keys": {"p256dh": vapid.browser_key, "auth": vapid.auth}}


async def test_push_is_optional(sp: SpWorld) -> None:
    response = await sp.browser().get("/push/key")
    assert (response.status_code, response.json()["code"]) == (404, "push_not_configured")


async def test_push_goes_to_the_circle_without_message_text(sp: SpWorld, vapid: SimpleNamespace) -> None:
    mother, son = await sp.user("Mẹ"), await sp.user("Con")
    await sp.link(mother, son)
    assert (await son.get("/push/key")).json() == {"key": vapid.public}
    tail = son.me["id"]
    assert (await son.post("/push/subscribe", subscription(vapid, tail))).status_code == 200
    assert (await son.get("/me")).json()["consents"]["push"] is True

    requests: list[httpx.Request] = []

    def answer(status: int) -> httpx.AsyncClient:
        def handler(request: httpx.Request) -> httpx.Response:
            requests.append(request)
            return httpx.Response(status)

        return httpx.AsyncClient(transport=httpx.MockTransport(handler))

    async with answer(201) as client:
        sent = await push.send_to([son.me["id"]], title="T", body="Mẹ nhờ xem giúp", url="/app", client=client)
    assert sent == 1
    (request,) = requests
    assert request.headers["content-encoding"] == "aes128gcm" and request.headers["authorization"].startswith(
        "vapid t="
    )
    assert "Mẹ nhờ".encode() not in request.content  # nội dung đã mã hóa cho đúng máy nhận
    async with answer(410) as client:  # máy đã gỡ app ⇒ xóa đăng ký
        assert await push.send_to([son.me["id"]], title="T", body="B", url="/app", client=client) == 0
    async with get_sessionmaker()() as session:
        assert await session.scalar(select(SpPushSub).where(SpPushSub.endpoint == ENDPOINT + tail)) is None


async def test_only_a_refusal_ends_a_push_subscription(sp: SpWorld, vapid: SimpleNamespace) -> None:
    """Máy chủ mất mạng bao nhiêu lượt cũng không được xóa đăng ký của người thân."""
    son = await sp.user("Con")
    await son.post("/push/subscribe", subscription(vapid, son.me["id"]))

    async def tries(handler: Any) -> bool:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            for _ in range(push.MAX_FAILURES):
                assert await push.send_to([son.me["id"]], title="T", body="B", url="/app", client=client) == 0
        return await push.has_device(UUID(son.me["id"]))

    def offline(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("mất mạng", request=request)

    assert await tries(offline)
    assert not await tries(lambda _: httpx.Response(500))


async def test_the_next_person_never_waits_for_someone_without_a_device(
    sp: SpWorld, vapid: SimpleNamespace, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, silent, broken, last = [await sp.user(label) for label in ("Mẹ", "Chưa bật", "Lỗi mạng", "Út")]
    for person in (silent, broken, last):
        await sp.link(owner, person)
    await broken.post("/push/subscribe", subscription(vapid, broken.me["id"]))

    reached = 1
    called: list[str] = []

    async def record(people: list[UUID], **message: Any) -> int:
        called.extend(str(person) for person in people)
        return reached

    monkeypatch.setattr(push, "send_to", record)
    made, _ = await ask(owner)
    path = f"/alerts/{made['id']}"
    # Người đầu chưa bật thông báo: máy người kế kêu ngay trong lượt gửi, nên câu trả lời cho mẹ nói đúng là đã kêu.
    assert made["delivered"]["push"] == 1 and called == [broken.me["id"]]
    assert (await silent.get(path)).status_code == (await broken.get(path)).status_code == 200

    reached = 0  # có máy mà gửi lỗi: vẫn chờ 2 phút, kẻo mất mạng là báo trượt cả nhà
    made, _ = await ask(owner)
    assert made["delivered"]["push"] == 0 and not await notify.advance_due()
    assert (await last.get(f"/alerts/{made['id']}")).status_code == 404


async def test_alert_push_says_it_is_ai_and_never_carries_the_text(
    sp: SpWorld, monkeypatch: pytest.MonkeyPatch
) -> None:
    sent: list[dict[str, Any]] = []

    async def record(people: list[Any], **message: Any) -> int:
        sent.append({"people": [str(person) for person in people], **message})
        return len(people)

    monkeypatch.setattr(push, "send_to", record)
    mother, son, muted = await sp.user("Mẹ"), await sp.user("Con"), await sp.user("Im")
    await sp.link(mother, son)
    await sp.link(mother, muted)
    quiet = next(m for m in (await mother.get("/me")).json()["circle"]["members"] if m["display_name"] == "Im")
    await mother.patch(f"/circle/members/{quiet['id']}", {"can_receive": False})
    alert, _ = await ask(mother, kind="pause", message="nội dung riêng tư")
    assert alert["delivered"] == {"push": 1}
    (message,) = sent
    assert message["people"] == [son.me["id"]] and message["title"] == "Đây là trợ lý AI SafePause"
    assert message["body"] == "Mẹ đang bị giục chuyển tiền. Gọi ngay nhé."
    assert message["url"] == f"/app/vong-tin-cay?loi-nhan={alert['id']}"


# --- Diễn tập (spec 061 B2) -------------------------------------------------------------------------------------------


async def test_a_drill_reaches_nobody_but_the_link_holder(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    pushed: list[Any] = []

    async def record(people: list[Any], **_: Any) -> int:
        pushed.extend(people)
        return len(people)

    monkeypatch.setattr(push, "send_to", record)
    mother, son = await sp.user("Mẹ"), await sp.user("Con")
    await sp.link(mother, son)
    live = notify.hub.open(UUID(son.me["id"]))
    try:
        alert, link = await ask(mother, kind="pause", message="Gọi mẹ, số 0900000004", is_drill=True)
        assert alert["delivered"] == {"push": 0} and live.empty()
    finally:
        notify.hub.close(UUID(son.me["id"]), live)
    assert (await son.get("/alerts")).json()["items"] == [] and (await son.get("/me")).json()["unread_alerts"] == 0
    assert (await son.get(f"/alerts/{alert['id']}")).status_code == 404

    seen = (await sp.browser().get(link)).json()
    assert seen["is_drill"] is True
    assert seen["summary"] == "[DIỄN TẬP] Không có chuyện thật.\n\nGọi mẹ, số [SĐT ***004]"
    body = {"decision": "call_me", "responder_label": "Khách xem"}
    assert (await sp.browser().post(f"{link}/reply", body)).status_code == 200
    mine = (await mother.get(f"/alerts/{alert['id']}")).json()
    assert mine["is_drill"] is True and mine["status"] == "answered" and pushed == []

    _, plain = await ask(sp.browser(), is_drill=True, message="x" * 600)
    assert (await sp.browser().get(plain)).json()["summary"].startswith("[DIỄN TẬP] Không có chuyện thật.")
    real, real_link = await ask(mother)
    assert (await sp.browser().get(real_link)).json()["is_drill"] is False and real["delivered"] == {"push": 1}


async def test_database_refuses_a_drill_inside_a_circle(sp: SpWorld) -> None:
    mother = await sp.user("Mẹ")
    await sp.link(mother, await sp.user("Con"))
    alert, _ = await ask(mother)
    with pytest.raises(IntegrityError, match="drill_has_no_circle"):
        await change(SpAlert, alert["id"], is_drill=True)


def _alembic(*args: str) -> None:
    subprocess.run(  # noqa: S603 - lệnh cố định của chính repo, không có đầu vào ngoài
        [sys.executable, "-m", "alembic", *args],
        cwd=BACKEND,
        env={**os.environ, "PYTHONPATH": str(BACKEND / "src")},
        check=True,
        capture_output=True,
    )


async def test_drill_column_goes_down_and_up(sp: SpWorld) -> None:
    """Hạ cấp: dòng diễn tập bị xóa (không được biến thành lời nhắn thật), lời nhắn thật còn nguyên."""
    guest = sp.browser()
    (drill, _), (real, _) = await ask(guest, is_drill=True), await ask(guest)
    await get_engine().dispose()
    try:
        _alembic("downgrade", "0016")
        async with get_engine().connect() as conn:
            left = set(await conn.scalars(text("select id::text from sp_alerts")))
            columns = set(
                await conn.scalars(
                    text("select column_name from information_schema.columns where table_name = 'sp_alerts'")
                )
            )
        assert real["id"] in left and drill["id"] not in left and "is_drill" not in columns
    finally:
        await get_engine().dispose()
        _alembic("upgrade", "head")
        await get_engine().dispose()
    assert (await guest.get(f"/alerts/{real['id']}")).json()["is_drill"] is False


async def test_push_subscription_is_validated_and_removable(sp: SpWorld, vapid: SimpleNamespace) -> None:
    user = await sp.user()
    good = subscription(vapid, user.me["id"])
    for bad in (
        good | {"endpoint": "https://169.254.169.254/latest"},
        good | {"endpoint": "http://fcm.googleapis.com/x"},
        good | {"endpoint": "https://fcm.googleapis.com.evil.example/x"},
        good | {"keys": {"p256dh": "AAAA", "auth": vapid.auth}},
    ):
        assert (await user.post("/push/subscribe", bad)).status_code == 422
    await user.post("/push/subscribe", good)
    other = await sp.user()
    await other.delete("/push/subscribe", {"endpoint": good["endpoint"]})  # không gỡ được của người khác
    assert (await user.get("/me")).json()["consents"]["push"] is True
    assert (await user.delete("/push/subscribe", {"endpoint": good["endpoint"]})).status_code == 204
    assert (await user.get("/me")).json()["consents"]["push"] is False
    # Máy kia còn mở trang cũ rồi tự khai lại: không được bật lại điều người dùng vừa tắt.
    again = await user.post("/push/subscribe", good | {"resync": True})
    assert (again.status_code, again.json()["code"]) == (409, "push_off")
    assert (await user.get("/me")).json()["consents"]["push"] is False
    assert not await push.has_device(UUID(user.me["id"]))


async def test_signing_out_silences_this_device_without_withdrawing_consent(
    sp: SpWorld, vapid: SimpleNamespace
) -> None:
    son, other = await sp.user("Con"), await sp.user("Khác")
    mine, theirs = subscription(vapid, son.me["id"]), subscription(vapid, other.me["id"])
    await son.post("/push/subscribe", mine)
    await other.post("/push/subscribe", theirs)
    assert (await son.post("/auth/logout", {"endpoint": theirs["endpoint"]})).status_code == 204
    assert await push.has_device(UUID(other.me["id"]))  # không gỡ được của người khác

    await son.post("/auth/login", {"email": son.email, "password": PASSWORD})
    assert (await son.post("/auth/logout", {"endpoint": mine["endpoint"]})).status_code == 204
    assert not await push.has_device(UUID(son.me["id"]))
    await son.post("/auth/login", {"email": son.email, "password": PASSWORD})
    assert (await son.get("/me")).json()["consents"]["push"] is True
    assert (await son.post("/push/subscribe", mine | {"resync": True})).status_code == 200
    assert await push.has_device(UUID(son.me["id"]))

    async with get_sessionmaker().begin() as session:  # phiên hết hạn rồi mới bấm Đăng xuất
        await session.execute(
            update(SpSession).where(SpSession.user_id == son.me["id"]).values(expires_at=datetime.now(UTC))
        )
    assert (await son.post("/auth/logout", {"endpoint": mine["endpoint"]})).status_code == 204
    assert not await push.has_device(UUID(son.me["id"]))


async def test_pause_events_are_only_statistics(sp: SpWorld) -> None:
    user = await sp.user()
    event = (await user.post("/pause/events", {"source": "ios_automation"})).json()["id"]
    body = {"outcome": "called", "answered": {"dang_nghe_may": True}}
    assert (await user.patch(f"/pause/events/{event}", body)).json() == {"ok": True}
    async with get_sessionmaker()() as session:
        row = await session.get_one(SpPauseEvent, event)
    assert row.outcome == "called" and row.answered == {"dang_nghe_may": True} and row.ended_at
    assert (
        await user.patch(f"/pause/events/{event}", {"outcome": "called", "answered": {"a": "chữ"}})
    ).status_code == 422


# --- Mức can thiệp: tự báo người thân (spec 062) ----------------------------------------------------------------------


async def test_auto_alert_needs_the_matching_consent(sp: SpWorld, monkeypatch: pytest.MonkeyPatch) -> None:
    """Máy tự gửi chỉ khi sổ đồng ý ở MÁY CHỦ đang bật đúng mục đích. Rút lại là dừng ngay."""
    sent: list[dict[str, Any]] = []

    async def record(people: list[Any], **message: Any) -> int:
        sent.append(message)
        return len(people)

    monkeypatch.setattr(push, "send_to", record)
    mother, son = await sp.user("Mẹ"), await sp.user("Con")
    await sp.link(mother, son)
    check = await mother.check(SCAM)
    auto_check = {"kind": "check", "check_id": check["id"], "auto": "risk"}

    refused = await mother.post("/alerts", auto_check)
    assert (refused.status_code, refused.json()["code"]) == (403, "no_consent") and not sent
    guest = await sp.browser("198.51.100.30").post("/alerts", {"kind": "help", "auto": "risk"})
    assert (guest.status_code, guest.json()["code"]) == (422, "auto_not_allowed")
    drill = await mother.post("/alerts", {"kind": "help", "auto": "risk", "is_drill": True})
    assert (drill.status_code, drill.json()["code"]) == (422, "auto_not_allowed")

    consents = (await mother.patch("/me", {"consents": {"alert_risk": True}})).json()["consents"]
    assert consents["alert_risk"] is True and consents["alert_open"] is False
    made = await mother.post("/alerts", auto_check)
    assert made.status_code == 201, made.text
    assert sent[-1]["body"] == "SafePause thấy Mẹ vừa nhận một tin có dấu hiệu lừa đảo. Gọi hỏi thăm ngay nhé."
    assert sent[-1]["title"] == "Đây là trợ lý AI SafePause"
    seen = (await son.get(f"/alerts/{made.json()['id']}")).json()
    assert seen["summary"].startswith(alerts_service.AUTO_PREFIX) and "0900000004" not in seen["summary"]

    opened = await mother.post("/alerts", {"kind": "help", "auto": "open"})
    assert opened.json()["code"] == "no_consent"  # mức 2 không kéo theo mức 3
    await mother.patch("/me", {"consents": {"alert_open": True}})
    assert (await mother.post("/alerts", {"kind": "help", "auto": "open"})).status_code == 201
    assert sent[-1]["body"] == "Màn dừng của SafePause vừa mở trên máy của Mẹ. Gọi hỏi thăm nhé."
    # App Android gửi cùng `kind` này cả khi chỉ mở app ngân hàng sau cuộc gọi lạ: không kể dấu hiệu chưa chắc có.
    assert (await mother.post("/alerts", {"kind": "pause", "auto": "risk"})).status_code == 201
    assert sent[-1]["body"] == "Mẹ đang ở tình huống dễ bị lừa chuyển tiền. Gọi ngay nhé."

    await mother.patch("/me", {"consents": {"alert_risk": False, "alert_open": False}})
    assert (await mother.post("/alerts", auto_check)).json()["code"] == "no_consent"
    manual = await mother.post("/alerts", {"kind": "check", "check_id": check["id"]})  # tự bấm thì luôn được
    assert manual.status_code == 201 and sent[-1]["body"] == "Mẹ nhờ bạn xem giúp một nội dung lạ."
    async with get_sessionmaker()() as session:
        ledger = list(
            await session.scalars(
                select(SpConsent.granted)
                .where(SpConsent.user_id == mother.me["id"], SpConsent.purpose == "alert_risk")
                .order_by(SpConsent.recorded_at)
            )
        )
    assert ledger == [True, False]  # chỉ ghi thêm, mỗi lần đổi một dòng


async def test_alert_consents_go_down_and_up(sp: SpWorld) -> None:
    """Hạ cấp xóa dòng của hai mục đích mới (sổ chỉ ghi thêm nên phải tắt trigger), các mục đích cũ còn nguyên."""
    mother = await sp.user("Mẹ")
    await mother.patch("/me", {"consents": {"alert_risk": True, "push": True}})
    await get_engine().dispose()
    try:
        _alembic("downgrade", "0017")
        async with get_engine().connect() as conn:
            purposes = set(
                await conn.scalars(text("select purpose from sp_consents where user_id = :id"), {"id": mother.me["id"]})
            )
        assert "alert_risk" not in purposes and {"push", "history"} <= purposes
    finally:
        await get_engine().dispose()
        _alembic("upgrade", "head")
        await get_engine().dispose()
    async with get_engine().begin() as conn:
        with pytest.raises(DBAPIError, match="sp_consents"):  # trigger vẫn chặn sửa sổ sau khi bật lại
            await conn.execute(text("delete from sp_consents where user_id = :id"), {"id": mother.me["id"]})
