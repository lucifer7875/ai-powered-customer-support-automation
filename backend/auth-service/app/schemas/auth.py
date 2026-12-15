"""Request and response schemas for login, session and password flows."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.fields import Email, NewPassword, TypedPassword
from app.schemas.role import RoleBrief


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: Email
    password: TypedPassword


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: TypedPassword
    new_password: NewPassword


class ForgotPasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: Email


class ResetPasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str = Field(min_length=1, max_length=200)
    new_password: NewPassword


class MeResponse(BaseModel):
    """The logged-in user, their role and the permission keys the UI uses to show or hide things.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description `{ id, name, email, role: { id, name, is_system }, permissions,
    must_change_password }`; permissions is empty while the password change is pending.
    """

    id: int
    name: str
    email: str
    role: RoleBrief
    permissions: list[str]
    # True: the UI sends the user to "choose your password" and the APIs refuse everything else.
    must_change_password: bool


class MessageResponse(BaseModel):
    message: str
