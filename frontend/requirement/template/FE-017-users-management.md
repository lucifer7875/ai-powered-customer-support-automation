# FE-017: Users management screen

| Field           | Value                                                     |
| --------------- | --------------------------------------------------------- |
| Ticket ID       | FE-017                                                    |
| Area            | Frontend                                                  |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase           | Auth extension                                            |
| Milestone       | M1b: Auth ready                                           |
| Priority        | Medium                                                    |
| Estimate        | 4 h                                                       |
| Actual          | -                                                         |
| Owner           | Hardik Rajput                                             |
| Status          | Done                                                      |
| Depends on      | FE-016, BE-022                                            |
| Blocks          | -                                                         |

## Source

- **Task:** Users management screen
- **Details:** Scope change requested by Hardik on 14-Dec-2026: login, change / forgot / reset password with
  animated screens, users and roles with predefined rights, a richer look with its own colours and logo.
- **Deliverable:** Admins list, create, edit, deactivate and delete users and assign roles

## Goal

A users screen for admins with the same list and form patterns as the rest of the app.

## Requirements

1. `/users`: `DataTable` with name, email, role, active badge, last login; search, role filter, active filter and
   paging in the URL (`useTableState`).
2. Create / edit in `EntitySheet`: name, email, role select, active switch; on create a password with the live
   checklist (8-15, upper, lower, number, special).
3. Delete with `ConfirmDialog`. Buttons follow `users.create` / `users.edit` / `users.delete`.
4. Errors: `DUPLICATE_EMAIL` on the email field; `LAST_SUPER_ADMIN`, `CANNOT_CHANGE_SELF`, `FORBIDDEN` as toasts.
5. The Super Admin role is only offered to a Super Admin.

## Out of scope

- Setting another user's password (use forgot password). Bulk actions.

## Acceptance criteria

- [ ] List, filters and paging work and survive a page reload (URL).
- [ ] Create, edit, deactivate and delete work; errors show on the right field or as a toast.

## Test plan

- Vitest + MSW: list states, form validation, error codes, buttons per permission.

## Changed during build

- `GET /api/roles` (role filter + role picker) now also passes with `users.view` / `users.create` /
  `users.edit` (auth service change, BE-022 note), so a user admin without `roles.view` can still pick a role.
- The active switch is disabled for your own account (the server answers `CANNOT_CHANGE_SELF` anyway).
- Sort: name and last login (the API also sorts by email and created date).
- New shared helpers: `toListParams` (URL names `pageSize` / `dir` to API `page_size` / `order`) and
  `useDeleteConfirm` (delete + confirm + reload).
- Sidebar: under the "Roles & permissions" parent menu, below Knowledge base.
- Review (Hardik): Add user offers "Generate a password" or a typed one; the login details are emailed. A user whose
  password an admin set must choose their own at `/set-password` on the first login, then logs in again (welcome
  email). A Super Admin can reset a user's password (generated or typed) from the list; the new one is emailed.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] Status and actual hours updated in the POC plan sheet
