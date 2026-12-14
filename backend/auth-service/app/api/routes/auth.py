"""Auth endpoints: thin layer, the logic lives in auth_service and password_service."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Cookie, Response, status

from app.api.cookies import clear_auth_cookies, set_auth_cookies
from app.api.deps import CurrentUser, DbSession
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MeResponse,
    MessageResponse,
    ResetPasswordRequest,
)
from app.schemas.common import ErrorResponse
from app.schemas.role import RoleBrief
from app.services import auth_service, password_service
from app.services.access import user_permission_keys
from app.services.email_service import send_reset_email, send_welcome_email

router = APIRouter()

RefreshCookie = Annotated[str | None, Cookie(alias="refresh_token")]

_FORGOT_MESSAGE = "If an account exists for this email, we have sent a reset link."


def _me(user: User) -> MeResponse:
    return MeResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=RoleBrief.model_validate(user.role),
        permissions=user_permission_keys(user),
        must_change_password=user.must_change_password,
    )


@router.post(
    "/login",
    response_model=MeResponse,
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        423: {"model": ErrorResponse},
    },
)
def login(data: LoginRequest, db: DbSession, response: Response) -> MeResponse:
    user, tokens = auth_service.login(db, data.email, data.password)
    set_auth_cookies(response, tokens)
    return _me(user)


@router.post("/refresh", response_model=MeResponse, responses={401: {"model": ErrorResponse}})
def refresh(db: DbSession, response: Response, refresh_token: RefreshCookie = None) -> MeResponse:
    user, tokens = auth_service.refresh(db, refresh_token)
    set_auth_cookies(response, tokens)
    return _me(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(db: DbSession, response: Response, refresh_token: RefreshCookie = None) -> None:
    auth_service.logout(db, refresh_token)
    clear_auth_cookies(response)


@router.get("/me", response_model=MeResponse, responses={401: {"model": ErrorResponse}})
def me(user: CurrentUser) -> MeResponse:
    return _me(user)


@router.post(
    "/change-password",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={400: {"model": ErrorResponse}, 401: {"model": ErrorResponse}},
)
def change_password(
    data: ChangePasswordRequest,
    db: DbSession,
    user: CurrentUser,
    background_tasks: BackgroundTasks,
    refresh_token: RefreshCookie = None,
) -> None:
    first_change = password_service.change_password(
        db, user, data.current_password, data.new_password, refresh_token
    )
    if first_change:
        background_tasks.add_task(send_welcome_email, user.email, user.name)


@router.post(
    "/forgot-password", status_code=status.HTTP_202_ACCEPTED, response_model=MessageResponse
)
def forgot_password(
    data: ForgotPasswordRequest, db: DbSession, background_tasks: BackgroundTasks
) -> MessageResponse:
    reset_email = password_service.forgot_password(db, data.email)
    if reset_email is not None:
        # Sent after the response, so timing does not reveal whether the email exists.
        background_tasks.add_task(
            send_reset_email, reset_email.to, reset_email.name, reset_email.link
        )
    return MessageResponse(message=_FORGOT_MESSAGE)


@router.post(
    "/reset-password",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={400: {"model": ErrorResponse}},
)
def reset_password(data: ResetPasswordRequest, db: DbSession, response: Response) -> None:
    password_service.reset_password(db, data.token, data.new_password)
    # Any old session in this browser ended with the reset.
    clear_auth_cookies(response)
