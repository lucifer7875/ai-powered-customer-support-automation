# FE-018: Roles and rights screen

| Field           | Value                                                     |
| --------------- | --------------------------------------------------------- |
| Ticket ID       | FE-018                                                    |
| Area            | Frontend                                                  |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase           | Auth extension                                            |
| Milestone       | M1b: Auth ready                                           |
| Priority        | Medium                                                    |
| Estimate        | 4 h                                                       |
| Actual          | -                                                         |
| Owner           | Hardik Rajput                                             |
| Status          | Not Started                                               |
| Depends on      | FE-016, BE-022                                            |
| Blocks          | -                                                         |

## Source

- **Task:** Roles and rights screen
- **Details:** Scope change requested by Hardik on 14-Dec-2026: login, change / forgot / reset password with
  animated screens, users and roles with predefined rights, a richer look with its own colours and logo.
- **Deliverable:** Admins create and edit roles by ticking rights per module; Super Admin is shown read-only

## Goal

Make the predefined modules and rights easy to grant per role.

## Requirements

1. `/roles`: list with name, description, user count and a "System" badge for Super Admin.
2. `/roles/new` and `/roles/:id`: name, description and a rights grid (rows = modules, columns = view, create,
   edit, delete, review; a cell only where the right exists), with "all rights" per module row.
3. Super Admin opens read-only with a note that it always has every right.
4. Delete with `ConfirmDialog`. Errors: `DUPLICATE_ROLE_NAME` on the name field; `ROLE_IN_USE`,
   `SYSTEM_ROLE_LOCKED` as toasts. Buttons follow `roles.*` rights.
5. Note under the grid: changes reach logged-in users within 15 minutes.

## Out of scope

- Creating new modules or rights (predefined by the auth service).

## Acceptance criteria

- [ ] Rights grid matches `GET /api/permissions`; saving sends the ticked keys.
- [ ] Super Admin cannot be edited or deleted from the UI.

## Test plan

- Vitest + MSW: grid toggles, "all rights" row, read-only Super Admin, error codes.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] Status and actual hours updated in the POC plan sheet
