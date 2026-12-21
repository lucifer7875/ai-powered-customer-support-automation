# Screen map

Updated: 2026-12-14

## Overview

Every screen of the support POC: what it shows, what the user can do, which API it calls and its states (FE-001).
The routes exist since FE-003 as placeholders (page header + empty state); each row's ticket fills it in.
API shapes: `.claude/skills/code-guidelines/project-specific/templates/api-contract.md` and Swagger
(`http://localhost:8000/docs`).

## Routes

| Route               | Screen                                    | Built in               | API                                       |
| ------------------- | ----------------------------------------- | ---------------------- | ----------------------------------------- |
| `/login`            | Log in (`?redirectTo=` internal path)     | FE-015                 | `POST /api/auth/login`                    |
| `/forgot-password`  | Forgot password                           | FE-015                 | `POST /api/auth/forgot-password`          |
| `/reset-password`   | Set a new password (`?token=`)            | FE-015                 | `POST /api/auth/reset-password`           |
| `/account/password` | Change password (signed in)               | FE-015                 | `POST /api/auth/change-password`          |
| `/set-password`     | First login: choose your own password     | FE-017                 | `POST /api/auth/change-password`, logout  |
| `/`                 | redirect to `/dashboard` (`APP.homePath`) | FE-003, FE-016         | -                                         |
| `/tickets`          | Ticket list                               | FE-004                 | `GET /api/tickets`                        |
| `/tickets/new`      | Create ticket                             | FE-004                 | `POST /api/tickets`                       |
| `/tickets/:id`      | Ticket detail + live progress + review    | FE-005, FE-006, FE-007 | see below                                 |
| `/kb`               | Knowledge base                            | FE-008                 | `/api/kb/articles[/{id}]`                 |
| `/dashboard`        | Analytics                                 | FE-009                 | `GET /api/analytics/summary`              |
| `/users`            | Users (sheet for add / edit)              | FE-017                 | `/api/users[/{id}]`, `GET /api/roles`     |
| `/roles`            | Roles                                     | FE-018                 | `GET /api/roles`                          |
| `/roles/:id`        | Role editor with the rights grid          | FE-018                 | `/api/roles/{id}`, `GET /api/permissions` |

Sidebar: Dashboard, Tickets, New ticket, Knowledge base, then the parent menu "Roles & permissions" (Users, Roles); each item shows
only with its right (`dashboard.view`, `tickets.view`, `tickets.create`, `kb.view`, `users.view`, `roles.view`). Every `_admin` route needs a session (`GET /api/auth/me`), else it
redirects to `/login?redirectTo=<page>`; a user with `must_change_password` goes to `/set-password` first. A page whose right (`handle.permission`) the user lacks, or an API 403,
shows "No access". Other errors inside the shell show `RouteErrorBoundary` ("not found", or the server message +
request id + "Try again"). Topbar: user menu (name, email, role, Change password, Log out).

## Screens

**Log in** (`/login`, split-screen auth layout, outside the shell)

- Email + password. Already signed in: straight to `redirectTo` (or `/dashboard`). Wrong credentials: alert +
  card shake; `ACCOUNT_DISABLED` / `ACCOUNT_LOCKED` messages from the server. Link to forgot password.

**Forgot / reset password** (`/forgot-password`, `/reset-password?token=`)

- Forgot: email, then the server's neutral "check your email" message (same answer for any email).
- Reset: new password (8-15 chars, upper, lower, number, special; live checklist) + confirm. Bad or used token:
  "link expired" state with a link to request a new one. Success: confirmation, then login after 2.5 s.

**Set your password** (`/set-password`, auth layout, first login)

- Only for a signed-in user with `must_change_password` (an admin set the password); others go to login or
  `/dashboard`. Temporary password from the email, new password (checklist), confirm. Success: log out, "Password
  changed", then login with the new password (the server sends the welcome email). "Log out" button.
  `INVALID_CURRENT_PASSWORD` on the temporary password field.

