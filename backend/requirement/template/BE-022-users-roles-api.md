# BE-022: Users and roles management API

| Field | Value |
| --- | --- |
| Ticket ID | BE-022 |
| Area | Backend |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase | Auth extension |
| Milestone | M1b: Auth ready |
| Priority | High |
| Estimate | 5 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-019, BE-020 |
| Blocks | FE-017, FE-018 |

## Source

- **Task:** Users and roles management API
- **Details:** Scope change requested by Hardik on 14-Dec-2026: separate auth microservice (login, change / forgot /
  reset password), users with predefined modules and rights, editable roles, Super Admin with all access.
- **Deliverable:** Admins manage users and roles through the API, guarded by the users / roles rights

## Goal

CRUD for users and roles with the safety rules that keep at least one Super Admin.

## Requirements

1. Users (`users.view` / `create` / `edit` / `delete`):
   - `GET /api/users` with `q` (name or email), `role_id`, `is_active`, paging; `GET /api/users/{id}`.
   - `POST /api/users` `{ name, email, role_id, password }` (password policy applies), 201.
   - `PUT /api/users/{id}` `{ name, email, role_id, is_active }`; deactivating revokes the user's sessions.
   - `DELETE /api/users/{id}`, 204.
   - 409 `DUPLICATE_EMAIL` (`field_errors.email`); 409 `LAST_SUPER_ADMIN` when the change would leave no active
     Super Admin; users cannot delete or deactivate themselves (409 `CANNOT_CHANGE_SELF`); only a Super Admin can
     assign the Super Admin role (403 `FORBIDDEN`).
2. Roles (`roles.view` / `create` / `edit` / `delete`):
   - `GET /api/roles` (with `user_count` and permission keys), `GET /api/roles/{id}`.
   - `POST /api/roles` `{ name, description, permissions: string[] }`, `PUT /api/roles/{id}`, `DELETE /api/roles/{id}`.
   - 409 `DUPLICATE_ROLE_NAME` (`field_errors.name`); 409 `SYSTEM_ROLE_LOCKED` when editing or deleting Super
     Admin; 409 `ROLE_IN_USE` when deleting a role that still has users; 422 for an unknown permission key.
3. `GET /api/permissions` (any logged-in user): modules with their rights and labels, in a fixed order, for the
   rights grid.

## Technical notes

- Responses never include `password_hash` or token data.
- List endpoints follow the existing rules: allowlisted sort, escaped search, `page_size` max 100.

## Out of scope

- Custom modules or rights (they are predefined). Audit log of changes.

## Acceptance criteria

- [ ] Every endpoint returns 401 without login and 403 without its right.
- [ ] The last active Super Admin cannot be deleted, deactivated or moved to another role.
- [ ] Super Admin role cannot be edited or deleted; a role with users cannot be deleted.

## Test plan

- pytest API tests for each rule and error code.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added / updated and passing
- [ ] No secrets committed; `.env.example` updated if new env vars
- [ ] Status and actual hours updated in the POC plan sheet
