# BE-009: Integrate crew with FastAPI (background job)

| Field | Value |
| --- | --- |
| Ticket ID | BE-009 |
| Area | Backend |
| Plan day / date | Day 10 / 28-Dec-2026 |
| Phase | Week 2: CrewAI Core |
| Milestone | M2: AI pipeline working |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-008 |
| Blocks | BE-010, BE-011, BE-014, FE-005 |

## Source (POC plan)

- **Task:** Integrate crew with FastAPI
- **Details:** POST /tickets saves ticket and starts crew as background job; store status (queued/running/done/failed) and each agent step output in ai_runs / agent_steps.
- **Deliverable:** Creating a ticket triggers AI automatically

## Goal

Creating a ticket automatically runs the AI pipeline and stores every result.

## Requirements

1. `POST /api/tickets` creates the ticket and an `ai_runs` row (`QUEUED`) with 3 `agent_steps` (`PENDING`), then schedules the Flow as a background job and returns 201 immediately.
2. Job sets run `RUNNING`, persists each step via the Flow callback (state, output JSON, timestamps).
3. On success: write classification to `tickets`; if drafted, insert `replies` row (`draft_body`, `source_article_ids`) and set ticket `AI_DRAFTED`; if escalated, set ticket `ESCALATED` and `ai_runs.escalated = true`. Run `DONE`, `duration_ms` stored.
4. On exception: run `FAILED` with `error_message`; ticket stays `NEW`.
5. `GET /api/tickets/{id}` includes `classification`, `latest_run { status, duration_ms, error_message }`, `reply { draft_body, final_body, edited, review_action }` and `sources [{ id, title, score }]`.
6. Background job uses its own DB session (never the request session).

## Technical notes

- POC: FastAPI `BackgroundTasks` or a thread pool executor; keep it behind `services/runner.py` so it can move to a queue later.
- Runs left `RUNNING` after a restart are marked `FAILED` at startup.

## Out of scope

- Retries / timeouts (BE-014), status endpoint (BE-010).

## Acceptance criteria

- [ ] POST returns in < 1 s; run completes in background.
- [ ] `ai_runs` and `agent_steps` show the correct state transitions.
- [ ] Ticket detail returns classification, draft and sources after the run.
- [ ] A forced exception results in `FAILED` with the error stored.

## Test plan

- Pytest with the Flow mocked: success, escalation and failure paths.
- Manual: create a ticket in Swagger, watch DB rows update.

## Changed during build

- Background job: FastAPI `BackgroundTasks` (thread pool), behind `app/services/runner.py`. Each step change is
  committed at once so `/status` shows live progress.
- Runs left `QUEUED` as well as `RUNNING` are marked FAILED at startup ("Stopped by a server restart"); their
  unfinished steps become FAILED too.
- The classification is saved whenever the classifier finished, even if a later step failed (ticket stays NEW).
- `error_message` stores the failing agent and the error type only (no exception text, which could quote the ticket).
- `classification` stays the flat `category` ... `classification_reasoning` fields of the ticket (already in the API
  since BE-004) instead of a nested object. `latest_run` also has `id` and `escalated`; `reply` also has `id`,
  `reject_reason`, `reviewed_at`; `sources` items also have `deleted`.
- `POST /api/tickets` now returns the detail shape (run `QUEUED`), so the UI can start polling at once.
- Status stays In Progress until a real run is checked in Docker with `LLM_API_KEY`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
