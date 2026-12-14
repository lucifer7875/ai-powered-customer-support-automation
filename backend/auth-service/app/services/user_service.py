"""Users: list, create, edit, delete, with the Super Admin safety rules."""

from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, ForbiddenError, ValidationError
from app.core.security import hash_password
from app.models.role import Role
from app.models.user import User
from app.schemas.common import SortOrder
from app.schemas.user import UserCreate, UserListQuery, UserSort, UserUpdate
from app.services.session_tokens import revoke_sessions
from app.utils.db import get_or_404
from app.utils.pagination import PageParams, paginate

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


def create_user(db: Session, data: UserCreate, actor: User) -> User:
    """New active user with a hashed password.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 409 DUPLICATE_EMAIL, 422 unknown role, 403 when a non Super Admin assigns the
    Super Admin role.
    """
    _check_unique_email(db, data.email)
    role = _load_role(db, data.role_id, actor)
    user = User(
        name=data.name, email=data.email, password_hash=hash_password(data.password), role=role
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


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
