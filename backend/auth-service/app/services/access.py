"""Which permission keys a user's role grants."""

from app.core.permissions import all_permission_keys
from app.models.role import Role
from app.models.user import User


def permission_keys_for(role: Role) -> list[str]:
    """Permission keys of a role; the system role (Super Admin) always gets every key.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Keys like "tickets.view", always in grid order (app/core/permissions.py).
    """
    if role.is_system:
        return all_permission_keys()
    granted = {permission.key for permission in role.permissions}
    return [key for key in all_permission_keys() if key in granted]


def has_permission(user: User, key: str) -> bool:
    """True when the user's role grants `key` (Super Admin: always)."""
    return user.role.is_system or key in permission_keys_for(user.role)
