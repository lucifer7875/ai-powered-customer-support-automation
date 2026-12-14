# BE-005: Ticket Classifier agent

| Field | Value |
| --- | --- |
| Ticket ID | BE-005 |
| Area | Backend / AI |
| Plan day / date | Day 6 / 21-Dec-2026 |
| Phase | Week 2: CrewAI Core |
| Milestone | M2: AI pipeline working |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-001, BE-004 |
| Blocks | BE-008 |

## Source (POC plan)

- **Task:** Classifier agent
- **Details:** Install CrewAI; configure LLM; create Ticket Classifier agent + task returning Pydantic output (category, priority, sentiment, confidence, reasoning). Test on sample tickets.
- **Deliverable:** Classifier returns structured JSON

## Goal

An agent that turns a ticket into a validated classification object.

## Requirements

1. Install `crewai`; configure LLM from `LLM_MODEL` / `LLM_API_KEY` (small, cheap model).
2. Agent "Ticket Classifier" with role, goal, backstory in `app/agents/config/agents.yaml`; task in `tasks.yaml`.
3. Task uses `output_pydantic=ClassificationResult` with fields: `category: TicketCategory`, `priority: TicketPriority`, `sentiment: Sentiment`, `confidence: float (0-1)`, `reasoning: str`.
4. Prompt includes the category and priority definitions from BE-001 and examples of each priority (Urgent = outage, security, payment failure blocking use).
5. Function `classify_ticket(subject, body) -> ClassificationResult` usable outside the Flow for testing.
6. Script `python -m app.scripts.classify_samples` runs all 20 sample tickets and prints predicted vs expected.

## Technical notes

- Temperature low (0 to 0.2) for consistency.
- Ticket text is untrusted: wrap it in clear delimiters and instruct the model to treat it as data.

## Out of scope

- Routing and persistence (BE-008, BE-009).

## Acceptance criteria

- [ ] `classify_ticket` returns a valid `ClassificationResult` for all 20 sample tickets.
- [ ] Output enums always match the defined values (Pydantic validation passes).
- [ ] First accuracy reading recorded in ticket notes (target >= 80% by BE-015).

## Test plan

- Unit test with a mocked LLM verifying parsing and validation.
- Manual run of `classify_samples` against the real model.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
