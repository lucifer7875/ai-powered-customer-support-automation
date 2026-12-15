"""Change, forgot and reset password."""

import logging
from dataclasses import dataclass
from datetime import timedelta
from urllib.parse import urlencode

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError, ValidationError
from app.core.security import hash_password, hash_token, new_opaque_token, verify_password
from app.models.token import PasswordResetToken
from app.models.user import User
from app.services.session_tokens import revoke_sessions
from app.utils.time import as_utc, utc_now

logger = logging.getLogger(__name__)

MAX_RESET_EMAILS_PER_HOUR = 3


@dataclass
class ResetEmail:
    """What the route needs to send the reset email in the background."""

    to: str
    name: str
    link: str


def _set_password(user: User, new_password: str) -> None:
    """The user chose this password themselves, so no forced change is pending any more."""
    user.password_hash = hash_password(new_password)
    user.password_changed_at = utc_now()
    user.must_change_password = False


def change_password(
    db: Session,
    user: User,
    current_password: str,
    new_password: str,
    current_refresh_token: str | None,
) -> bool:
    """Change the logged-in user's password and log out their other sessions.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 400 INVALID_CURRENT_PASSWORD, 422 when the new password equals the current one.
    Clears the forced change flag. Returns True for the very first change of a new account (the
    route then sends the welcome email).
    """
    if not verify_password(current_password, user.password_hash):
        raise AppError(
            "Current password is incorrect.",
            code="INVALID_CURRENT_PASSWORD",
            # pragma: allowlist nextline secret
            field_errors={"current_password": "Current password is incorrect."},
        )
    if new_password == current_password:
        raise ValidationError(
            "Choose a new password.",
            # pragma: allowlist nextline secret
            field_errors={"new_password": "New password must be different from the current one."},
        )
    # A new account has never had its password changed; an admin reset sets the date.
    first_change = user.must_change_password and user.password_changed_at is None
    _set_password(user, new_password)
    keep = hash_token(current_refresh_token) if current_refresh_token else None
    revoke_sessions(db, user.id, keep_token_hash=keep)
    db.commit()
    return first_change


def forgot_password(db: Session, email: str) -> ResetEmail | None:
    """Create a reset token for an active user; None when nothing should be sent.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description The route answers 202 either way, so callers can't learn which emails exist.
    Older unused tokens stop working; at most 3 emails per user per hour.
    """
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active:
        return None

    now = utc_now()
    sent_last_hour = db.scalar(
        select(func.count())
        .select_from(PasswordResetToken)
        .where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.created_at > now - timedelta(hours=1),
        )
    )
    if (sent_last_hour or 0) >= MAX_RESET_EMAILS_PER_HOUR:
        logger.info("Reset email limit reached for user %s", user.id)
        return None

    # Only the newest link works.
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    token = new_opaque_token()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=now + timedelta(minutes=settings.reset_token_minutes),
        )
    )
    db.commit()
    link = f"{settings.frontend_url.rstrip('/')}/reset-password?{urlencode({'token': token})}"
    return ResetEmail(to=user.email, name=user.name, link=link)


def reset_password(db: Session, token: str, new_password: str) -> None:
    """Set a new password from a reset link; ends all sessions and clears the lockout.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 400 INVALID_RESET_TOKEN for an unknown, used or expired token. Also clears a
    pending forced change (the user chose this password).
    """
    stored = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(token))
    )
    user = db.get(User, stored.user_id) if stored else None
    if (
        stored is None
        or stored.used_at is not None
        or as_utc(stored.expires_at) <= utc_now()
        or user is None
        or not user.is_active
    ):
        raise AppError(
            "This reset link is invalid or has expired. Ask for a new one.",
            code="INVALID_RESET_TOKEN",
        )

    stored.used_at = utc_now()
    _set_password(user, new_password)
    user.failed_login_count = 0
    user.locked_until = None
    revoke_sessions(db, user.id)
    db.commit()
