# BE-019: Users, roles and predefined permissions: data model and seed

| Field | Value |
| --- | --- |
| Ticket ID | BE-019 |
| Area | Backend |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase | Auth extension |
| Milestone | M1b: Auth ready |
| Priority | High |
| Estimate | 5 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-018 |
| Blocks | BE-020, BE-022 |

## Source

- **Task:** Users, roles and predefined permissions: data model and seed
- **Details:** Scope change requested by Hardik on 14-Dec-2026: separate auth microservice (login, change / forgot /
  reset password), users with predefined modules and rights, editable roles, Super Admin with all access.
- **Deliverable:** Auth tables migrated; predefined modules / rights, Super Admin and default roles seeded

## Goal

Store users, editable roles and the fixed list of modules and rights, with a Super Admin that always has every
right.

## Requirements

1. Tables:
   - `users`: id, name, email (lowercase, unique), password_hash, role_id, is_active, failed_login_count,
     locked_until, last_login_at, password_changed_at, created_at, updated_at.
   - `roles`: id, name (unique), description, is_system, created_at, updated_at.
   - `permissions`: id, module, right, key (unique, e.g. `tickets.view`), label.
   - `role_permissions`: role_id, permission_id.
   - `refresh_tokens`: id, user_id, token_hash, expires_at, revoked_at, created_at.
   - `password_reset_tokens`: id, user_id, token_hash, expires_at, used_at, created_at.
2. Predefined modules and rights (fixed in code, `app/core/permissions.py`; not editable through the API):

   | Module | Rights |
   | --- | --- |
   | `tickets` | view, create, edit, delete, review (approve / reject / resolve) |
   | `kb` | view, create, edit, delete |
   | `dashboard` | view |
   | `users` | view, create, edit, delete |
   | `roles` | view, create, edit, delete |

3. Seed (idempotent, runs on every start): inserts missing permissions; role `Super Admin` (`is_system = true`)
   always holds every permission, including ones added later; default editable roles:
   - Support Manager: all of tickets, kb, dashboard.
   - Support Agent: `tickets.view`, `tickets.create`, `tickets.review`, `kb.view`, `dashboard.view`.
   - Viewer: every `.view` right except users and roles.
4. First Super Admin user from `SUPERADMIN_NAME` / `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD`, only when no
   active Super Admin exists; never overwrites an existing user.

## Technical notes

- Default roles are created once; later edits by an admin are never reset by the seed.
- Passwords hashed with argon2 (`pwdlib`); the seed password must pass the password policy (BE-021).

## Out of scope

- API endpoints (BE-020, BE-022).

## Acceptance criteria

- [ ] Running the seed twice creates no duplicates and does not undo role edits.
- [ ] Super Admin holds every permission; a newly added permission key is given to it on the next start.
- [ ] Migration upgrades and downgrades cleanly on Postgres; `alembic check` shows no drift.

## Test plan

- pytest: seed idempotency, Super Admin permission set, first-user creation rules.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added / updated and passing
- [ ] No secrets committed; `.env.example` updated if new env vars
- [ ] Status and actual hours updated in the POC plan sheet
