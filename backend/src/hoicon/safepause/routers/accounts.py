"""`/v2/auth`, `/v2/me`: đăng ký, đăng nhập, cài đặt, xuất và xóa dữ liệu."""

from typing import Any

from fastapi import APIRouter, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError

from hoicon.db.session import get_sessionmaker
from hoicon.domain.pii import mask_text
from hoicon.safepause import deps
from hoicon.safepause.deps import ApiError, CurrentActor, CurrentUser
from hoicon.safepause.models import SpPushSub, SpSession, SpUser
from hoicon.safepause.schemas import AppToken, DeleteMeIn, LoginIn, LogoutIn, Me, MePatch, PasswordIn, RegisterIn
from hoicon.safepause.services import accounts, consents

router = APIRouter(prefix="/v2", tags=["safepause: tài khoản"])

LOCK_AFTER, LOCK_S = 8, 15 * 60.0
REGISTER_PER_IP, LOGIN_PER_IP = 60, 300
HOUR = 3600.0
LOCKED = "Sai quá nhiều lần. Đợi 15 phút rồi thử lại."
WRONG = "Email hoặc mật khẩu chưa đúng."


def _failure_key(email: str, request: Request) -> str:
    return f"{email}|{deps.client_ip(request)}"


async def _check_password(user: SpUser | None, password: str, key: str) -> bool:
    """So mật khẩu, đếm lần sai theo email + IP. Đang bị khóa thì không so, kể cả khi mật khẩu đúng."""
    wait = deps.over_limit("login_failures", key, LOCK_AFTER, LOCK_S, record=False)
    if wait is not None:
        raise ApiError(429, "locked", LOCKED, retry_after=wait)
    if await accounts.verify_password(password, user.password_hash if user is not None else None):
        deps.forget_limit("login_failures", key)
        return True
    deps.over_limit("login_failures", key, LOCK_AFTER, LOCK_S)
    return False


@router.post("/auth/register", response_model=Me, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterIn, request: Request, response: Response) -> dict[str, Any]:
    deps.strict_same_origin(request)
    deps.enforce("register_ip", deps.client_ip(request), REGISTER_PER_IP, HOUR)
    password_hash = await accounts.hash_password(body.password)
    try:
        async with get_sessionmaker().begin() as session:
            user = SpUser(email=body.email, password_hash=password_hash, display_name=mask_text(body.display_name)[:40])
            session.add(user)
            await session.flush()
            await session.refresh(user)
            await consents.record(session, user.id, {"ai_processing": body.ai_processing, "history": True})
            token = accounts.open_session(session, user, request.headers.get("user-agent", ""))
            me = await accounts.me(session, user)
    except IntegrityError:
        raise ApiError(409, "email_taken", "Email này đã có tài khoản. Bạn đăng nhập nhé.") from None
    deps.set_cookie(response, deps.SESSION_COOKIE, token)
    return me


@router.post("/auth/login", response_model=Me)
async def login(body: LoginIn, request: Request, response: Response) -> dict[str, Any]:
    deps.strict_same_origin(request)
    token, me = await _sign_in(body, request)
    deps.set_cookie(response, deps.SESSION_COOKIE, token)
    return me


@router.post("/auth/app-token", response_model=AppToken)
async def app_token(body: LoginIn, request: Request) -> dict[str, Any]:
    """App SafePause trên Android (spec 062): cùng tài khoản, nhận token phiên trong thân trả về để gửi lại bằng
    `Authorization: Bearer`. Không đặt cookie nên không cần kiểm cùng nguồn; hạn mức, khóa sai mật khẩu như `/login`."""
    token, me = await _sign_in(body, request)
    return {"token": token, "me": me}


