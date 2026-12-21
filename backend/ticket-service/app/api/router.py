"""Collects all feature routers under the API prefix (/api). Add each new feature router here.

Every route under /api needs a login (`get_current_user`), so a new endpoint is never public by
mistake. Each route still adds its own right with `require_permission(...)` (BE-023 table).
"""

from typing import Any

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.api.routes import analytics, kb, tickets
from app.core.config import settings
from app.schemas.common import ErrorResponse

# Documents the login errors on every /api endpoint in Swagger.
_AUTH_ERRORS: dict[int | str, dict[str, Any]] = {
    401: {"model": ErrorResponse, "description": "Not logged in or session expired"},
    403: {"model": ErrorResponse, "description": "Missing the right for this action"},
}

api_router = APIRouter(
    prefix=settings.api_prefix,
    dependencies=[Depends(get_current_user)],
    responses=_AUTH_ERRORS,
)
api_router.include_router(tickets.router, prefix="/tickets", tags=["tickets"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
api_router.include_router(kb.router, prefix="/kb", tags=["knowledge base"])
