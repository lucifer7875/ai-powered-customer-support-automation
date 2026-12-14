"""Request and response schemas for users."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import BaseSchema, SortOrder
from app.schemas.fields import Email, NewPassword
from app.schemas.role import RoleBrief

MAX_DB_INT = 2_147_483_647


class UserCreate(BaseModel):
    """Body of `POST /api/users`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description New user with a role and a first password that passes the policy.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=120)
    email: Email
    role_id: int = Field(ge=1, le=MAX_DB_INT)
    password: NewPassword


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
    @description Profile, role and activity dates.
    """

    id: int
    name: str
    email: str
    is_active: bool
    role: RoleBrief
    last_login_at: datetime | None
    created_at: datetime
    updated_at: datetime
