"""Users: list, create, edit, delete and admin password reset, with the Super Admin safety rules."""

from typing import Any

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, ForbiddenError, ValidationError
from app.core.password_policy import generate_password
from app.core.security import hash_password
from app.models.role import Role
from app.models.token import PasswordResetToken
from app.models.user import User
from app.schemas.common import SortOrder
from app.schemas.user import (
    AdminPasswordReset,
    PasswordChoice,
    UserCreate,
    UserListQuery,
    UserSort,
    UserUpdate,
)
from app.services.session_tokens import revoke_sessions
from app.utils.db import get_or_404
from app.utils.pagination import PageParams, paginate
from app.utils.time import utc_now

_SORT_COLUMNS = {
    UserSort.NAME: User.name,
    UserSort.EMAIL: User.email,
    UserSort.CREATED_AT: User.created_at,
    UserSort.LAST_LOGIN_AT: User.last_login_at,
}


def list_users(db: Session, filters: UserListQuery, pagination: PageParams) -> dict[str, Any]:
    """One page of users, filtered and sorted.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description `q` matches name or email (LIKE wildcards escaped); sort from an allowlist.
    """
    stmt = select(User).options(joinedload(User.role))
    if filters.q:
        # autoescape=True makes "%" and "_" in the search text match literally.
        stmt = stmt.where(
            or_(
                User.name.icontains(filters.q, autoescape=True),
                User.email.icontains(filters.q, autoescape=True),
            )
        )
    if filters.role_id is not None:
        stmt = stmt.where(User.role_id == filters.role_id)
    if filters.is_active is not None:
        stmt = stmt.where(User.is_active.is_(filters.is_active))

    sort_column = _SORT_COLUMNS[filters.sort]
    if filters.order == SortOrder.ASC:
        # id as tie-breaker keeps pages stable when sort values are equal.
        stmt = stmt.order_by(sort_column.asc(), User.id.asc())
    else:
        stmt = stmt.order_by(sort_column.desc(), User.id.desc())
    return paginate(db, stmt, pagination)


def get_user(db: Session, user_id: int) -> User:
    return get_or_404(db, User, user_id, "User")


