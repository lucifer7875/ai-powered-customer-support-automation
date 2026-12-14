"""Collects all feature routers under the API prefix (/api). Add each new feature router here."""

from fastapi import APIRouter

from app.api.routes import tickets
from app.core.config import settings

api_router = APIRouter(prefix=settings.api_prefix)
api_router.include_router(tickets.router, prefix="/tickets", tags=["tickets"])
