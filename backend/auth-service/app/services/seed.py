"""Idempotent start-up seed: permissions, Super Admin role, default roles, first Super Admin user.

Run with `python -m app.services.seed` (Docker runs it after `alembic upgrade head`).
"""

import logging

from pydantic import TypeAdapter
from pydantic import ValidationError as PydanticValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.password_policy import password_problems
from app.core.permissions import MODULES, RIGHT_LABELS, all_permission_keys, permission_key
from app.core.security import hash_password
from app.models.role import Permission, Role
from app.models.user import User
from app.schemas.fields import Email

logger = logging.getLogger(__name__)

# Same email check as the login form, so the seeded user can always log in.
_email_adapter = TypeAdapter(Email)

SUPER_ADMIN_ROLE = "Super Admin"

# Created once, on the first run only. Roles are a fixed set: admins may edit their rights, but
# roles are never added or deleted through the API.
DEFAULT_ROLES: dict[str, tuple[str, list[str]]] = {
    "Support Manager": (
        "Runs the support team: tickets, knowledge base and dashboard.",
        [
            permission_key(module.key, right)
            for module in MODULES
            if module.key in ("tickets", "kb", "dashboard")
            for right in module.rights
        ],
    ),
    "Support Agent": (
        "Handles tickets and reviews AI drafts.",
        ["tickets.view", "tickets.create", "tickets.review", "kb.view", "dashboard.view"],
    ),
    "Viewer": (
        "Read-only access to tickets, knowledge base and dashboard.",
        ["tickets.view", "kb.view", "dashboard.view"],
    ),
}


def _sync_permissions(db: Session) -> dict[str, Permission]:
    """Make the permissions table match the code: insert new keys, delete removed ones."""
    existing = {permission.key: permission for permission in db.scalars(select(Permission))}
    wanted = set(all_permission_keys())
    for key in list(existing):
        if key not in wanted:
            # Removed from code (e.g. roles.create): role links go with it (ON DELETE CASCADE).
            db.delete(existing.pop(key))
            logger.info("Removed permission %s (no longer in code)", key)
    for module in MODULES:
        for right in module.rights:
            key = permission_key(module.key, right)
            if key not in existing:
                label = f"{module.label}: {RIGHT_LABELS[right]}"
                existing[key] = Permission(module=module.key, right=right, key=key, label=label)
                db.add(existing[key])
    db.flush()
    return existing


def _create_default_roles(db: Session, permissions: dict[str, Permission]) -> None:
    for name, (description, keys) in DEFAULT_ROLES.items():
        role = Role(name=name, description=description, is_system=False)
        role.permissions = [permissions[key] for key in keys]
        db.add(role)


def _create_first_super_admin(db: Session, super_role: Role) -> None:
    has_super_admin = db.scalar(
        select(User.id).where(User.role_id == super_role.id, User.is_active.is_(True)).limit(1)
    )
    if has_super_admin:
        return
    if not settings.superadmin_email.strip() or not settings.superadmin_password:
        logger.warning("No Super Admin yet: set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD")
        return
    try:
        email = _email_adapter.validate_python(settings.superadmin_email.strip())
    except PydanticValidationError:
        logger.warning("SUPERADMIN_EMAIL is not a valid email address; user not created")
        return
    if password_problems(settings.superadmin_password):
        logger.warning("SUPERADMIN_PASSWORD does not meet the password policy; user not created")
        return
    if db.scalar(select(User.id).where(User.email == email)):
        logger.warning("SUPERADMIN_EMAIL already belongs to a user; not changed")
        return
    db.add(
        User(
            name=settings.superadmin_name,
            email=email,
            password_hash=hash_password(settings.superadmin_password),
            role=super_role,
        )
    )
    logger.info("Created the first Super Admin user")


def run_seed(db: Session) -> None:
    """Bring permissions and roles in line with the code; safe to run on every start.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Adds new permissions, keeps Super Admin holding all of them, creates the default
    roles on the first run and the first Super Admin user from settings when none exists.
    """
    permissions = _sync_permissions(db)

    super_role = db.scalar(select(Role).where(Role.is_system.is_(True)))
    first_run = super_role is None
    if super_role is None:
        super_role = Role(
            name=SUPER_ADMIN_ROLE, description="Full access to everything.", is_system=True
        )
        db.add(super_role)
    super_role.permissions = list(permissions.values())

    if first_run:
        _create_default_roles(db, permissions)

    db.flush()
    _create_first_super_admin(db, super_role)
    db.commit()


if __name__ == "__main__":
    from app.core.logging import setup_logging
    from app.db.session import SessionLocal

    setup_logging(settings.log_level)
    with SessionLocal() as session:
        run_seed(session)
