"""Collects all feature routers under the API prefix (/api).

Add a new feature router here, e.g.:
    from app.api.routes import tickets
    api_router.include_router(tickets.router, prefix="/tickets", tags=["tickets"])
"""

from fastapi import APIRouter

from app.core.config import settings

api_router = APIRouter(prefix=settings.api_prefix)
