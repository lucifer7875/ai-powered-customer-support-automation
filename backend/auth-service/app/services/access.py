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


def user_permission_keys(user: User) -> list[str]:
    """Keys the user may use right now: none until they chose their own password.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Goes into the access token (read by the ticket service) and `/me`, so a user
    with a pending password change gets 403 everywhere, Super Admin included.
    """
    if user.must_change_password:
        return []
    return permission_keys_for(user.role)


def has_permission(user: User, key: str) -> bool:
    """True when the user may use `key` now (Super Admin: always, once the password is theirs)."""
    return key in user_permission_keys(user)
