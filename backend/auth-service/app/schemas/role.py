"""Request and response schemas for roles and the permissions grid."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import BaseSchema


class RoleBrief(BaseSchema):
    """Role as shown inside a user (`me`, user list)."""

    id: int
    name: str
    is_system: bool


class RoleIn(BaseModel):
    """Body of `POST /api/roles` and `PUT /api/roles/{id}`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Name, description and the permission keys the role grants.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=50)
    description: str = Field(default="", max_length=200)
    permissions: list[str] = Field(default_factory=list, max_length=100)


class RoleOut(BaseModel):
    """One role with its permission keys and how many users have it.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Built by role_service.role_out(); Super Admin lists every key.
    """

    id: int
    name: str
    description: str
    is_system: bool
    permissions: list[str]
    user_count: int
    created_at: datetime
    updated_at: datetime


class RightOut(BaseModel):
    key: str
    right: str
    label: str


class PermissionModuleOut(BaseModel):
    """One row of the rights grid: a module and its rights, in fixed order."""

    key: str
    label: str
    rights: list[RightOut]
