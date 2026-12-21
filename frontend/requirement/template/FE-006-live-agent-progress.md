# FE-006: Live agent progress tracker

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-006                               |
| Area            | Frontend                             |
| Plan day / date | Day 13 / 31-Dec-2026                 |
| Phase           | Week 3: Frontend + Human Review      |
| Milestone       | M3: End-to-end UI with human review  |
| Priority        | Medium                               |
| Estimate        | 5 h (Day 13 shared with BE-010, 3 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | In Progress                          |
| Depends on      | FE-005, BE-010                       |
| Blocks          | FE-010                               |

## Source (POC plan)

- **Task:** Live agent progress
- **Details:** GET /tickets/{id}/status polled every 2-3 s (or SSE stream); show step tracker: Classifier, Searcher, Writer with done/running state.
- **Deliverable:** Real-time agent progress in UI

## Goal

Users watch the AI agents work on a ticket in real time.

## Requirements

1. Step tracker on the ticket detail page with 3 steps: Classifier, KB Searcher, Reply Writer.
2. Each step shows its state: pending (empty circle), running (spinner), done (check), failed (error icon), skipped (dash, "Skipped: escalated").
3. Hook `useRunStatus(ticketId)` polls `GET /api/tickets/{id}/status` every 2-3 s while run is `QUEUED` or `RUNNING`; stops on `DONE` / `FAILED`.
4. When polling ends, revalidate the detail loader so classification, sources and draft appear without a manual refresh.
5. Polling pauses when the tab is hidden and stops on unmount (no leaks).
6. Optional: use SSE `/status/stream` when available, fall back to polling.
7. Tracker announces state changes to screen readers (`aria-live="polite"`).

## UI states

- Loading: tracker skeleton.
- Error: transient polling errors retried silently up to 3 times, then "Live updates paused" with retry.

## Technical notes

- Module: `app/modules/tickets/hooks/use-run-status.ts`, `components/agent-step-tracker.tsx`.
- Use `useRevalidator` from React Router for the final refresh.

## Acceptance criteria

- [ ] Creating a ticket and landing on detail shows steps moving pending -> running -> done.
- [ ] Escalated runs show Searcher and Writer as skipped.
- [ ] Polling stops after the final state and on navigation away.

## Test plan

- Vitest with fake timers + MSW returning a sequence of status payloads; unmount stops requests.

## Changed during build

- Polling only (BE-010 built no SSE stream). Live run in the browser still to check once Docker and
  `LLM_API_KEY` are available.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Loading and error states; accessible live region
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
