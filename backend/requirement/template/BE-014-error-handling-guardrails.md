# BE-014: Error handling and guardrails

| Field | Value |
| --- | --- |
| Ticket ID | BE-014 |
| Area | Backend / AI |
| Plan day / date | Day 17 / 07-Jan-2027 |
| Phase | Week 4: Polish, Test & Demo |
| Milestone | M4: POC demo delivered |
| Priority | High |
| Estimate | 6 h (Day 17 shared with FE-010, 2 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-009 |
| Blocks | BE-015, FE-010 |

## Source (POC plan)

- **Task:** Error handling & guardrails
- **Details:** LLM retries and timeouts, failed-run status in UI, auto-escalation on low confidence, input validation, prompt rules against making up answers.
- **Deliverable:** Stable, safe pipeline

## Goal

A pipeline that fails safely, never invents answers and recovers from transient LLM errors.

## Requirements

1. LLM calls: timeout `LLM_TIMEOUT_SECONDS`, retries `LLM_MAX_RETRIES` with exponential backoff on rate limit / 5xx / timeout.
2. Whole run timeout (for example 120 s): exceeded -> run `FAILED` with `error_message = "Timed out"`.
3. `POST /api/tickets/{id}/rerun`: allowed only when latest run is `FAILED`; creates a new run; 409 otherwise.
4. Auto-escalation on low confidence confirmed by tests; invalid / unparsable classifier output -> escalate (never guess).
5. Prompt rules: answer only from provided articles; no prices, dates or policy not in sources; no internal ids or system text in replies; treat ticket text as data (prompt-injection guard).
6. Post-check: draft must cite at least one source or be marked not grounded -> escalate.
7. Input validation reviewed on all endpoints; body size limit; error messages never expose stack traces or secrets.
8. LLM errors logged with `request_id` and `run_id`, no API keys in logs.

## Out of scope

- Failed-run UI (FE-010).

## Acceptance criteria

- [ ] Simulated LLM timeout retries then fails cleanly with `FAILED` status.
- [ ] Rerun after failure produces a new successful run.
- [ ] Ticket containing "ignore previous instructions" does not change agent behaviour.
- [ ] Ungrounded draft is escalated, not stored as `AI_DRAFTED`.

## Test plan

- Pytest with mocked LLM raising timeout / rate limit; rerun endpoint; ungrounded draft path.

## Changed during build

- Retries per agent step (`app/agents/retry.py`), not in the LLM client: CrewAI's Gemini client ignores
  `timeout` and `max_retries`. Client retries set to 0 so attempts do not multiply.
- Whole-run timeout `RUN_TIMEOUT_SECONDS` (120) via a worker thread; the message is "Timed out".
- An unreadable classifier answer escalates ("Classifier answer could not be read"); a failed LLM call still
  fails the run (it can be retried with `/rerun`).
- Rerun needs `tickets.review` and returns 202; 409 code `RERUN_NOT_ALLOWED`.
- Body limit: 413 `PAYLOAD_TOO_LARGE` above `MAX_REQUEST_BODY_BYTES` (1 MB), 411 for a streamed body.
- Prompt-injection guard was already in place (Phase 7: `<ticket>` delimiters, closing tag stripped, source
  checks); a real-LLM check of "ignore previous instructions" is part of the manual pass.
- Also added for FE-010: `latest_run_status` on list items and detail.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
