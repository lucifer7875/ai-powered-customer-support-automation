# Auth: users, roles and rights

Updated: 2026-12-14

## Overview
Rights are fixed in code (module x right). Roles are editable sets of rights; every user has one role. Super Admin is
a locked system role with every right. Login and sessions: [auth.md](auth.md).

## Why
Admins need to decide who can see or change tickets, the knowledge base, the dashboard, users and roles, without a
code change per role (BE-019, BE-022). Rights stay fixed so the code can check them by key.

## How it works
```mermaid
flowchart LR
  P[core/permissions.py MODULES] -- seed --> PT[(permissions)]
  PT --- RP[(role_permissions)] --- R[(roles)] --- U[(users)]
  Q[routes] -- require_permission key --> A[services/access.py] --> U
```

**Modules and rights** (key = `<module>.<right>`, e.g. `tickets.view`; 18 keys)

| Module | Rights |
| --- | --- |
| `tickets` | view, create, edit, delete, review (approve, reject, resolve) |
| `kb` | view, create, edit, delete |
| `dashboard` | view |
| `users` | view, create, edit, delete |
| `roles` | view, create, edit, delete |

**Seed** (`python -m app.services.seed`, runs on every container start, idempotent)
- Inserts permissions that are new in code; Super Admin always gets all of them.
- First run only: roles Support Manager (all tickets, kb, dashboard), Support Agent (`tickets.view`, `create`,
  `review`, `kb.view`, `dashboard.view`), Viewer (the three `.view` rights). Later admin edits are never reset.
- First Super Admin user from `SUPERADMIN_NAME` / `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD`, only when no active
  Super Admin exists. Skipped with a warning when the values are missing, the email is invalid, the password
  breaks the policy, or the email already belongs to a user.

**Checks**: `require_permission("<key>")` gives 401 without a login and 403 `FORBIDDEN` without the right. Super
Admin passes every check. Rights are read from the database on each request in this service.

## API
| Method | Path | Right | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/users` | `users.view` | 200 `Page[UserOut]` | 401, 403, 422 |
| GET | `/api/users/{user_id}` | `users.view` | 200 `UserOut` | 404 |
| POST | `/api/users` | `users.create` | 201 `UserOut` | 409 `DUPLICATE_EMAIL`, 422, 403 |
| PUT | `/api/users/{user_id}` | `users.edit` | 200 `UserOut` | 409 `DUPLICATE_EMAIL` / `LAST_SUPER_ADMIN` / `CANNOT_CHANGE_SELF`, 403, 404 |
| DELETE | `/api/users/{user_id}` | `users.delete` | 204 | 409 `LAST_SUPER_ADMIN` / `CANNOT_CHANGE_SELF`, 403, 404 |
| GET | `/api/roles` | `roles.view` | 200 `RoleOut[]` (Super Admin first, then by name) | 401, 403 |
| GET | `/api/roles/{role_id}` | `roles.view` | 200 `RoleOut` | 404 |
| POST | `/api/roles` | `roles.create` | 201 `RoleOut` | 409 `DUPLICATE_ROLE_NAME`, 422 unknown key |
| PUT | `/api/roles/{role_id}` | `roles.edit` | 200 `RoleOut` | 409 `SYSTEM_ROLE_LOCKED` / `DUPLICATE_ROLE_NAME`, 422 |
| DELETE | `/api/roles/{role_id}` | `roles.delete` | 204 | 409 `SYSTEM_ROLE_LOCKED` / `ROLE_IN_USE` |
| GET | `/api/permissions` | logged in | 200 modules with `rights: [{key, right, label}]` | 401 |

- `UserCreate` `{name, email, role_id, password}` (policy applies) · `UserUpdate` `{name, email, role_id,
  is_active}` (no password: use the password flows).
- `UserOut`: `id, name, email, is_active, role {id, name, is_system}, last_login_at, created_at, updated_at`.
- Users list: `q` (name or email), `role_id`, `is_active`, `sort` = `name` / `email` / `created_at` /
  `last_login_at`, `order`, `page`, `page_size` (max 100).
- `RoleIn` `{name (2-50), description (max 200), permissions: string[]}` · `RoleOut` adds `id, is_system,
  user_count, created_at, updated_at`; keys always in grid order. Role names are unique ignoring case.

**Safety rules**
- At least one active Super Admin must remain (demote, deactivate or delete gives 409 `LAST_SUPER_ADMIN`).
- Users cannot deactivate or delete themselves (409 `CANNOT_CHANGE_SELF`).
- Only a Super Admin can assign the Super Admin role, or edit / delete a Super Admin user (403).
- Deactivating a user revokes their sessions at once.

## Files (in `backend/auth-service/`)
- `app/core/permissions.py`, `app/services/access.py`, `app/services/seed.py`
- `app/api/routes/users.py`, `app/api/routes/roles.py` (also `/api/permissions`)
- `app/services/user_service.py`, `app/services/role_service.py`
- `app/models/role.py`, `app/models/user.py`, `app/schemas/user.py`, `app/schemas/role.py`
- `alembic/versions/20261214_1545_a6dae3b6ce25_*.py`: all auth tables

## Security
- Responses never include `password_hash` or token data. Request bodies use `extra="forbid"` (no `is_system`).
- `sort` is an allowlist; `q` uses `icontains(..., autoescape=True)`, so `%` and `_` match literally.
- A role with `roles.edit` can grant any right, including `users.*` and `roles.*`: give it only to trusted admins.

## Testing
`tests/services/test_seed.py` (idempotent, new rights reach Super Admin, skipped admin cases),
`tests/api/test_users.py` and `tests/api/test_roles.py` (rights 401 / 403, filters, search escaping, every 409,
Super Admin rules, rights reaching a user at refresh).

## Limitations
- No audit log of who changed a user or role.
- New rights need a code change in `app/core/permissions.py` (by design).

## Changelog
- 2026-12-14: Users, roles, rights and seed added (BE-019, BE-022; uncommitted, Phase 3).
