"""Login (with lockout), refresh-token rotation and logout."""

import logging
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ForbiddenError, LockedError, UnauthorizedError
from app.core.security import burn_password_check, hash_token, verify_password
from app.models.token import RefreshToken
from app.models.user import User
from app.services.session_tokens import SessionTokens, issue_session, revoke_sessions
from app.utils.time import as_utc, utc_now

logger = logging.getLogger(__name__)

MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 15

_BAD_LOGIN = "Email or password is incorrect."
_SESSION_ENDED = "Your session has ended. Please log in again."


def _is_locked(user: User) -> bool:
    return user.locked_until is not None and as_utc(user.locked_until) > utc_now()


def _record_failed_login(db: Session, user: User) -> None:
    """Count a wrong password; the 5th in a row locks the account for 15 minutes."""
    user.failed_login_count += 1
    if user.failed_login_count >= MAX_FAILED_LOGINS:
        user.locked_until = utc_now() + timedelta(minutes=LOCK_MINUTES)
        user.failed_login_count = 0
        logger.warning("User %s locked after %s failed logins", user.id, MAX_FAILED_LOGINS)
    db.commit()


def login(db: Session, email: str, password: str) -> tuple[User, SessionTokens]:
    """Check the credentials and start a session.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 401 INVALID_CREDENTIALS for a wrong email or password (same message, same time),
    423 ACCOUNT_LOCKED while locked, 403 ACCOUNT_DISABLED for an inactive user.
    """
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        # Spend the time of a real check so the response time does not reveal unknown emails.
        burn_password_check(password)
        raise UnauthorizedError(_BAD_LOGIN, code="INVALID_CREDENTIALS")

    if _is_locked(user):
        raise LockedError("Too many failed logins. Try again in 15 minutes.")

    if not verify_password(password, user.password_hash):
        _record_failed_login(db, user)
        raise UnauthorizedError(_BAD_LOGIN, code="INVALID_CREDENTIALS")

    if not user.is_active:
        raise ForbiddenError("Your account is disabled.", code="ACCOUNT_DISABLED")

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = utc_now()
    tokens = issue_session(db, user)
    db.commit()
    return user, tokens


def refresh(db: Session, raw_refresh_token: str | None) -> tuple[User, SessionTokens]:
    """Swap a valid refresh token for a new pair (rotation).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description A revoked token used again means it was stolen or replayed: all of that user's
    sessions are revoked. Every failure is 401 UNAUTHENTICATED.
    """
    if not raw_refresh_token:
        raise UnauthorizedError(_SESSION_ENDED)

    stored = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_refresh_token))
    )
    if stored is None:
        raise UnauthorizedError(_SESSION_ENDED)

    if stored.revoked_at is not None:
        logger.warning("Refresh token reuse for user %s; revoking all sessions", stored.user_id)
        revoke_sessions(db, stored.user_id)
        db.commit()
        raise UnauthorizedError(_SESSION_ENDED)

    user = db.get(User, stored.user_id)
    if as_utc(stored.expires_at) <= utc_now() or user is None or not user.is_active:
        raise UnauthorizedError(_SESSION_ENDED)

    stored.revoked_at = utc_now()
    tokens = issue_session(db, user)
    db.commit()
    return user, tokens


def logout(db: Session, raw_refresh_token: str | None) -> None:
    """Revoke the refresh token of this browser, if any (logout always succeeds)."""
    if not raw_refresh_token:
        return
    stored = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw_refresh_token))
    )
    if stored is not None and stored.revoked_at is None:
        stored.revoked_at = utc_now()
        db.commit()
