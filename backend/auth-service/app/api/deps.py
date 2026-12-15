"""Shared FastAPI dependencies. Import these in routes instead of calling Depends() each time."""

from collections.abc import Callable
from typing import Annotated

from fastapi import Cookie, Depends, Path
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User
from app.services.access import has_permission
from app.utils.pagination import PageParams, get_page_params

DbSession = Annotated[Session, Depends(get_db)]
Pagination = Annotated[PageParams, Depends(get_page_params)]

# Largest value of a PostgreSQL INTEGER column.
# Bigger ids would fail in the database, so reject them early with a 422.
MAX_DB_INT = 2_147_483_647

# Path id of any resource, e.g. `ticket_id: IdPath`.
IdPath = Annotated[int, Path(ge=1, le=MAX_DB_INT)]


def get_current_user(db: DbSession, access_token: Annotated[str | None, Cookie()] = None) -> User:
    """The logged-in user from the `access_token` cookie, or 401.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Verifies the token, then loads the user so a deactivated user is rejected at once.
    """
    if not access_token:
        raise UnauthorizedError("Please log in.")
    payload = decode_access_token(access_token)
    try:
        user_id = int(payload["sub"])
    except ValueError as exc:
        raise UnauthorizedError("Please log in.") from exc
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("Please log in.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_permission(key: str) -> Callable[[User], User]:
    """Dependency factory: `user: Annotated[User, Depends(require_permission("users.view"))]`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 403 FORBIDDEN when the user's role lacks `key`; Super Admin always passes.
    """

    def check(user: CurrentUser) -> User:
        if not has_permission(user, key):
            raise ForbiddenError("You don't have permission to do this.")
        return user

    return check


def require_any_permission(*keys: str) -> Callable[[User], User]:
    """Dependency factory like `require_permission`, passing when the role has any of `keys`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Used where one screen needs data owned by another module, e.g. the user form's
    role picker reads `GET /api/roles` with `users.view` / `users.create` / `users.edit`.
    """

    def check(user: CurrentUser) -> User:
        if not any(has_permission(user, key) for key in keys):
            raise ForbiddenError("You don't have permission to do this.")
        return user

    return check