def _check_unique_email(db: Session, email: str, user_id: int | None = None) -> None:
    stmt = select(User.id).where(User.email == email)
    if user_id is not None:
        stmt = stmt.where(User.id != user_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(
            "A user with this email already exists.",
            code="DUPLICATE_EMAIL",
            field_errors={"email": "A user with this email already exists."},
        )


def _load_role(db: Session, role_id: int, actor: User) -> Role:
    """The role to assign; only a Super Admin may assign the Super Admin role."""
    role = db.get(Role, role_id)
    if role is None:
        raise ValidationError("Role not found.", field_errors={"role_id": "Role not found."})
    if role.is_system and not actor.role.is_system:
        raise ForbiddenError("Only a Super Admin can assign the Super Admin role.")
    return role


def _check_can_manage(actor: User, target: User) -> None:
    """Only a Super Admin may change or delete a Super Admin user."""
    if target.role.is_system and not actor.role.is_system:
        raise ForbiddenError("Only a Super Admin can change a Super Admin user.")


def _ensure_other_super_admin(db: Session, target: User) -> None:
    """409 LAST_SUPER_ADMIN when `target` is the only active Super Admin left."""
    others = db.scalar(
        select(func.count())
        .select_from(User)
        .join(Role, User.role_id == Role.id)
        .where(Role.is_system.is_(True), User.is_active.is_(True), User.id != target.id)
    )
    if not others:
        raise ConflictError("At least one active Super Admin must remain.", code="LAST_SUPER_ADMIN")


def _chosen_password(data: PasswordChoice) -> str:
    """The typed password, or a generated one; 422 on `password` unless exactly one was chosen."""
    if data.generate_password and data.password:
        raise ValidationError(
            "Type a password or generate one, not both.",
            # pragma: allowlist nextline secret
            field_errors={"password": "Leave the password empty when it is generated."},
        )
    if data.generate_password:
        return generate_password()
    if not data.password:
        raise ValidationError(
            "Enter a password or generate one.",
            # pragma: allowlist nextline secret
            field_errors={"password": "Enter a password or choose to generate one."},
        )
    return data.password


def create_user(db: Session, data: UserCreate, actor: User) -> tuple[User, str]:
    """New active user who must change the password at the first login.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Returns the user and the plain first password (typed or generated) for the login
    email; only its hash is stored. 409 DUPLICATE_EMAIL, 422 unknown role or no password choice,
    403 when a non Super Admin assigns the Super Admin role.
    """
    _check_unique_email(db, data.email)
    role = _load_role(db, data.role_id, actor)
    password = _chosen_password(data)
    user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(password),
        role=role,
        must_change_password=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user, password


def update_user(db: Session, user_id: int, data: UserUpdate, actor: User) -> User:
    """Edit profile, role and active flag; deactivating ends the user's sessions at once.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 409 CANNOT_CHANGE_SELF (deactivate yourself), 409 LAST_SUPER_ADMIN, 409
    DUPLICATE_EMAIL, 403 for Super Admin users or role unless the actor is a Super Admin.
    """
    user = get_user(db, user_id)
    _check_can_manage(actor, user)
    if user.id == actor.id and not data.is_active:
        raise ConflictError("You can't deactivate your own account.", code="CANNOT_CHANGE_SELF")
    _check_unique_email(db, data.email, user.id)
    role = _load_role(db, data.role_id, actor)

    loses_super_admin = user.role.is_system and user.is_active
    loses_super_admin = loses_super_admin and (not role.is_system or not data.is_active)
    if loses_super_admin:
        _ensure_other_super_admin(db, user)

    if user.is_active and not data.is_active:
        revoke_sessions(db, user.id)
    user.name = data.name
    user.email = data.email
    user.role = role
    user.is_active = data.is_active
    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user_id: int, actor: User) -> None:
    """Delete a user (their tokens go with them).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 409 CANNOT_CHANGE_SELF, 409 LAST_SUPER_ADMIN, 403 for a Super Admin user unless
    the actor is a Super Admin.
    """
    user = get_user(db, user_id)
    if user.id == actor.id:
        raise ConflictError("You can't delete your own account.", code="CANNOT_CHANGE_SELF")
    _check_can_manage(actor, user)
    if user.role.is_system and user.is_active:
        _ensure_other_super_admin(db, user)
    db.delete(user)
    db.commit()


def reset_user_password(
    db: Session, user_id: int, data: AdminPasswordReset, actor: User
) -> tuple[User, str]:
    """A Super Admin sets a new temporary password for another user; returns it for the email.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 403 unless the actor is a Super Admin, 409 CANNOT_CHANGE_SELF (use Change
    password instead), 409 USER_INACTIVE (turn the account on first). Ends the user's
    sessions, clears the lockout, cancels open reset links and makes them choose their own
    password at the next login.
    """
    if not actor.role.is_system:
        raise ForbiddenError("Only a Super Admin can reset another user's password.")
    user = get_user(db, user_id)
    if user.id == actor.id:
        raise ConflictError("Use Change password for your own account.", code="CANNOT_CHANGE_SELF")
    if not user.is_active:
        raise ConflictError(
            "This account is inactive. Turn it on before resetting the password.",
            code="USER_INACTIVE",
        )
    password = _chosen_password(data)
    now = utc_now()
    user.password_hash = hash_password(password)
    user.password_changed_at = now
    user.must_change_password = True
    user.failed_login_count = 0
    user.locked_until = None
    # An old "forgot password" link must not undo this reset.
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    revoke_sessions(db, user.id)
    db.commit()
    db.refresh(user)
    return user, password
