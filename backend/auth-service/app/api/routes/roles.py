"""Role and permission endpoints: thin layer, the logic lives in role_service."""

from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DbSession, IdPath, require_permission
from app.models.user import User
from app.schemas.common import ErrorResponse
from app.schemas.role import PermissionModuleOut, RoleIn, RoleOut
from app.services import role_service

router = APIRouter(responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}})
permissions_router = APIRouter(responses={401: {"model": ErrorResponse}})

CanView = Annotated[User, Depends(require_permission("roles.view"))]
CanCreate = Annotated[User, Depends(require_permission("roles.create"))]
CanEdit = Annotated[User, Depends(require_permission("roles.edit"))]
CanDelete = Annotated[User, Depends(require_permission("roles.delete"))]


@router.get("", response_model=list[RoleOut])
def list_roles(db: DbSession, _: CanView) -> list[RoleOut]:
    return role_service.list_roles(db)


@router.get("/{role_id}", response_model=RoleOut, responses={404: {"model": ErrorResponse}})
def get_role(role_id: IdPath, db: DbSession, _: CanView) -> RoleOut:
    return role_service.role_out(db, role_service.get_role(db, role_id))


@router.post(
    "",
    response_model=RoleOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorResponse}},
)
def create_role(data: RoleIn, db: DbSession, _: CanCreate) -> RoleOut:
    return role_service.role_out(db, role_service.create_role(db, data))


@router.put(
    "/{role_id}",
    response_model=RoleOut,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def update_role(role_id: IdPath, data: RoleIn, db: DbSession, _: CanEdit) -> RoleOut:
    return role_service.role_out(db, role_service.update_role(db, role_id, data))


@router.delete(
    "/{role_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def delete_role(role_id: IdPath, db: DbSession, _: CanDelete) -> None:
    role_service.delete_role(db, role_id)


@permissions_router.get("", response_model=list[PermissionModuleOut])
def list_permissions(_: CurrentUser) -> list[PermissionModuleOut]:
    """Modules and rights for the rights grid (any logged-in user)."""
    return role_service.permission_modules()
