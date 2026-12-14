"""User endpoints: thin layer, the logic lives in user_service."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import DbSession, IdPath, Pagination, require_permission
from app.models.user import User
from app.schemas.common import ErrorResponse, Page
from app.schemas.user import UserCreate, UserListQuery, UserOut, UserUpdate
from app.services import user_service

router = APIRouter(responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}})

CanView = Annotated[User, Depends(require_permission("users.view"))]
CanCreate = Annotated[User, Depends(require_permission("users.create"))]
CanEdit = Annotated[User, Depends(require_permission("users.edit"))]
CanDelete = Annotated[User, Depends(require_permission("users.delete"))]


@router.get("", response_model=Page[UserOut])
def list_users(
    db: DbSession,
    pagination: Pagination,
    filters: Annotated[UserListQuery, Query()],
    _: CanView,
) -> dict[str, Any]:
    return user_service.list_users(db, filters, pagination)


@router.get("/{user_id}", response_model=UserOut, responses={404: {"model": ErrorResponse}})
def get_user(user_id: IdPath, db: DbSession, _: CanView) -> User:
    return user_service.get_user(db, user_id)


@router.post(
    "",
    response_model=UserOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorResponse}},
)
def create_user(data: UserCreate, db: DbSession, actor: CanCreate) -> User:
    return user_service.create_user(db, data, actor)


@router.put(
    "/{user_id}",
    response_model=UserOut,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def update_user(user_id: IdPath, data: UserUpdate, db: DbSession, actor: CanEdit) -> User:
    return user_service.update_user(db, user_id, data, actor)


@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def delete_user(user_id: IdPath, db: DbSession, actor: CanDelete) -> None:
    user_service.delete_user(db, user_id, actor)
