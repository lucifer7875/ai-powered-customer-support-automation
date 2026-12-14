# Screen map

Updated: 2026-12-14

## Overview

Every screen of the support POC: what it shows, what the user can do, which API it calls and its states (FE-001).
The routes exist since FE-003 as placeholders (page header + empty state); each row's ticket fills it in.
API shapes: `.claude/skills/code-guidelines/project-specific/templates/api-contract.md` and Swagger
(`http://localhost:8000/docs`).

## Routes

| Route          | Screen                                  | Built in               | API                          |
| -------------- | --------------------------------------- | ---------------------- | ---------------------------- |
| `/`            | redirect to `/tickets` (`APP.homePath`) | FE-003                 | -                            |
| `/tickets`     | Ticket list                             | FE-004                 | `GET /api/tickets`           |
| `/tickets/new` | Create ticket                           | FE-004                 | `POST /api/tickets`          |
| `/tickets/:id` | Ticket detail + live progress + review  | FE-005, FE-006, FE-007 | see below                    |
| `/kb`          | Knowledge base                          | FE-008                 | `/api/kb/articles[/{id}]`    |
| `/dashboard`   | Analytics                               | FE-009                 | `GET /api/analytics/summary` |

Sidebar: Tickets, New ticket, Knowledge base, Dashboard. Every error inside the shell shows `RouteErrorBoundary`
("not found", or the server message + request id + "Try again").

## Screens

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

- Columns: title, category, updated. Filters: `q`, category. Add / edit in `EntitySheet` (title 3-200,
  category, content 20-10000), delete with `ConfirmDialog`. Deep link `?article=<id>`.
- Errors: `DUPLICATE_TITLE` on the title field, `EMBEDDING_FAILED` toast.

**Dashboard** (`/dashboard`)

- KPI cards: total tickets, approved without edits %, escalation rate %, average processing seconds, failed runs.
- Charts: tickets by category, by priority, by status. Optional `from` / `to` range in the URL.
- All numbers come from the server (no UI maths). Sample data until FE-009.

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

Every action above maps to an endpoint in `backend/requirement/requirement.md` §6. Live today: ticket create, list,
get, delete. Points to settle with the backend before the screens that need them:

1. `GET /api/tickets/{id}` keeps classification as flat fields (`category`, `priority`, `sentiment`, `confidence`,
   `classification_reasoning`), not a nested `classification` object as BE-009 words it. Phase 4 adds
   `latest_run`, `reply` and `sources` next to them.
2. A KB article deleted after a draft cited it: BE-012 keeps the id in the reply, so `sources` must still return
   it (for example `title: null`) and the UI shows "Deleted article". Confirm in BE-009.
3. The starter dashboard has a trend chart over time; `GET /api/analytics/summary` has no time series. FE-009 shows
   per-category / priority / status bars instead, unless BE-013 adds one.

## Files

- Routes `app/routes/_admin.*.tsx`; pages `app/modules/{tickets,kb,dashboard}/pages/`.
- `app/shared/lib/api.ts`, `api-types.ts`; `app/shared/constants/{status,nav,app}.ts`.

## Changelog

- 2026-12-14: Screen map, labels / tones and contract check (FE-001); shell routes in place (FE-003).
