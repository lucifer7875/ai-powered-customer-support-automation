# FE-010: Error states, failed-run UI, validation

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-010                               |
| Area            | Frontend                             |
| Plan day / date | Day 17 / 07-Jan-2027                 |
| Phase           | Week 4: Polish, Test & Demo          |
| Milestone       | M4: POC demo delivered               |
| Priority        | High                                 |
| Estimate        | 2 h (Day 17 shared with BE-014, 6 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | Done                                 |
| Depends on      | FE-006, BE-014                       |
| Blocks          | FE-011                               |

## Source (POC plan)

- **Task:** Error handling & guardrails
- **Details:** LLM retries and timeouts, failed-run status in UI, auto-escalation on low confidence, input validation, prompt rules against making up answers.
- **Deliverable:** Stable, safe pipeline

## Goal

Users always understand when the AI failed and can recover without developer help.

## Requirements

1. Failed run (`run.status = FAILED`): red banner on ticket detail with the server error message and a "Retry AI" button calling `POST /api/tickets/{id}/rerun`; tracker restarts polling.
2. Ticket list shows a "AI failed" indicator for tickets whose latest run failed.
3. Review every form (ticket, reject reason, edit body, KB article) for client validation matching server limits.
4. Network / server down: friendly message via `parseError` and retry; `request_id` shown in small text for support.
5. Route error boundaries on every route (no blank screens).

## Acceptance criteria

- [ ] A failed run shows the banner; Retry starts a new run and the tracker updates.
- [ ] Stopping the backend shows a friendly error, not a crash.
- [ ] All forms block invalid input before submit.

## Test plan

- Vitest + MSW: failed run fixture and rerun, network error, form validation edge cases.

## Changed during build

- "AI failed" badge next to the ticket status in the list (`latest_run_status` from the API).
- Request ids were already shown (error toasts and the shell error view); every route already had an error
  boundary (root + `_admin`).
- Forms now check lengths on the trimmed text (`trimmedLength`), shared by the ticket and KB forms.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
