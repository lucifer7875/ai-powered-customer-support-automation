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
| `roles` | view, edit (roles are a fixed set: never added or deleted) |

**Seed** (`python -m app.services.seed`, runs on every container start, idempotent)
- Makes the permissions table match the code: inserts new keys, deletes keys removed from code (their role links
  go with them); Super Admin always gets all of them.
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
| POST | `/api/users` | `users.create` | 201 `UserOut` (login details emailed) | 409 `DUPLICATE_EMAIL`, 422 (also no or two password choices), 403 |
| PUT | `/api/users/{user_id}` | `users.edit` | 200 `UserOut` | 409 `DUPLICATE_EMAIL` / `LAST_SUPER_ADMIN` / `CANNOT_CHANGE_SELF`, 403, 404 |
| DELETE | `/api/users/{user_id}` | `users.delete` | 204 | 409 `LAST_SUPER_ADMIN` / `CANNOT_CHANGE_SELF`, 403, 404 |
| POST | `/api/users/{user_id}/reset-password` | `users.edit` + Super Admin | 204 (new password emailed) | 403, 404, 409 `CANNOT_CHANGE_SELF` / `USER_INACTIVE`, 422 |
| GET | `/api/roles` | `roles.view`, or any of `users.view` / `users.create` / `users.edit` (the user form's role picker) | 200 `RoleOut[]` (Super Admin first, then by name) | 401, 403 |
| GET | `/api/roles/{role_id}` | `roles.view` | 200 `RoleOut` | 404 |
| PUT | `/api/roles/{role_id}` | `roles.edit` | 200 `RoleOut` | 409 `SYSTEM_ROLE_LOCKED` / `DUPLICATE_ROLE_NAME`, 422 |
| GET | `/api/permissions` | logged in | 200 modules with `rights: [{key, right, label}]` | 401 |

- `UserCreate` `{name, email, role_id, password?, generate_password?}`: a typed password (policy applies) or
  `generate_password: true`, exactly one (else 422 on `password`). `AdminPasswordReset` takes the same two keys.
  `UserUpdate` `{name, email, role_id, is_active}` (no password: use the password flows).
- `UserOut`: `id, name, email, is_active, must_change_password, role {id, name, is_system}, last_login_at,
  created_at, updated_at`.
- Users list: `q` (name or email), `role_id`, `is_active`, `sort` = `name` / `email` / `created_at` /
  `last_login_at`, `order`, `page`, `page_size` (max 100).
- `RoleIn` `{name (2-50), description (max 200), permissions: string[]}` · `RoleOut` adds `id, is_system,
  user_count, created_at, updated_at`; keys always in grid order. Role names are unique ignoring case.

**Safety rules**
- At least one active Super Admin must remain (demote, deactivate or delete gives 409 `LAST_SUPER_ADMIN`).
- Users cannot deactivate or delete themselves (409 `CANNOT_CHANGE_SELF`).
- Only a Super Admin can assign the Super Admin role, or edit / delete a Super Admin user (403).
- Deactivating a user revokes their sessions at once.

**Passwords set by an admin** (create and Super Admin reset)
- Generated passwords: 12 characters from `secrets`, at least one of each kind the policy needs, no look-alikes
  (`generate_password()` in `app/core/password_policy.py`).
- The plain password is returned by the service only to put it in the email (background task); only its hash is
  stored and it is never logged.
- `must_change_password` is set. Until the user changes it, `/me` and the access token carry no rights, so both
  services answer 403 to everything except the auth endpoints. The frontend sends the user to `/set-password`.
- The first change of a new account (`password_changed_at` empty) sends the welcome email. A change after an admin
  reset does not. A reset link (forgot password) clears the flag too.
- Admin reset: Super Admin only, not on yourself or an inactive user. Ends the user's sessions, clears the lockout and
  cancels unused reset links.

**Emails** (`app/services/email_templates.py`, sent by `email_service.py`): account created (email + temporary
password + login button), password reset by admin, welcome, forgot-password link. One HTML layout (brand header,
white card, inline styles, tables for email clients) plus a plain-text version, all user values escaped, footer
"(c) <year> SupportDesk. All rights reserved." (`EMAIL_BRAND_NAME`). SMTP: `SMTP_USE_SSL` (port 465, e.g. Gmail) or
`SMTP_USE_TLS` (STARTTLS, 587); Docker Compose takes the `SMTP_*` keys from the root `.env`, else Mailpit.

## Files (in `backend/auth-service/`)
- `app/core/permissions.py`, `app/services/access.py`, `app/services/seed.py`
- `app/api/routes/users.py`, `app/api/routes/roles.py` (also `/api/permissions`)
- `app/services/user_service.py`, `app/services/role_service.py`
- `app/core/password_policy.py` (`generate_password`), `app/services/email_service.py`,
  `app/services/email_templates.py`
- `app/models/role.py`, `app/models/user.py`, `app/schemas/user.py`, `app/schemas/role.py`
- `alembic/versions/20261214_1545_a6dae3b6ce25_*.py`: all auth tables
- `alembic/versions/20261214_1800_b7c41e2f9a10_*.py`: `users.must_change_password`

## Security
- Responses never include `password_hash` or token data. Request bodies use `extra="forbid"` (no `is_system`).
- `sort` is an allowlist; `q` uses `icontains(..., autoescape=True)`, so `%` and `_` match literally.
- A role with `roles.edit` can grant any right, including `users.*` and `roles.*`: give it only to trusted admins.
- Emailing a password is a trade-off the product asked for: it is temporary (forced change at the next login, no
  rights until then) and email is sent over SSL / STARTTLS when configured.

## Testing
`tests/services/test_seed.py` (idempotent, new rights reach Super Admin, skipped admin cases),
`tests/api/test_users.py` and `tests/api/test_roles.py` (rights 401 / 403, filters, search escaping, every 409,
Super Admin rules, rights reaching a user at refresh, a user admin listing roles but not opening one, no add / delete
of roles (405)); `tests/services/test_seed.py` also covers removing a permission dropped from code.
`tests/api/test_user_passwords.py` (typed / generated first password and its email, forced change with empty rights,
welcome email only on the first change, Super Admin reset and its refusals, reset cancelling open links),
`tests/services/test_email.py` (escaping, copyright, SSL / STARTTLS / failure), `tests/core/test_password_policy.py`
(generated passwords pass the policy).

## Limitations
- No audit log of who changed a user or role.
- New rights need a code change in `app/core/permissions.py` (by design).

## Changelog
- 2026-12-14: Users, roles, rights and seed added (BE-019, BE-022; uncommitted, Phase 3).
- 2026-12-14: `GET /api/roles` also allowed with `users.view` / `users.create` / `users.edit` for the user form (FE-017, Phase 6).
- 2026-12-14: Roles are a fixed set (Phase 6): `POST /api/roles` and `DELETE /api/roles/{id}` removed, rights
  `roles.create` / `roles.delete` removed; the seed deletes permissions no longer in code.
- 2026-12-14: Auto-generated or typed first password, login-details email, forced password change at first login
  (`must_change_password`, no rights until done), welcome email, Super Admin password reset with email, branded HTML
  email templates, SMTP SSL for Gmail (Phase 6 review).
