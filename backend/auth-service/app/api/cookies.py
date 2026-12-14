"""Auth cookies: httpOnly, SameSite=Lax; Secure when COOKIE_SECURE=true (HTTPS)."""

from fastapi import Response

from app.core.config import settings
from app.services.session_tokens import SessionTokens

ACCESS_COOKIE = "access_token"
REFRESH_COOKIE = "refresh_token"
# The refresh token is only sent to the auth endpoints, never to the ticket service.
REFRESH_COOKIE_PATH = f"{settings.api_prefix}/auth"


def set_auth_cookies(response: Response, tokens: SessionTokens) -> None:
    """Put both tokens in httpOnly cookies (JavaScript can never read them).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description access_token on "/", refresh_token only on /api/auth.
    """
    response.set_cookie(
        ACCESS_COOKIE,
        tokens.access_token,
        max_age=settings.access_token_minutes * 60,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
    response.set_cookie(
        REFRESH_COOKIE,
        tokens.refresh_token,
        max_age=settings.refresh_token_days * 24 * 60 * 60,
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def clear_auth_cookies(response: Response) -> None:
    """Remove both cookies (same path and flags as when they were set)."""
    for name, path in ((ACCESS_COOKIE, "/"), (REFRESH_COOKIE, REFRESH_COOKIE_PATH)):
        response.delete_cookie(
            name, path=path, httponly=True, secure=settings.cookie_secure, samesite="lax"
        )
