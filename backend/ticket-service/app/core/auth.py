"""Check the auth service's access token (RS256) and read who the user is and what they may do.

The ticket service never sees the private key or the auth database: it only verifies the
signature with the public key. The token carries the user's permission keys, e.g. "tickets.view".
"""

import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import jwt

from app.core.config import settings
from app.core.exceptions import ServiceUnavailableError, UnauthorizedError

logger = logging.getLogger(__name__)

ALGORITHM = "RS256"

SESSION_EXPIRED = "Your session has expired. Please log in again."


@dataclass(frozen=True)
class TokenUser:
    """The logged-in user, as told by a valid access token.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description User id, role name and the set of permission keys from the token.
    """

    id: int
    role: str
    permissions: frozenset[str]


@lru_cache
def _public_key() -> str:
    # Read once and kept in memory. A failed read is not cached, so a later request retries.
    return Path(settings.jwt_public_key_path).read_text()


def _load_public_key() -> str:
    try:
        return _public_key()
    except OSError as exc:
        # Our own setup problem (key not shared yet), not the user's fault: 503, not 401.
        logger.error("Cannot read the JWT public key at %s", settings.jwt_public_key_path)
        raise ServiceUnavailableError(
            "Login check is not available right now. Please try again later."
        ) from exc


def _user_from_payload(payload: dict[str, Any]) -> TokenUser:
    """Build a TokenUser, or 401 when a claim has the wrong type."""
    user_id = payload.get("sub")
    role = payload.get("role")
    permissions = payload.get("permissions")
    if not isinstance(user_id, str) or not user_id.isdigit():
        raise UnauthorizedError(SESSION_EXPIRED)
    if not isinstance(role, str) or not isinstance(permissions, list):
        raise UnauthorizedError(SESSION_EXPIRED)
    # Every permission must be text, e.g. "tickets.view".
    for permission in permissions:
        if not isinstance(permission, str):
            raise UnauthorizedError(SESSION_EXPIRED)
    return TokenUser(id=int(user_id), role=role, permissions=frozenset(permissions))


def decode_access_token(token: str) -> TokenUser:
    """Verify signature, algorithm, issuer and expiry, then return the user.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 401 UNAUTHENTICATED for any bad token (wrong key, expired, tampered, wrong
    issuer or claims); 503 when the public key file cannot be read.
    """
    public_key = _load_public_key()
    try:
        payload = jwt.decode(
            token,
            public_key,
            # Only RS256: a token that claims another algorithm (e.g. "none", HS256) is rejected.
            algorithms=[ALGORITHM],
            issuer=settings.jwt_issuer,
            options={"require": ["exp", "sub", "iss"]},
        )
    except jwt.PyJWTError as exc:
        raise UnauthorizedError(SESSION_EXPIRED) from exc
    return _user_from_payload(payload)