**Change password** (`/account/password`, in the shell)

- Current password, new password (checklist), confirm. `INVALID_CURRENT_PASSWORD` on the current field.

**Ticket list** (`/tickets`)

- Columns: subject, customer name + email, status, category, priority, created (relative time); row opens detail.
- Filters: status, category, priority; search `q` (subject and body); sort created / priority / status; paging
  (20, max 100). All in the URL (`useTableState`), passed 1:1 as query params.
- Actions: "New ticket" button. States: loading rows, empty ("No tickets yet" + New ticket), error + retry.

**Create ticket** (`/tickets/new`)

- Fields: customer name (1-120), customer email (valid, max 254), subject (3-200), message (10-5000).
- Submit: `POST /api/tickets` → navigate to `/tickets/{id}`. 422 → `applyFieldErrors` on the same keys.

**Ticket detail** (`/tickets/:id`)

- Left: subject, customer, message, created; AI result (category, priority, sentiment badges, confidence %,
  reasoning); KB sources (title + score %). Right: run tracker, draft reply, review actions.
- Actions: approve (optional edited body), reject (reason 5-500), resolve; "Retry AI" on a failed run (FE-010).
- States: loading, 404 (`NOT_FOUND`), escalation banner (`ESCALATED`), failed run banner, 409 → toast + reload.

```text
+--------------------------------------------+---------------------------------+
| Ticket #42   [Escalated] [Urgent]          | AI progress                     |
| Asha Rao <asha@example.com> · 2 min ago    |  (v) Classifier      1.2 s      |
|--------------------------------------------|  (~) KB Searcher     running    |
| Subject / message                          |  ( ) Reply Writer    pending    |
|--------------------------------------------|---------------------------------|
| AI result: Billing · High · Negative · 87% | Draft reply  [Edit]             |
| Reasoning text                             | ...                             |
|--------------------------------------------|---------------------------------|
| Sources: Refund policy (91%), Invoices ... | [Approve] [Reject] [Resolve]    |
+--------------------------------------------+---------------------------------+
```

Below `lg` the right column stacks under the left one.

**Knowledge base** (`/kb`)

- Columns: title, category, updated (no sort: newest change first). Filters: `q`, category. Add / edit in
  `EntitySheet` (title 3-200, category, content 20-10000; "Saving and indexing..."), read-only without `kb.edit`,
  delete with `ConfirmDialog`. Deep link `?article=<id>` (closing drops it; a missing id shows a toast).
- Errors: `DUPLICATE_TITLE` on the title field, `EMBEDDING_FAILED` toast.

**Dashboard** (`/dashboard`)

- KPI cards: total tickets, approved without edits %, escalation rate %, average processing seconds, failed runs.
- Charts: tickets by category, by priority, by status (horizontal bars, each with a screen-reader table).
- Range in the URL (`?range=<preset>&from&to`); a URL without valid dates is replaced by the last 30 days.
- All numbers come from the server (no UI maths). No tickets in the range: zeros + "No data yet".

**Users** (`/users`)

- Columns: name + email (avatar), role, status (Active / Inactive), last login (relative, "Never"). Sort: name,
  last login. Search `q` (name or email), filters role and status; all in the URL.
- Add / Edit in `EntitySheet`: name, email, role (Super Admin offered only to a Super Admin), then (add) the
  "Generate a password" switch or a typed first password with the live checklist, or (edit) the active switch
  (disabled for your own account). The login details are emailed. Delete with `ConfirmDialog`.
- Status column also shows "Password not set yet" while `must_change_password` is true.
- Reset password (key icon, Super Admin only, not on your own or an inactive row): `EntitySheet` with the same
  generate / type choice (generate by default); `POST /api/users/{id}/reset-password`, toast "We emailed the new
  password to ...".
