"""Issuing and revoking the tokens of a login session."""

from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_token, new_opaque_token
from app.models.token import RefreshToken
from app.models.user import User
from app.services.access import user_permission_keys
from app.utils.time import utc_now


@dataclass
class SessionTokens:
    """Raw token values for the cookies; only the refresh token's hash is stored."""

    access_token: str
    refresh_token: str


def issue_session(db: Session, user: User) -> SessionTokens:
    """New access token (current rights, none while a password change is pending) and refresh token.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Caller commits.
    """
    refresh_token = new_opaque_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(refresh_token),
            expires_at=utc_now() + timedelta(days=settings.refresh_token_days),
        )
    )
    access_token = create_access_token(user.id, user.role.name, user_permission_keys(user))
    return SessionTokens(access_token=access_token, refresh_token=refresh_token)


def revoke_sessions(db: Session, user_id: int, keep_token_hash: str | None = None) -> None:
    """Revoke every live refresh token of a user, optionally keeping the current one.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Used on deactivate, password change / reset and refresh-token reuse.
    Caller commits.
    """
    stmt = (
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=utc_now())
    )
    if keep_token_hash:
        stmt = stmt.where(RefreshToken.token_hash != keep_token_hash)
    db.execute(stmt)
