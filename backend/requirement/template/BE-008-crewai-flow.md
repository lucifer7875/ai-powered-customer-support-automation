# BE-008: Assemble CrewAI Flow with routing

| Field | Value |
| --- | --- |
| Ticket ID | BE-008 |
| Area | Backend / AI |
| Plan day / date | Day 9 / 24-Dec-2026 |
| Phase | Week 2: CrewAI Core |
| Milestone | M2: AI pipeline working |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-005, BE-007 |
| Blocks | BE-009 |

## Source (POC plan)

- **Task:** Assemble Crew / Flow
- **Details:** CrewAI Flow: classify, then route (Urgent or confidence < threshold: escalate to human), then search KB, then write reply. Test end to end with all sample tickets.
- **Deliverable:** Full AI pipeline runs end to end

## Goal

One Flow that runs the full pipeline with escalation routing.

## Requirements

1. `TicketFlow(Flow[TicketFlowState])` with state: `ticket_id, subject, body, customer_name, classification, articles, draft, escalated, error`.
2. Steps: `@start classify` -> `@router route` -> `"escalate"` or `"draft"`; `draft` runs `search_kb` then `write_reply`.
3. Route rule: `priority == URGENT` or `confidence < CONFIDENCE_THRESHOLD` -> `escalate` (no KB search, no draft).
4. Step callback hook `on_step(agent, state, output)` so BE-009 can persist each agent step (RUNNING / DONE / SKIPPED / FAILED).
5. Escalated runs mark `KB_SEARCHER` and `REPLY_WRITER` steps as `SKIPPED`.
6. Script runs the Flow on all 20 sample tickets and prints category, priority, route, draft length and duration.

## Technical notes

- Measure duration per step and total (needed for the < 60 s metric).

## Out of scope

- HTTP integration and DB writes (BE-009).

## Acceptance criteria

- [ ] All 20 sample tickets complete without unhandled errors.
- [ ] Urgent and low-confidence tickets are escalated; others get a draft.
- [ ] Step callback fires for every agent with correct state.

## Test plan

- Unit test of the router with stubbed classification (urgent, low confidence, normal).
- End-to-end run on sample tickets, results noted in the ticket.

## Changed during build

- Handler names are `escalate_to_human` and `draft_reply` (CrewAI refuses a listener named like its own trigger
  label). A failing step is reported FAILED, kept in `state.error`, and the Flow stops without raising; when the
  classifier fails the other two steps are reported SKIPPED.
- Extra state: `escalation_reason`, `durations` (seconds per agent), `total_seconds`.
- Script name: `python -m app.scripts.run_flow_samples [--limit N] [--show-drafts]`.
- Status stays In Progress until the 20-sample run is done with a real `LLM_API_KEY`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
