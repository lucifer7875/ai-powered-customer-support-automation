# FE-016: Session, route guard and permission-aware UI

| Field           | Value                                                     |
| --------------- | --------------------------------------------------------- |
| Ticket ID       | FE-016                                                    |
| Area            | Frontend                                                  |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase           | Auth extension                                            |
| Milestone       | M1b: Auth ready                                           |
| Priority        | High                                                      |
| Estimate        | 4 h                                                       |
| Actual          | -                                                         |
| Owner           | Hardik Rajput                                             |
| Status          | Done                                                      |
| Depends on      | FE-015, BE-020, BE-023                                    |
| Blocks          | FE-017, FE-018                                            |

## Source

- **Task:** Session, route guard and permission-aware UI
- **Details:** Scope change requested by Hardik on 14-Dec-2026: login, change / forgot / reset password with
  animated screens, users and roles with predefined rights, a richer look with its own colours and logo.
- **Deliverable:** Logged-out users are sent to login; menus, pages and buttons follow the user's rights

## Goal

Every screen knows who is logged in and what they may do; the browser talks to both services on one origin.

## Requirements

1. Vite dev proxy (`vite.config.ts`) and Compose: `/api/auth`, `/api/users`, `/api/roles`, `/api/permissions` ->
   auth-service; every other `/api` path -> ticket service. `API_URL` stays empty (same origin).
2. `_admin.tsx` `clientLoader` loads `GET /api/auth/me`; 401 -> redirect to `/login?redirectTo=<current path>`.
3. `api.ts`: on a 401 from any call, call `POST /api/auth/refresh` once and repeat the request; if the refresh
   fails, redirect to login. Only one refresh runs at a time.
4. `useAuth()` / `can("<module>.<right>")`: nav items carry a `permission` and are hidden without it; pages check
   their view right in `clientLoader` and show a "No access" `StatusScreen` (403); action buttons are hidden
   without their right.
5. Header user menu: name, role, "Change password", "Log out" (calls logout, then to `/login`).

## Technical notes

- The UI only hides things; the services enforce every right (BE-022, BE-023).
- No token is ever read or stored in JS (httpOnly cookies).

## Out of scope

- Users and roles screens (FE-017, FE-018).

## Acceptance criteria

- [ ] Opening any page while logged out goes to login and back to the page after login.
- [ ] A Viewer sees no create / delete / review buttons and no Users / Roles menu; a forbidden URL shows "No access".
- [ ] An expired access token is refreshed without the user noticing.

## Test plan

- Vitest + MSW: guard redirect, refresh-and-retry, hidden nav and buttons per permission set, logout.

## Changed during build

- The page right is `handle.permission` on each route, checked once in the `_admin` layout (no per-page
  `clientLoader` code); an API 403 shows the same "No access" screen through the error boundary.
- A 401 after a failed refresh redirects through the error boundary to `/login?redirectTo=<page>`;
  `safeRedirectPath` accepts internal paths only and never the auth pages themselves.
- The proxy targets come from the shell / Compose env (`AUTH_API_PROXY`, `TICKET_API_PROXY`), not `.env`.
- The user menu also shows the email.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] Status and actual hours updated in the POC plan sheet
