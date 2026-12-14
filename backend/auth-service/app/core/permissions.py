"""The fixed list of modules and rights. Roles are editable sets of these rights.

A permission key is "<module>.<right>", e.g. "tickets.view". To add a right, add it here: the seed
inserts it on the next start and gives it to Super Admin automatically.
"""

from dataclasses import dataclass

RIGHT_LABELS: dict[str, str] = {
    "view": "View",
    "create": "Create",
    "edit": "Edit",
    "delete": "Delete",
    "review": "Review (approve, reject, resolve)",
}


@dataclass(frozen=True)
class Module:
    key: str
    label: str
    rights: tuple[str, ...]


# Order here is the order of the rights grid in the UI.
MODULES: tuple[Module, ...] = (
    Module("tickets", "Tickets", ("view", "create", "edit", "delete", "review")),
    Module("kb", "Knowledge base", ("view", "create", "edit", "delete")),
    Module("dashboard", "Dashboard", ("view",)),
    Module("users", "Users", ("view", "create", "edit", "delete")),
    # Roles are a fixed set (seeded); they can be viewed and edited, never added or deleted.
    Module("roles", "Roles", ("view", "edit")),
)


def permission_key(module: str, right: str) -> str:
    return f"{module}.{right}"


def all_permission_keys() -> list[str]:
    """Every permission key, in grid order.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Keys like "tickets.view" for every module and right.
    """
    keys: list[str] = []
    for module in MODULES:
        for right in module.rights:
            keys.append(permission_key(module.key, right))
    return keys
