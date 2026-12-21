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
| Status | In Progress |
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

## Changed during build

- LLM provider is a setting (`LLM_MODEL=<provider>/<model>`, `LLM_API_KEY`): Gemini by default
  (`gemini/gemini-3.5-flash`, CrewAI's native Google client), DeepSeek or OpenRouter through CrewAI's built-in
  OpenAI-compatible client. LiteLLM is not installed.
- CrewAI 1.15 needs `pydantic<2.13`, so the ticket service pins `pydantic>=2.12` (the auth service keeps 2.14).
- CrewAI telemetry, tracing and version check are switched off (`app/agents/__init__.py`): ticket text stays private.
- Prompt placeholders use `[name]` and are filled in code, so braces in ticket text are never template variables;
  a closing `</ticket>` tag inside the text is removed.
- Status stays In Progress until the 20-sample run is done with a real `LLM_API_KEY`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
