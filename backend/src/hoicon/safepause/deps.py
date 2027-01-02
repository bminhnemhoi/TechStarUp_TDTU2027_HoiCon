"""Phần chung của mọi route `/v2`: lỗi có mã, phiên cookie, thiết bị khách, hạn mức, khung SSE."""

import hashlib
import json
import logging
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any

from fastapi import Depends, FastAPI, Request, Response, status
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import JSONResponse
from sqlalchemy import select
from starlette.exceptions import HTTPException

from hoicon.api.auth import SAFE_METHODS, require_same_origin
from hoicon.api.rate_limit import SlidingWindowLimit
from hoicon.api.routers.pairing import _client_key
from hoicon.config import get_settings
from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpSession, SpUser

logger = logging.getLogger(__name__)

PREFIX = "/v2"
SESSION_COOKIE = "sp_session"
DEVICE_COOKIE = "sp_device"
COOKIE_TTL = timedelta(days=30)
SSE_HEADERS = {"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"}
NOT_FOUND = "Không tìm thấy nội dung này."


class ApiError(Exception):
    """Lỗi hiện thẳng cho người dùng: `detail` là câu tiếng Việt, `code` là mã cho máy."""

    def __init__(self, status_code: int, code: str, detail: str, *, retry_after: int | None = None) -> None:
        super().__init__(code)
        self.status_code, self.code, self.detail = status_code, code, detail
        self.headers = {"Retry-After": str(retry_after)} if retry_after else None


def not_found(detail: str = NOT_FOUND) -> ApiError:
    return ApiError(status.HTTP_404_NOT_FOUND, "not_found", detail)


_STATUS_CODES = {401: "unauthorized", 403: "forbidden", 404: "not_found", 405: "method_not_allowed", 413: "too_large"}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse({"detail": exc.detail, "code": exc.code}, exc.status_code, headers=exc.headers)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException) -> Response:
        if not request.url.path.startswith(f"{PREFIX}/"):  # `/v1` giữ nguyên thân lỗi cũ
            return await http_exception_handler(request, exc)
        code = _STATUS_CODES.get(exc.status_code, "error")
        detail = NOT_FOUND if exc.status_code == 404 else str(exc.detail)
        return JSONResponse({"detail": detail, "code": code}, exc.status_code, headers=exc.headers)


def invalid_body(errors: list[dict[str, Any]]) -> JSONResponse:
    """422 của `/v2`: câu chung + tên ô sai, không lặp lại giá trị đã gửi (có thể là số điện thoại hay mật khẩu)."""
    fields = list(dict.fromkeys(str(e["loc"][1]) for e in errors if len(e["loc"]) > 1))
    return JSONResponse(
        {"detail": "Có ô chưa đúng. Bạn xem lại rồi gửi.", "code": "invalid", "fields": fields},
        status.HTTP_422_UNPROCESSABLE_CONTENT,
    )


# --- Token, cookie ---------------------------------------------------------------------------------------------------


def now() -> datetime:
    return datetime.now(UTC)


def new_token() -> tuple[str, str]:
    """⇒ (token 256 bit gửi ra ngoài, SHA-256 để lưu)."""
    token = secrets.token_urlsafe(32)
    return token, hash_token(token)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def set_cookie(response: Response, name: str, value: str) -> None:
    response.set_cookie(
        name,
        value,
        max_age=int(COOKIE_TTL.total_seconds()),
        path="/",
        httponly=True,
        samesite="lax",
        secure=not get_settings().is_dev_env,
    )


def same_origin(request: Request) -> None:
    """Lệnh ghi kèm cookie của ta phải đến từ trang của ta (dùng lại `require_same_origin` của `/v1`)."""
    if request.method in SAFE_METHODS or not (SESSION_COOKIE in request.cookies or DEVICE_COOKIE in request.cookies):
        return
    strict_same_origin(request)


def strict_same_origin(request: Request) -> None:
    """Đăng nhập/đăng ký: luôn đòi cùng nguồn, kẻo trang lạ đăng nhập nạn nhân vào tài khoản của nó rồi đọc lịch sử."""
    try:
        require_same_origin(request)
    except HTTPException:
        raise ApiError(
            403, "bad_origin", "Yêu cầu không đến từ trang SafePause. Bạn tải lại trang rồi thử lại."
        ) from None


# --- Người dùng ------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Actor:
    """Người đang gọi: tài khoản (`user`) hoặc khách nhận ra bằng băm cookie `sp_device`."""

    user: SpUser | None
    session_id: Any | None
    device_hash: str | None