async def _sign_in(body: LoginIn, request: Request) -> tuple[str, dict[str, Any]]:
    deps.enforce("login_ip", deps.client_ip(request), LOGIN_PER_IP, HOUR)
    async with get_sessionmaker()() as session:
        user = await session.scalar(select(SpUser).where(SpUser.email == body.email))
    if not await _check_password(user, body.password, _failure_key(body.email, request)) or user is None:
        raise ApiError(401, "bad_credentials", WRONG)
    if user.status != "active":
        raise ApiError(403, "blocked", "Tài khoản này đang bị khóa. Bạn liên hệ SafePause để được giúp.")
    async with get_sessionmaker().begin() as session:
        user = await session.get_one(SpUser, user.id)
        token = accounts.open_session(session, user, request.headers.get("user-agent", ""))
        me = await accounts.me(session, user)
    return token, me


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(actor: CurrentActor, response: Response, body: LogoutIn | None = None) -> None:
    """Máy đang thoát thôi kêu cho người cũ, kể cả khi phiên vừa hết hạn: chỉ chính máy đó biết `endpoint` của nó. Chỉ
    gỡ đăng ký, không ghi rút đồng ý: thoát không phải là tắt."""
    async with get_sessionmaker().begin() as session:
        if actor.user is not None:
            await session.execute(
                update(SpSession).where(SpSession.id == actor.session_id).values(revoked_at=deps.now())
            )
        if body is not None and body.endpoint:
            drop = delete(SpPushSub).where(SpPushSub.endpoint == body.endpoint)
            await session.execute(drop if actor.user is None else drop.where(SpPushSub.user_id == actor.user.id))
    response.delete_cookie(deps.SESSION_COOKIE, path="/")


@router.post("/auth/password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(body: PasswordIn, request: Request, actor: CurrentActor, user: CurrentUser) -> None:
    if not await _check_password(user, body.current, _failure_key(user.email, request)):
        raise ApiError(401, "bad_credentials", "Mật khẩu hiện tại chưa đúng.")
    password_hash = await accounts.hash_password(body.new)
    async with get_sessionmaker().begin() as session:
        await session.execute(update(SpUser).where(SpUser.id == user.id).values(password_hash=password_hash))
        await accounts.revoke_sessions(session, user.id, keep=actor.session_id)


@router.get("/me", response_model=Me)
async def get_me(user: CurrentUser) -> dict[str, Any]:
    async with get_sessionmaker().begin() as session:
        return await accounts.me(session, user)


@router.patch("/me", response_model=Me)
async def update_me(body: MePatch, user: CurrentUser) -> dict[str, Any]:
    """`save_history` và `consents.history` là một: đổi cái nào thì cái kia đổi theo."""
    async with get_sessionmaker().begin() as session:
        row = await session.get_one(SpUser, user.id)
        if body.display_name is not None:
            row.display_name = mask_text(body.display_name)[:40]
        if body.large_text is not None:
            row.large_text = body.large_text
        choices = body.consents.model_dump(exclude_none=True) if body.consents is not None else {}
        if body.save_history is not None:
            choices["history"] = body.save_history
        if choices:
            await consents.record(session, row.id, choices)
        if "history" in choices:
            await accounts.set_history(session, row, choices["history"])
        if choices.get("push") is False:
            await session.execute(delete(SpPushSub).where(SpPushSub.user_id == row.id))
        return await accounts.me(session, row)


@router.get("/me/export")
async def export_me(user: CurrentUser) -> JSONResponse:
    async with get_sessionmaker()() as session:
        data = await accounts.export(session, user)
    return JSONResponse(data, headers={"Content-Disposition": 'attachment; filename="safepause-du-lieu-cua-toi.json"'})


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(body: DeleteMeIn, request: Request, response: Response, user: CurrentUser) -> None:
    if not await _check_password(user, body.password, _failure_key(user.email, request)):
        raise ApiError(401, "bad_credentials", "Mật khẩu chưa đúng nên tài khoản vẫn còn nguyên.")
    async with get_sessionmaker().begin() as session:
        await accounts.delete_account(session, user)
    response.delete_cookie(deps.SESSION_COOKIE, path="/")
