"""Collects all feature routers under the API prefix (/api). Add each new feature router here."""

from fastapi import APIRouter

from app.api.routes import auth, roles, users
from app.core.config import settings

api_router = APIRouter(prefix=settings.api_prefix)
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(roles.router, prefix="/roles", tags=["roles"])
api_router.include_router(roles.permissions_router, prefix="/permissions", tags=["roles"])