- Buttons by right: `users.create`, `users.edit`, `users.delete`. Errors: `DUPLICATE_EMAIL` on email;
  `LAST_SUPER_ADMIN`, `CANNOT_CHANGE_SELF`, `USER_INACTIVE`, `FORBIDDEN` as toasts.

**Roles** (`/roles`, `/roles/:id`)

- The roles are a fixed, predefined set: no add, no delete. List: name (plain text) + "System" badge for Super
  Admin, description, Edit button (`roles.edit`, not for Super Admin) that opens the editor.
- Editor: name (2-50), description (max 200), rights grid (rows = modules, columns = rights from
  `GET /api/permissions`, "-" where a module lacks a right, "All" per row). Note: changes reach users within 15 min.
- Super Admin and users without `roles.edit` see it read-only. Errors: `DUPLICATE_ROLE_NAME` on name;
  `SYSTEM_ROLE_LOCKED` as a toast.

## Labels and tones

Source: `app/shared/constants/status.ts` (typed `Record<Enum, ...>`). Tones: danger = act now, warning = needs a
human, info = AI at work, success = done well, neutral = no attention needed.

| Enum           | Value: label (tone)                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TicketStatus   | NEW: New (neutral) · AI_DRAFTED: AI drafted (info) · ESCALATED: Escalated (warning) · APPROVED: Approved (success) · REJECTED: Rejected (danger) · RESOLVED: Resolved (neutral) |
| TicketPriority | LOW: Low (neutral) · MEDIUM: Medium (info) · HIGH: High (warning) · URGENT: Urgent (danger)                                                                                     |
| TicketCategory | Billing · Technical · Account · General (all neutral)                                                                                                                           |
| Sentiment      | POSITIVE: Positive (success) · NEUTRAL: Neutral (neutral) · NEGATIVE: Negative (warning)                                                                                        |
| RunStatus      | QUEUED: Queued (neutral) · RUNNING: Running (info) · DONE: Done (success) · FAILED: Failed (danger)                                                                             |
| StepState      | PENDING (neutral) · RUNNING (info) · DONE (success) · FAILED (danger) · SKIPPED (neutral)                                                                                       |
| AgentName      | CLASSIFIER: Classifier · KB_SEARCHER: KB Searcher · REPLY_WRITER: Reply Writer                                                                                                  |

## Contract check

Every action above maps to an endpoint in `backend/requirement/requirement.md` §6. All ticket endpoints are live
since Phase 8. Points settled with the backend:

1. Settled (BE-009): `GET /api/tickets/{id}` keeps classification as flat fields (`category`, `priority`,
   `sentiment`, `confidence`, `classification_reasoning`) next to `latest_run`, `reply` and `sources`.
2. Settled (BE-009): a source whose KB article was deleted comes back as `{ id, title: null, score: null,
deleted: true }`; the UI shows "Deleted article (#id)".
3. Settled: `GET /api/analytics/summary` has no time series, so FE-009 shows per-category / priority / status bars
   (trend chart removed).

## Files

- Routes `app/routes/_admin.*.tsx`, `app/routes/_auth.*.tsx`; pages
  `app/modules/{auth,tickets,kb,dashboard,users,roles}/pages/`.
- `app/shared/lib/api.ts`, `api-types.ts`; `app/shared/constants/{status,nav,app}.ts`.

## Changelog

- 2026-12-14: Screen map, labels / tones and contract check (FE-001); shell routes in place (FE-003).
- 2026-12-14: Auth screens, session guard, rights per page / nav, dashboard on real data (FE-015, FE-016, FE-009).
- 2026-12-14: Users and roles screens (FE-017, FE-018).
- 2026-12-14: Generated first password, Super Admin password reset, `/set-password` first-login screen.
- 2026-12-21: Ticket list, new ticket, detail, live AI tracker, review (FE-004 to FE-007).
- 2026-12-21: Knowledge base screen (FE-008); ticket sources link to `/kb?article=<id>`.
