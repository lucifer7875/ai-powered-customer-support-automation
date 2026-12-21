# BE-010: Ticket run status API (polling + optional SSE)

| Field | Value |
| --- | --- |
| Ticket ID | BE-010 |
| Area | Backend |
| Plan day / date | Day 13 / 31-Dec-2026 |
| Phase | Week 3: Frontend + Human Review |
| Milestone | M3: End-to-end UI with human review |
| Priority | Medium |
| Estimate | 3 h (Day 13 shared with FE-006, 5 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-009 |
| Blocks | FE-006 |

## Source (POC plan)

- **Task:** Live agent progress
- **Details:** GET /tickets/{id}/status polled every 2-3 s (or SSE stream); show step tracker: Classifier, Searcher, Writer with done/running state.
- **Deliverable:** Real-time agent progress in UI

## Goal

A light endpoint the UI can poll to show live per-agent progress.

## Requirements

1. `GET /api/tickets/{id}/status` returns:
   `{ ticket_status, run: { id, status, started_at, finished_at, duration_ms, error_message }, steps: [{ agent, state, started_at, finished_at }] }`.
2. Steps always ordered `CLASSIFIER`, `KB_SEARCHER`, `REPLY_WRITER`.
3. Cheap query (no step `output` payload); suitable for polling every 2-3 s.
4. Optional: `GET /api/tickets/{id}/status/stream` (SSE) pushing the same payload on change, closing when run is `DONE` or `FAILED`.
5. 404 for unknown ticket in the standard error shape.

## Out of scope

- Frontend tracker UI (FE-006).

## Acceptance criteria

- [ ] Status reflects `QUEUED` -> `RUNNING` -> `DONE` / `FAILED` and step states as the run progresses.
- [ ] Response time < 100 ms locally.
- [ ] (If SSE built) stream closes after the final state.

## Test plan

- Pytest with seeded run/steps in each state.

## Changed during build

- SSE stream not built (optional): the UI polls `/status` every 2-3 s.
- `run` is null and `steps` empty for a ticket that never ran.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
