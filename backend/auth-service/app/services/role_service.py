"""Roles: list, create, edit, delete; plus the fixed permissions grid."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, ValidationError
from app.core.permissions import MODULES, RIGHT_LABELS, permission_key
from app.models.role import Permission, Role
from app.models.user import User
from app.schemas.role import PermissionModuleOut, RightOut, RoleIn, RoleOut
from app.services.access import permission_keys_for
from app.utils.db import get_or_404

_LOCKED = "Super Admin always has full access and can't be changed."


def _user_count(db: Session, role_id: int) -> int:
    return db.scalar(select(func.count()).select_from(User).where(User.role_id == role_id)) or 0


def role_out(db: Session, role: Role) -> RoleOut:
    """Response shape of a role: permission keys and user count."""
    return RoleOut(
        id=role.id,
        name=role.name,
        description=role.description or "",
        is_system=role.is_system,
        permissions=permission_keys_for(role),
        user_count=_user_count(db, role.id),
        created_at=role.created_at,
        updated_at=role.updated_at,
    )


def list_roles(db: Session) -> list[RoleOut]:
    """All roles, Super Admin first, then by name (a short list, so no paging)."""
    roles = db.scalars(select(Role).order_by(Role.is_system.desc(), Role.name)).all()
    return [role_out(db, role) for role in roles]


def get_role(db: Session, role_id: int) -> Role:
    return get_or_404(db, Role, role_id, "Role")


def _check_unique_name(db: Session, name: str, role_id: int | None = None) -> None:
    stmt = select(Role.id).where(func.lower(Role.name) == name.lower())
    if role_id is not None:
        stmt = stmt.where(Role.id != role_id)
    if db.scalar(stmt) is not None:
        raise ConflictError(
            "A role with this name already exists.",
            code="DUPLICATE_ROLE_NAME",
            field_errors={"name": "A role with this name already exists."},
        )


def _load_permissions(db: Session, keys: list[str]) -> list[Permission]:
    """Permissions for the given keys; 422 when any key is unknown."""
    wanted = set(keys)
    found = db.scalars(select(Permission).where(Permission.key.in_(wanted))).all()
    unknown = wanted - {permission.key for permission in found}
    if unknown:
        raise ValidationError(
            "Some permissions do not exist.",
            field_errors={"permissions": f"Unknown permission: {', '.join(sorted(unknown))}"},
        )
    return list(found)


def create_role(db: Session, data: RoleIn) -> Role:
    """New editable role (never a system role).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 409 DUPLICATE_ROLE_NAME, 422 for unknown permission keys.
    """
    _check_unique_name(db, data.name)
    role = Role(name=data.name, description=data.description, is_system=False)
    role.permissions = _load_permissions(db, data.permissions)
    db.add(role)
    db.commit()
    db.refresh(role)
    return role


def update_role(db: Session, role_id: int, data: RoleIn) -> Role:
    """Rename a role or change its rights; users get the new rights at their next refresh.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 409 SYSTEM_ROLE_LOCKED for Super Admin, 409 DUPLICATE_ROLE_NAME.
    """
    role = get_role(db, role_id)
    if role.is_system:
        raise ConflictError(_LOCKED, code="SYSTEM_ROLE_LOCKED")
    _check_unique_name(db, data.name, role_id)
    role.name = data.name
    role.description = data.description
    role.permissions = _load_permissions(db, data.permissions)
    db.commit()
    db.refresh(role)
    return role


def delete_role(db: Session, role_id: int) -> None:
    """Delete a role that no user has.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description 409 SYSTEM_ROLE_LOCKED for Super Admin, 409 ROLE_IN_USE while users have it.
    """
    role = get_role(db, role_id)
    if role.is_system:
        raise ConflictError(_LOCKED, code="SYSTEM_ROLE_LOCKED")
    if _user_count(db, role.id) > 0:
        raise ConflictError(
            "This role still has users. Move them to another role first.", code="ROLE_IN_USE"
        )
    db.delete(role)
    db.commit()


def permission_modules() -> list[PermissionModuleOut]:
    """The fixed modules and rights, in grid order (from code, not the database)."""
    modules: list[PermissionModuleOut] = []
    for module in MODULES:
        rights = [
            RightOut(key=permission_key(module.key, right), right=right, label=RIGHT_LABELS[right])
            for right in module.rights
        ]
        modules.append(PermissionModuleOut(key=module.key, label=module.label, rights=rights))
    return modules
