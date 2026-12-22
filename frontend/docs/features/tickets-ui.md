# Tickets UI

Updated: 2026-12-22

## Overview

Three screens under `/tickets` (FE-004 to FE-007): the ticket list, the "New ticket" form and the ticket detail
page. The detail page shows the customer message, the AI classification and sources, a live tracker of the AI run
and the review panel (approve, edit then approve, reject with a reason, mark resolved).

## Why

The POC shows a human reviewing AI drafted replies. Agents need to find tickets, add one, watch the AI work on it,
then decide on the draft. The server decides every status change and every number; the UI only displays them.

## How it works

```mermaid
flowchart LR
  N[New ticket form] -->|POST /api/tickets| D[Ticket detail]
  L[Ticket list] -->|row / subject link| D
  D -->|clientLoader GET /api/tickets/id| S[(ticket-service)]
  T[AgentStepTracker] -->|useRunStatus polls GET /status| S
  T -->|run ended: revalidate once| D
  R[ReviewPanel] -->|POST approve / reject / resolve| S
  R -->|success or 409: revalidate| D
```

### List (`/tickets`)

- `clientLoader` sends the URL state through `toListParams` (`pageSize` / `dir` become `page_size` / `order`).
  Filters: status, category, priority (`TICKET_FILTERS`); search box; sort by status, priority, created.
- Columns in `hooks/use-column.tsx`; a ticket that is not classified yet shows `-` for category and priority.
- Empty states: "No tickets yet" with a "New ticket" action (needs `tickets.create`), or "No tickets found" when a
  filter or search is set.

### New ticket (`/tickets/new`)

- React Hook Form with `rules`; limits in `TICKET_LIMITS` match the server. Values are trimmed before sending.
- 422 field errors land on their fields (`applyFieldErrors`); other errors show in a `FormAlert` and a toast.
- On success: toast "Ticket created", then the detail page, where the tracker picks up the run.

### Detail (`/tickets/:id`)

- Banners: "Escalated to a human" (warning) and "The AI run failed" with the stored error type (danger).
- Body is plain text (`whitespace-pre-wrap`); HTML in a ticket is never rendered.
- Sources: title and match percent, or "Deleted article (#id)" when the article was removed after the draft. With
  `kb.view` the title links to `/kb?article=<id>` (FE-008).
- Unknown id: the loader throws `ApiError` 404, shown by the shell `RouteErrorBoundary`.

### Failed runs (FE-010)

- The list's status cell adds an "AI failed" badge when `latest_run_status` is `FAILED`.
- The detail's failed-run banner shows the server's error ("Timed out", "CLASSIFIER failed: ...") and, with
  `tickets.review`, a "Retry AI" button: `POST /api/tickets/{id}/rerun`, toast "AI run started", page reload. The
  tracker is keyed by run id, so it starts polling the new run. `RERUN_NOT_ALLOWED` (409) shows a toast and
  reloads, like `INVALID_STATUS_TRANSITION`.
- Form lengths are checked on the trimmed text (`trimmedLength` in `shared/lib/validation.ts`), as the server
  trims before it checks.

### Live tracker (`components/agent-step-tracker.tsx`, `hooks/use-run-status.ts`)

Follows `project-specific/templates/live-updates.md`:

- One request at a time (chained `setTimeout`, `RUN_STATUS_POLL_MS` = 2500); polls only while the run is `QUEUED`
  or `RUNNING`; no request while the tab is hidden; abort and clear on unmount.
- When a run seen running ends, the page data reloads once so the draft and sources appear.
- After `MAX_POLL_ERRORS` (3) failures in a row: "Live updates paused" with Retry.
- Step changes are read out through one `aria-live="polite"` region ("Classifier finished").
- The tracker is keyed by run id, the review panel by reply id, so a new run or reply starts fresh.

### Review (`components/review-panel.tsx`, `hooks/use-ticket-action.ts`)

- Buttons need `tickets.review`. Approve / Edit / Reject show for `AI_DRAFTED`; "Mark resolved" for `APPROVED`,
  `REJECTED` and `ESCALATED` (`reviewActions`, display only: the server checks the transition).
- Approve sends no body; edit then approve sends `{ body }` and the server sets `edited`.
- Reject asks for a reason (5 to 500 characters); a server error on `reason` shows in the dialog.
- `INVALID_STATUS_TRANSITION` (409, someone else acted first): toast, then the ticket reloads.

## API

| Screen   | Call                                                                                         |
| -------- | -------------------------------------------------------------------------------------------- |
| List     | `GET /api/tickets?q&status&category&priority&sort&order&page&page_size`                      |
| New      | `POST /api/tickets`                                                                          |
| Detail   | `GET /api/tickets/{id}`, `GET /api/tickets/{id}/status`                                      |
| Review   | `POST /api/tickets/{id}/approve` (optional `{ body }`), `/reject` (`{ reason }`), `/resolve` |
| Retry AI | `POST /api/tickets/{id}/rerun` (202)                                                         |

## Files

- Pages `app/modules/tickets/pages/ticket-list.tsx`, `ticket-new.tsx`, `ticket-detail.tsx`; routes
  `app/routes/_admin.tickets.*.tsx` (re-export `clientLoader`, `default`, `handle`, `meta`).
- Components `ticket-banners`, `ticket-filters`, `ticket-message-card`, `ai-result-card`, `agent-step-tracker`, `review-panel`,
  `reject-dialog`; hooks `use-column`, `use-run-status`, `use-ticket-action`; `constants.ts`.
- Types in `app/shared/lib/api-types.ts` (`TicketDetail`, `TicketRun`, `TicketReply`, `TicketSource`,
  `RunStatusResponse`).

## Tests

- `pages/ticket-list.test.tsx`, `ticket-new.test.tsx`, `ticket-detail.test.tsx`,
  `ticket-retry.test.tsx` (AI failed flag, Retry AI through to the draft, 409, rights),
  `components/agent-step-tracker.test.tsx` (status sequence, skipped steps, failed run, pause + Retry, unmount,
  hidden tab). Fixtures in `pages/tickets-test-utils.tsx`.

## Limits

- No per-step durations (would need client-side time math); total run time comes from the server.
- No SSE: polling only (BE-010 built no stream).
