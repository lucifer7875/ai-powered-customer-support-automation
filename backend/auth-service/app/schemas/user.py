"""Request and response schemas for users."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import BaseSchema, SortOrder
from app.schemas.fields import Email, NewPassword
from app.schemas.role import RoleBrief

MAX_DB_INT = 2_147_483_647


class PasswordChoice(BaseModel):
    """A password typed by the admin, or `generate_password: true` to let the server make one.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Send exactly one of the two; the service answers 422 on `password` otherwise.
    Either way the password is emailed to the user, who must change it at the next login.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    password: NewPassword | None = None
    generate_password: bool = False


class UserCreate(PasswordChoice):
    """Body of `POST /api/users`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description New user with a role and a first password (typed or generated, see
    `PasswordChoice`).
    """

    name: str = Field(min_length=1, max_length=120)
    email: Email
    role_id: int = Field(ge=1, le=MAX_DB_INT)


class AdminPasswordReset(PasswordChoice):
    """Body of `POST /api/users/{id}/reset-password` (Super Admin only)."""


class UserUpdate(BaseModel):
    """Body of `PUT /api/users/{id}` (passwords change only through the password flows).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Name, email, role and active flag.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=120)
    email: Email
    role_id: int = Field(ge=1, le=MAX_DB_INT)
    is_active: bool


class UserSort(StrEnum):
    """Allowed values of the `sort` query param (allowlist, never a raw column name)."""

    NAME = "name"
    EMAIL = "email"
    CREATED_AT = "created_at"
    LAST_LOGIN_AT = "last_login_at"


class UserListQuery(BaseModel):
    """Filters and sort for `GET /api/users` (paging comes from `Pagination`).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Free-text `q` (name or email), role and active filters, sort and order.
    """

    q: str | None = Field(default=None, max_length=200, description="Search in name and email")
    role_id: int | None = Field(default=None, ge=1, le=MAX_DB_INT)
    is_active: bool | None = None
    sort: UserSort = UserSort.CREATED_AT
    order: SortOrder = SortOrder.DESC


class UserOut(BaseSchema):
    """A user as the API returns it: never the password hash or token data.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Profile, role, activity dates and whether the first password change is still
    pending.
    """

    id: int
    name: str
    email: str
    is_active: bool
    must_change_password: bool
    role: RoleBrief
    last_login_at: datetime | None
    created_at: datetime
    updated_at: datetime
