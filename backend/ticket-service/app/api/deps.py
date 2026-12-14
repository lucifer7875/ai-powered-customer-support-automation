"""Shared FastAPI dependencies. Import these in routes instead of calling Depends() each time."""

from collections.abc import Callable
from typing import Annotated

from fastapi import Cookie, Depends, Path
from sqlalchemy.orm import Session

from app.core.auth import TokenUser, decode_access_token
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.db.session import get_db
from app.utils.pagination import PageParams, get_page_params

DbSession = Annotated[Session, Depends(get_db)]
Pagination = Annotated[PageParams, Depends(get_page_params)]

# Largest value of a PostgreSQL INTEGER column.
# Bigger ids would fail in the database, so reject them early with a 422.
MAX_DB_INT = 2_147_483_647

# Path id of any resource, e.g. `ticket_id: IdPath`.
IdPath = Annotated[int, Path(ge=1, le=MAX_DB_INT)]


def get_current_user(access_token: Annotated[str | None, Cookie()] = None) -> TokenUser:
    """The logged-in user from the `access_token` cookie (set by the auth service), or 401.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 401 UNAUTHENTICATED when the cookie is missing or the token is not valid.
    """
    if not access_token:
        raise UnauthorizedError("Please log in.")
    return decode_access_token(access_token)


CurrentUser = Annotated[TokenUser, Depends(get_current_user)]


def require_permission(key: str) -> Callable[[TokenUser], TokenUser]:
    """Dependency factory: `dependencies=[Depends(require_permission("tickets.view"))]`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 403 FORBIDDEN when the token's permissions lack `key`. Super Admin tokens carry
    every key, so no special case is needed here.
    """

    def check(user: CurrentUser) -> TokenUser:
        if key not in user.permissions:
            raise ForbiddenError("You don't have permission to do this.")
        return user

    return check
