"""User endpoints: thin layer, the logic lives in user_service."""

from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, Query, status

from app.api.deps import DbSession, IdPath, Pagination, require_permission
from app.models.user import User
from app.schemas.common import ErrorResponse, Page
from app.schemas.user import AdminPasswordReset, UserCreate, UserListQuery, UserOut, UserUpdate
from app.services import user_service
from app.services.email_service import send_account_created_email, send_admin_reset_email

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
def create_user(
    data: UserCreate, db: DbSession, actor: CanCreate, background_tasks: BackgroundTasks
) -> User:
    user, password = user_service.create_user(db, data, actor)
    # Sent after the response; the plain password lives only in this email.
    background_tasks.add_task(send_account_created_email, user.email, user.name, password)
    return user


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


@router.post(
    "/{user_id}/reset-password",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def reset_password(
    user_id: IdPath,
    data: AdminPasswordReset,
    db: DbSession,
    actor: CanEdit,
    background_tasks: BackgroundTasks,
) -> None:
    """Super Admin only (checked in the service): new temporary password, emailed to the user."""
    user, password = user_service.reset_user_password(db, user_id, data, actor)
    background_tasks.add_task(send_admin_reset_email, user.email, user.name, password)
