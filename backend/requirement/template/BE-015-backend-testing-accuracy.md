# BE-015: Pytest suite + classification accuracy run

| Field | Value |
| --- | --- |
| Ticket ID | BE-015 |
| Area | Backend / QA |
| Plan day / date | Day 18 / 08-Jan-2027 |
| Phase | Week 4: Polish, Test & Demo |
| Milestone | M4: POC demo delivered |
| Priority | High |
| Estimate | 5 h (Day 18 shared with FE-011, 3 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-014 |
| Blocks | BE-016 |

## Source (POC plan)

- **Task:** Testing
- **Details:** Pytest for APIs; accuracy run on 20 labelled tickets (record classification accuracy); frontend smoke tests of main flows; fix bugs.
- **Deliverable:** Test report with accuracy %

## Goal

Proof that the API works and the classifier meets the >= 80% accuracy target.

## Requirements

1. Pytest covers: health, ticket CRUD, filters/paging, status, review actions and transitions, KB CRUD, analytics, rerun, error shape.
2. LLM and embeddings mocked in unit/API tests (no network in CI tests).
3. Accuracy script `python -m app.scripts.accuracy_report` runs the real classifier on the 20 labelled tickets and writes `docs/test-report.md` with: category accuracy, priority accuracy, confusion table, escalation count, average / max processing time.
4. Fix bugs found; record fixes in the report.

## Acceptance criteria

- [ ] `pytest` passes in the backend container.
- [ ] Category accuracy >= 80% on the 20 labelled tickets (or gap documented with cause).
- [ ] Average processing time < 60 s recorded.
- [ ] `docs/test-report.md` committed.

## Test plan

- `docker compose exec ticket-service pytest -q` and `python -m app.scripts.accuracy_report`.

## Changed during build

- `app.scripts.accuracy_report` runs the full Flow (not only the classifier) so it also records escalations and
  processing time; it rewrites only the marked section of `docs/test-report.md`.
- The real accuracy run waits for `LLM_API_KEY` and the Docker stack; the report has the automated test results
  and the bugs fixed so far.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Test report committed
- [ ] Status and actual hours updated in the POC plan sheet
