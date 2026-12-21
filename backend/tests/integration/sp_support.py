"""Phần dùng chung của test SafePause (spec 060): trình duyệt giả có hũ cookie, Claude giả, và chỗ dọn dữ liệu.

Mọi email, số điện thoại, tên miền ở đây đều HƯ CẤU."""

import hashlib
import secrets
from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any

from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import delete, or_, select

from hoicon.api.main import app
from hoicon.db.session import get_sessionmaker
from hoicon.safepause.deps import DEVICE_COOKIE, hash_token
from hoicon.safepause.engine.judge import Judgement
from hoicon.safepause.models import (
    SpAlert,
    SpAudit,
    SpCheck,
    SpDrillRun,
    SpLead,
    SpReport,
    SpUser,
    ThreatDomain,
)

ORIGIN = {"Origin": "http://localhost:3100"}
PASSWORD = "mat-khau-thu-123"
SSE = {"Accept": "text/event-stream, application/json;q=0.9"}


class Browser:
    """Một trình duyệt: giữ cookie qua các lượt gọi, mặc định gửi `Origin` của trang SafePause."""

    def __init__(self, world: "SpWorld", host: str = "203.0.113.60") -> None:
        self.world = world
        self.http = AsyncClient(
            transport=ASGITransport(app=app, client=(host, 50000)), base_url="http://safepause.test"
        )
        self.email: str | None = None
        self.me: dict[str, Any] = {}

    async def send(self, method: str, path: str, body: Any = None, headers: dict[str, str] | None = None) -> Response:
        response = await self.http.request(method, f"/v2{path}", json=body, headers=ORIGIN | (headers or {}))
        if device := self.http.cookies.get(DEVICE_COOKIE):
            self.world.devices.add(hash_token(device))
        return response

    async def get(self, path: str) -> Response:
        return await self.send("GET", path)

    async def post(self, path: str, body: Any = None, headers: dict[str, str] | None = None) -> Response:
        return await self.send("POST", path, body, headers)

    async def patch(self, path: str, body: Any) -> Response:
        return await self.send("PATCH", path, body)

    async def delete(self, path: str, body: Any = None) -> Response:
        return await self.send("DELETE", path, body)

    async def check(self, text: str = "", **extra: Any) -> dict[str, Any]:
        response = await self.post("/checks", {"kind": "text", "text": text, **extra})
        assert response.status_code == 200, response.text
        return response.json()


class FakeClaude:
    """Trả `answer` (một model Pydantic) cho mọi lời gọi; giữ lại đúng những gì đã gửi đi."""

    def __init__(self, answer: Any) -> None:
        self.answer = answer
        self.sent: list[str] = []

    def with_options(self, **_: Any) -> "FakeClaude":
        return self

    @property
    def messages(self) -> "FakeClaude":
        return self

    async def parse(self, **request: Any) -> Any:
        self.sent.append(request["messages"][0]["content"])
        answer = self.answer(request) if callable(self.answer) else self.answer
        usage = SimpleNamespace(input_tokens=900, output_tokens=80)
        return SimpleNamespace(parsed_output=answer, stop_reason="end_turn", usage=usage)


def judged(level: str, headline: str = "Tin này dụ bạn chuyển tiền trước.", **extra: Any) -> Judgement:
    return Judgement(
        ask=extra.get("ask", "none"),
        ask_quote=extra.get("ask_quote"),
        level=level,
        category=extra.get("category"),
        headline=headline,
        signals=extra.get("signals", []),
    )


@dataclass
class SpWorld:
    """Dữ liệu của một test trên Postgres thật; `claude=None` nghĩa là máy chủ chưa có khóa."""

    claude: FakeClaude | None = None
    devices: set[str] = field(default_factory=set)
    emails: set[str] = field(default_factory=set)
    domains: set[str] = field(default_factory=set)
    browsers: list[Browser] = field(default_factory=list)

    def browser(self, host: str = "203.0.113.60") -> Browser:
        self.browsers.append(Browser(self, host))
        return self.browsers[-1]

    async def user(
        self, name: str = "Bác Mẫu", *, ai: bool = True, role: str = "user", host: str = "203.0.113.60"
    ) -> Browser:
        browser = self.browser(host)
        browser.email = f"sp-{secrets.token_hex(6)}@example.com"
        self.emails.add(browser.email)
        body = {"email": browser.email, "password": PASSWORD, "display_name": name}
        response = await browser.post("/auth/register", body | {"accept_terms": True, "ai_processing": ai})
        assert response.status_code == 201, response.text
        browser.me = response.json()
        if role != "user":
            async with get_sessionmaker().begin() as session:
                (await session.get_one(SpUser, browser.me["id"])).role = role
        return browser

    async def link(self, parent: Browser, child: Browser, relation: str = "Con trai") -> None:
        code = (await parent.post("/circle/invites")).json()["code"]
        accepted = await child.post(f"/invites/{code}/accept", {"relation": relation})
        assert accepted.status_code == 200, accepted.text

    def domain(self, tail: str = "top") -> str:
        self.domains.add(name := f"sp-thu-{secrets.token_hex(5)}.{tail}")
        return name

    async def listed(self, source: str = "chong_lua_dao", tail: str = "top") -> str:
        """Một tên miền hư cấu đang nằm trong danh sách lừa đảo."""
        name = self.domain(tail)
        async with get_sessionmaker().begin() as session:
            session.add(ThreatDomain(domain=name, source=source))
        return name

    async def clean(self) -> None:
        for browser in self.browsers:
            await browser.http.aclose()
        async with get_sessionmaker().begin() as session:
            users = list(await session.scalars(select(SpUser.id).where(SpUser.email.in_(self.emails))))
            await session.execute(delete(SpUser).where(SpUser.id.in_(users)))
            await session.execute(
                delete(SpAudit).where(
                    or_(SpAudit.actor_id.in_(users), SpAudit.target.in_([f"user:{user}" for user in users]))
                )
            )
            for model, column in ((SpAlert, "from_device_hash"), (SpDrillRun, "device_hash")):
                await session.execute(delete(model).where(getattr(model, column).in_(self.devices)))
            guests = select(SpCheck.id).where(SpCheck.device_hash.in_(self.devices))
            await session.execute(delete(SpReport).where(SpReport.check_id.in_(guests)))
            await session.execute(delete(SpReport).where(SpReport.domain.in_(self.domains)))
            await session.execute(delete(SpCheck).where(SpCheck.device_hash.in_(self.devices)))
            await session.execute(delete(SpLead).where(SpLead.email.like("sp-%@example.com")))
            await session.execute(delete(ThreatDomain).where(ThreatDomain.domain.in_(self.domains)))


def events(response: Response) -> list[tuple[str, Any]]:
    """Khung SSE ⇒ [(tên sự kiện, dữ liệu)]."""
    import json

    out = []
    for block in response.text.split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.split("\n") if ": " in line and not line.startswith(":"))
        if "event" in lines:
            out.append((lines["event"], json.loads(lines["data"])))
    return out


def h1(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()
