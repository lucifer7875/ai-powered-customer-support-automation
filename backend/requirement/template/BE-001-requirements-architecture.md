# BE-001: Requirements, architecture and labelled sample tickets

| Field | Value |
| --- | --- |
| Ticket ID | BE-001 |
| Area | Backend |
| Plan day / date | Day 1 / 14-Dec-2026 |
| Phase | Week 1: Setup & Foundation |
| Milestone | M1: Foundation ready |
| Priority | High |
| Estimate | 6 h (Day 1 shared with FE-001, 2 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | - |
| Blocks | BE-002, BE-005, BE-015, FE-001 |

## Source (POC plan)

- **Task:** Requirements & architecture
- **Details:** Finalise POC scope, ticket categories (Billing/Technical/Account/General), priorities (Low/Medium/High/Urgent), status lifecycle; draw architecture diagram; prepare 20 labelled sample tickets.
- **Deliverable:** Requirements doc + architecture diagram + sample tickets

## Goal

Freeze the domain model and architecture so every later ticket builds on the same enums, statuses and
contract, and produce the labelled data used to measure classification accuracy.

## Requirements

1. Confirm enums: `TicketCategory`, `TicketPriority`, `Sentiment`, `TicketStatus`, `RunStatus`, `AgentName`, `StepState` (see [requirement.md §4](../requirement.md)).
2. Confirm the ticket status lifecycle including `ESCALATED` for urgent / low-confidence tickets.
3. Confirm the confidence threshold default (`0.6`) and KB `top_k` default (`3`).
4. Draw an architecture diagram: React SPA -> FastAPI -> background CrewAI Flow -> PostgreSQL + pgvector, plus LLM / embedding provider.
5. Prepare 20 labelled sample tickets covering all 4 categories and 4 priorities, at least 2 urgent and at least 2 deliberately ambiguous (to exercise escalation).
6. Review and sign off the API contract in [requirement.md §6](../requirement.md).

## Technical notes

- Sample tickets file: `backend/ticket-service/data/sample_tickets.json`, each item `{ id, subject, body, customer_name, customer_email, expected_category, expected_priority, expected_sentiment }`.
- Architecture diagram: `docs/architecture.md` (Mermaid) or PNG in `docs/`.

## Out of scope

- Writing KB articles (BE-006).

## Acceptance criteria

- [ ] Enums, lifecycle and thresholds documented and agreed.
- [ ] Architecture diagram committed.
- [ ] `sample_tickets.json` has 20 tickets with expected labels; every category and priority appears at least twice.
- [ ] API contract reviewed with frontend screen map (FE-001).

## Test plan

- JSON schema check of `sample_tickets.json` (loaded by BE-015 accuracy script).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Docs committed
- [ ] Status and actual hours updated in the POC plan sheet
