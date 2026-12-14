# Frontend Requirements: AI Customer Support Ticket Automation (POC)

Source: `Customer Support Ticket Automation POC Plan.xlsx` (sheets Overview, Plan, Milestones, Settings).
Backend counterpart and API contract: [../../backend/requirement/requirement.md](../../backend/requirement/requirement.md)

| Item             | Value                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project          | POC: AI Customer Support Ticket Automation                                                                                                               |
| Developer        | Hardik Rajput (sole developer)                                                                                                                           |
| Duration         | 20 working days, 14-Dec-2026 to 12-Jan-2027                                                                                                              |
| Holidays skipped | 25-Dec-2026 (Christmas Day), 01-Jan-2027 (New Year's Day)                                                                                                |
| Frontend stack   | React 19 · React Router 8 (framework mode, `ssr: false`) · Vite · TypeScript · Tailwind v4 + shadcn/ui · React Hook Form · Recharts · Vitest + RTL + MSW |
| Frontend effort  | 59 of 160 planned hours (13 tickets) + 24 h auth extension (5 tickets, FE-014 to FE-018, added 14-Dec-2026)                                              |

---

## 1. Problem statement

Support agents read, categorise, prioritise and answer every ticket by hand, which causes slow first
responses, buried urgent issues, inconsistent answers, repetitive work and no data on common issue types.

## 2. Frontend responsibility in the solution

The web dashboard is where a human stays in control of the AI:

- Create tickets (web form; email / Slack intake is out of scope).
- Browse and filter tickets by status, category and priority.
- See the AI result per ticket: classification, confidence, KB sources and draft reply.
- Watch live agent progress (Classifier, Searcher, Writer).
- Approve as-is, edit then approve, or reject with a reason; resolve.
- Manage knowledge base articles.
- See an analytics dashboard.
- Log in, change the password, and reset a forgotten password from an emailed link (auth extension).
- Admins manage users and roles; menus, pages and buttons follow the user's rights.

## 3. Who uses it

| User            | Needs                                                                               |
| --------------- | ----------------------------------------------------------------------------------- |
| Support agent   | Quickly review AI drafts, fix and approve, handle escalations                       |
| Support manager | Visibility: volumes by category / priority, approval and escalation rates, AI speed |
| Demo audience   | See the full flow from ticket to approved reply                                     |

## 4. Routes and screens

| Route                                | Screen                                                                           | Ticket                 |
| ------------------------------------ | -------------------------------------------------------------------------------- | ---------------------- |
| `/`                                  | Redirect to `/tickets`                                                           | FE-003                 |
| `/tickets`                           | Ticket list with filters, badges, sorting, paging                                | FE-004                 |
| `/tickets/new`                       | Create ticket form                                                               | FE-004                 |
| `/tickets/:id`                       | Ticket detail: content, AI result, sources, draft, live progress, review actions | FE-005, FE-006, FE-007 |
| `/kb`                                | Knowledge base list + add / edit / delete                                        | FE-008                 |
| `/dashboard`                         | Analytics dashboard                                                              | FE-009                 |
| `/login`                             | Login (outside the sidebar shell, animated)                                      | FE-015                 |
| `/forgot-password`                   | Request a reset link (outside the shell, animated)                               | FE-015                 |
| `/reset-password?token=`             | Set a new password with the live checklist (outside the shell, animated)         | FE-015                 |
| `/account/password`                  | Change password with the live checklist                                          | FE-015                 |
| `/users`                             | Users list + create / edit / deactivate / delete                                 | FE-017                 |
| `/roles`, `/roles/new`, `/roles/:id` | Roles list + editor with the modules x rights grid                               | FE-018                 |

Sidebar: Tickets, New ticket, Knowledge base, Dashboard, Users, Roles; each item shows only with its `.view` right.
Every page inside the shell needs a login (redirect to `/login?redirectTo=`) and its view right ("No access"
screen otherwise).

## 5. Domain values shown in the UI (from the backend contract)

| Enum             | Values                                                               | UI                                    |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------- |
| `TicketCategory` | `BILLING`, `TECHNICAL`, `ACCOUNT`, `GENERAL`                         | Badge + filter                        |
| `TicketPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT`                                    | Badge (URGENT = danger tone) + filter |
| `Sentiment`      | `POSITIVE`, `NEUTRAL`, `NEGATIVE`                                    | Badge on detail                       |
| `TicketStatus`   | `NEW`, `AI_DRAFTED`, `ESCALATED`, `APPROVED`, `REJECTED`, `RESOLVED` | Badge + filter                        |
| `RunStatus`      | `QUEUED`, `RUNNING`, `DONE`, `FAILED`                                | Progress tracker                      |
| `StepState`      | `PENDING`, `RUNNING`, `DONE`, `FAILED`, `SKIPPED`                    | Step tracker icons                    |

Labels and tones live in `app/shared/constants/status.ts`, typed `Record<Enum, ...>`.

**Rights (auth extension):** permission keys `<module>.<right>` from the auth service, for example
`tickets.create`. Modules: tickets (view, create, edit, delete, review), kb (view, create, edit, delete),
dashboard (view), users (view, create, edit, delete), roles (view, create, edit, delete). Roles: Super Admin
(every right, read-only), plus editable Support Manager, Support Agent and Viewer. Full table in
[backend requirement.md §4](../../backend/requirement/requirement.md).

**Password policy:** 8-15 characters, 1 uppercase, 1 lowercase, 1 number, 1 special character. The live
checklist (`PasswordChecklist`) is shown on reset password, change password and user create.

## 6. APIs consumed

| Method                    | Path                                                 | Used by |
| ------------------------- | ---------------------------------------------------- | ------- |
| POST                      | `/api/tickets`                                       | FE-004  |
| GET                       | `/api/tickets`                                       | FE-004  |
| GET                       | `/api/tickets/{id}`                                  | FE-005  |
| GET                       | `/api/tickets/{id}/status` (or `/status/stream` SSE) | FE-006  |
| POST                      | `/api/tickets/{id}/approve` · `/reject` · `/resolve` | FE-007  |
| POST                      | `/api/tickets/{id}/rerun`                            | FE-010  |
| GET / POST / PUT / DELETE | `/api/kb/articles[/{id}]`                            | FE-008  |
| GET                       | `/api/analytics/summary`                             | FE-009  |

| POST | `/api/auth/login` · `/logout` · `/refresh` | FE-015, FE-016 |
| GET | `/api/auth/me` | FE-016 |
| POST | `/api/auth/change-password` · `/forgot-password` · `/reset-password` | FE-015 |
| GET / POST / PUT / DELETE | `/api/users[/{id}]` | FE-017 |
| GET / POST / PUT / DELETE | `/api/roles[/{id}]` · GET `/api/permissions` | FE-018 |

Error body `{ code, message, field_errors, request_id }` maps to `ApiError` (`app/shared/lib/errors.ts`).
Auth paths are served by the auth service; the Vite dev proxy sends `/api/auth`, `/api/users`, `/api/roles` and
`/api/permissions` there and every other `/api` path to the ticket service, so the browser sees one origin.

## 7. Frontend rules (from `frontend/CLAUDE.md`)

- Screens live in `app/modules/<module>/pages/`, re-exported by one-line files in `app/routes/`; no cross-module imports.
- API calls in route `clientLoader` / `clientAction` with `API_URL`; errors via `parseError` / `applyFieldErrors` / `toastError`.
- No business calculations in the UI: percentages, rates and averages come from the server.
- Every route has `handle: { breadcrumb }`; list paging / sort / filters live in URL search params.
- Lists use the shared `DataTable` + module `use-column` hook.
- Every screen has loading, empty and error states, is keyboard accessible and has tests.
- `VITE_API_URL` only in `.env` (public values); no secrets in the frontend.
- No em dash characters anywhere.
- Auth by httpOnly cookies only; never read or store a token in JS. The UI hides what a user may not do, but the
  services enforce every right.
- Auth screen animations use CSS / `tw-animate-css` only and stop under `prefers-reduced-motion`; no new UI package.

## 8. Scope

**In scope (frontend):** create ticket form, ticket list, ticket detail with AI result, live progress, approve /
edit / reject UI, KB management page, analytics dashboard, error and failed-run states, smoke tests, docs, demo.

Auth extension (added 14-Dec-2026): brand theme and logo, animated login / forgot / reset / change password
screens, session and route guard, permission-aware UI, users and roles screens.

**Out of scope:** self sign-up, SSO / MFA, email / Slack intake, sending ticket replies by email, multi-language
UI, production deployment.

## 9. Success metrics (frontend view)

| Metric                           | Target              | Shown / verified in                            |
| -------------------------------- | ------------------- | ---------------------------------------------- |
| Classification accuracy          | >= 80%              | Test report (BE-015)                           |
| AI drafts approved without edits | >= 60%              | Dashboard card (FE-009)                        |
| Average AI processing time       | < 60 s              | Dashboard card (FE-009), live tracker (FE-006) |
| One command startup              | `docker compose up` | FE-002, FE-012                                 |

## 10. Milestones

| #   | Milestone                       | Target               | Exit criteria                                                           | Frontend tickets |
| --- | ------------------------------- | -------------------- | ----------------------------------------------------------------------- | ---------------- |
| M1  | Foundation ready                | 18-Dec-2026          | React Router shell with all routes; frontend container runs             | FE-001 to FE-003 |
| M1b | Auth ready                      | TBD (auth extension) | Theme + logo; login, password screens, route guard; users and roles UI  | FE-014 to FE-018 |
| M2  | AI pipeline working             | 28-Dec-2026          | Backend only (no frontend ticket)                                       | -                |
| M3  | End-to-end UI with human review | 05-Jan-2027          | Create, view, live progress, approve / edit / reject in UI; KB editable | FE-004 to FE-008 |
| M4  | POC demo delivered              | 12-Jan-2027          | Dashboard, error states, smoke tests, docs, demo                        | FE-009 to FE-013 |

## 11. Ticket list

Each ticket has its own file in [template/](template/). Blank ticket format: [template/_TICKET_TEMPLATE.md](template/_TICKET_TEMPLATE.md).

| Ticket                                                     | Title                                            | Day | Date        | Phase     | Priority | Est. h | Depends on             | Status      |
| ---------------------------------------------------------- | ------------------------------------------------ | --- | ----------- | --------- | -------- | ------ | ---------------------- | ----------- |
| [FE-001](template/FE-001-ui-scope-screen-map.md)           | UI scope and screen map                          | 1   | 14-Dec-2026 | Week 1    | High     | 2      | BE-001                 | Done        |
| [FE-002](template/FE-002-frontend-docker.md)               | Frontend Dockerfile + compose service            | 2   | 15-Dec-2026 | Week 1    | High     | 2      | BE-002                 | Done        |
| [FE-003](template/FE-003-react-router-setup.md)            | React Router shell, routes and API client        | 5   | 18-Dec-2026 | Week 1    | High     | 8      | FE-001                 | Done        |
| [FE-004](template/FE-004-create-ticket-and-ticket-list.md) | Create Ticket + Ticket List pages                | 11  | 29-Dec-2026 | Week 3    | Medium   | 8      | FE-003, BE-004         | Not Started |
| [FE-005](template/FE-005-ticket-detail-page.md)            | Ticket Detail page                               | 12  | 30-Dec-2026 | Week 3    | High     | 8      | FE-004, BE-009         | Not Started |
| [FE-006](template/FE-006-live-agent-progress.md)           | Live agent progress tracker                      | 13  | 31-Dec-2026 | Week 3    | Medium   | 5      | FE-005, BE-010         | Not Started |
| [FE-007](template/FE-007-approve-edit-reject-ui.md)        | Approve / Edit / Reject UI                       | 14  | 04-Jan-2027 | Week 3    | High     | 4      | FE-005, BE-011         | Not Started |
| [FE-008](template/FE-008-kb-management-page.md)            | KB management page                               | 15  | 05-Jan-2027 | Week 3    | Medium   | 5      | FE-003, BE-012         | Not Started |
| [FE-009](template/FE-009-analytics-dashboard.md)           | Analytics dashboard                              | 16  | 06-Jan-2027 | Week 4    | Medium   | 5      | FE-003, BE-013         | Not Started |
| [FE-010](template/FE-010-error-states-failed-runs.md)      | Error states, failed-run UI, validation          | 17  | 07-Jan-2027 | Week 4    | High     | 2      | FE-006, BE-014         | Not Started |
| [FE-011](template/FE-011-frontend-smoke-tests.md)          | Frontend smoke tests of main flows               | 18  | 08-Jan-2027 | Week 4    | High     | 3      | FE-010                 | Not Started |
| [FE-012](template/FE-012-frontend-docs-demo-prep.md)       | Frontend docs + demo prep                        | 19  | 11-Jan-2027 | Week 4    | Medium   | 3      | FE-011                 | Not Started |
| [FE-013](template/FE-013-buffer-final-demo.md)             | Buffer + final demo (frontend)                   | 20  | 12-Jan-2027 | Week 4    | High     | 4      | FE-012                 | Not Started |
|                                                            | **Total (POC plan)**                             |     |             |           |          | **59** |                        |             |
| [FE-014](template/FE-014-theme-and-logo.md)                | Brand theme, colours and logo                    | -   | -           | Auth ext. | High     | 4      | FE-003                 | Not Started |
| [FE-015](template/FE-015-auth-screens.md)                  | Login, forgot, reset and change password screens | -   | -           | Auth ext. | High     | 8      | FE-014, BE-020, BE-021 | Not Started |
| [FE-016](template/FE-016-session-guard-permissions.md)     | Session, route guard and permission-aware UI     | -   | -           | Auth ext. | High     | 4      | FE-015, BE-020, BE-023 | Not Started |
| [FE-017](template/FE-017-users-management.md)              | Users management screen                          | -   | -           | Auth ext. | Medium   | 4      | FE-016, BE-022         | Not Started |
| [FE-018](template/FE-018-roles-and-rights.md)              | Roles and rights screen                          | -   | -           | Auth ext. | Medium   | 4      | FE-016, BE-022         | Not Started |
|                                                            | **Total (auth extension)**                       |     |             |           |          | **24** |                        |             |

Shared plan days: Day 1, 2, 13-20 are split between frontend and backend tickets. Day 5, 11, 12 are frontend only.
