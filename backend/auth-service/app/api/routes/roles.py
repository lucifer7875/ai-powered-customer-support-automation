"""Role and permission endpoints: thin layer, the logic lives in role_service."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import (
    CurrentUser,
    DbSession,
    IdPath,
    require_any_permission,
    require_permission,
)
from app.models.user import User
from app.schemas.common import ErrorResponse
from app.schemas.role import PermissionModuleOut, RoleIn, RoleOut
from app.services import role_service

router = APIRouter(responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}})
permissions_router = APIRouter(responses={401: {"model": ErrorResponse}})

CanView = Annotated[User, Depends(require_permission("roles.view"))]
# The user form's role picker and filter need the role list too (FE-017),
# so user admins can read it.
CanList = Annotated[
    User,
    Depends(require_any_permission("roles.view", "users.view", "users.create", "users.edit")),
]
CanEdit = Annotated[User, Depends(require_permission("roles.edit"))]


@router.get("", response_model=list[RoleOut])
def list_roles(db: DbSession, _: CanList) -> list[RoleOut]:
    return role_service.list_roles(db)


@router.get("/{role_id}", response_model=RoleOut, responses={404: {"model": ErrorResponse}})
def get_role(role_id: IdPath, db: DbSession, _: CanView) -> RoleOut:
    return role_service.role_out(db, role_service.get_role(db, role_id))


@router.put(
    "/{role_id}",
    response_model=RoleOut,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def update_role(role_id: IdPath, data: RoleIn, db: DbSession, _: CanEdit) -> RoleOut:
    return role_service.role_out(db, role_service.update_role(db, role_id, data))


@permissions_router.get("", response_model=list[PermissionModuleOut])
def list_permissions(_: CurrentUser) -> list[PermissionModuleOut]:
    """Modules and rights for the rights grid (any logged-in user)."""
    return role_service.permission_modules()