def bearer_token(request: Request) -> str | None:
    """App điện thoại (spec 062) gửi `Authorization: Bearer <token phiên>` thay cookie. Trình duyệt không tự đính kèm
    header này sang trang khác nên không cần kiểm cùng nguồn; có Bearer thì bỏ qua cookie hoàn toàn."""
    scheme, _, value = request.headers.get("authorization", "").partition(" ")
    return value.strip() if scheme.lower() == "bearer" and value.strip() else None


async def get_actor(request: Request) -> Actor:
    bearer = bearer_token(request)
    if bearer is None:
        same_origin(request)
    device = request.cookies.get(DEVICE_COOKIE) if bearer is None else None
    device_hash = hash_token(device) if device and len(device) <= 100 else None
    token = bearer or request.cookies.get(SESSION_COOKIE)
    if not token or (bearer is None and len(token) > 100):
        return Actor(None, None, device_hash)
    async with get_sessionmaker()() as session:
        row = (
            await session.execute(
                select(SpUser, SpSession.id)
                .join(SpSession, SpSession.user_id == SpUser.id)
                .where(
                    SpSession.token_hash == hash_token(token),
                    SpSession.revoked_at.is_(None),
                    SpSession.expires_at > datetime.now(UTC),
                    SpUser.status == "active",
                )
            )
        ).one_or_none()
    if row is None and bearer is not None:
        # App tưởng mình còn đăng nhập: coi là khách thì lời nhắn báo người thân được nhận mà không tới ai.
        raise ApiError(401, "unauthorized", "Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.")
    return Actor(row[0], row[1], device_hash) if row else Actor(None, None, device_hash)


CurrentActor = Annotated[Actor, Depends(get_actor)]


async def get_user(actor: CurrentActor) -> SpUser:
    if actor.user is None:
        raise ApiError(401, "unauthorized", "Bạn cần đăng nhập để làm việc này.")
    return actor.user


async def get_admin(actor: CurrentActor) -> SpUser:
    if actor.user is None or actor.user.role != "admin":
        raise not_found()  # không để lộ là có trang quản trị
    return actor.user


CurrentUser = Annotated[SpUser, Depends(get_user)]
AdminUser = Annotated[SpUser, Depends(get_admin)]


def device_of(actor: Actor) -> tuple[str, str | None]:
    """⇒ (băm thiết bị, token mới cần đặt vào cookie `sp_device` hoặc None nếu máy đã có)."""
    if actor.device_hash is not None:
        return actor.device_hash, None
    token, digest = new_token()
    return digest, token


# --- Hạn mức ---------------------------------------------------------------------------------------------------------

_limits: dict[str, SlidingWindowLimit] = {}


def client_ip(request: Request) -> str:
    """IP khách do uvicorn đặt từ `X-Forwarded-For` của proxy tin cậy; IPv6 gộp theo /64."""
    return _client_key(request.client.host if request.client else "unknown")


def over_limit(bucket: str, key: str, limit: int, window_s: float, *, record: bool = True) -> int | None:
    """Ghi một lượt ⇒ số giây phải đợi nếu quá hạn mức, None nếu còn. `key` chỉ nằm trong bộ nhớ, đã băm.

    ponytail: đếm trong bộ nhớ một tiến trình (ADR-002), khởi động lại là đếm lại; chuyển sang DB khi chạy nhiều
    tiến trình."""
    window = _limits.get(bucket)
    if window is None:
        window = _limits[bucket] = SlidingWindowLimit(
            limit * get_settings().sp_limit_factor, window_s, max_tracked=20_000
        )
    # Khóa chỉ cần băm được, không cần là UUID.
    return window.retry_after(hash_token(key), record=record)  # type: ignore[arg-type]


def enforce(bucket: str, key: str, limit: int, window_s: float, detail: str | None = None) -> None:
    wait = over_limit(bucket, key, limit, window_s)
    if wait is not None:
        raise ApiError(
            429, "rate_limited", detail or "Bạn vừa thử nhiều lần. Đợi ít phút rồi thử lại.", retry_after=wait
        )


def forget_limit(bucket: str, key: str) -> None:
    if bucket in _limits:
        _limits[bucket].forget(hash_token(key))  # type: ignore[arg-type]


def reset_limits() -> None:
    _limits.clear()


# --- SSE -------------------------------------------------------------------------------------------------------------


def wants_sse(request: Request) -> bool:
    return "text/event-stream" in request.headers.get("accept", "")


def sse(event: str, data: Any) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"
