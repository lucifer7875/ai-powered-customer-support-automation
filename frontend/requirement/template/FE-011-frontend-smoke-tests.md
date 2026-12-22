# FE-011: Frontend smoke tests of main flows

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-011                               |
| Area            | Frontend / QA                        |
| Plan day / date | Day 18 / 08-Jan-2027                 |
| Phase           | Week 4: Polish, Test & Demo          |
| Milestone       | M4: POC demo delivered               |
| Priority        | High                                 |
| Estimate        | 3 h (Day 18 shared with BE-015, 5 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | In Progress                          |
| Depends on      | FE-010                               |
| Blocks          | FE-012                               |

## Source (POC plan)

- **Task:** Testing
- **Details:** Pytest for APIs; accuracy run on 20 labelled tickets (record classification accuracy); frontend smoke tests of main flows; fix bugs.
- **Deliverable:** Test report with accuracy %

## Goal

Confidence that every main user flow works before the demo.

## Requirements

1. Smoke tests (Vitest + RTL + MSW, `renderRoutes`) for:
   - Create ticket -> lands on detail.
   - Ticket list filter by status / category / priority.
   - Detail: live progress to done, then draft visible.
   - Approve as-is, edit then approve, reject with reason, resolve.
   - KB add / edit / delete.
   - Dashboard renders metrics.
   - Failed run -> retry.
2. Manual end-to-end pass on the Docker stack with real backend; record results in the test report (`docs/test-report.md`, frontend section).
3. Fix bugs found.

## Acceptance criteria

- [ ] `npm test` passes; `npm run lint` and `npm run typecheck` clean.
- [ ] Manual end-to-end checklist completed and recorded.

## Test plan

- `npm test` locally and in the frontend container.

## Changed during build

- Smoke tests mapped flow by flow in `docs/test-report.md`; new `ticket-retry.test.tsx` covers failed run ->
  Retry AI -> live run -> draft.
- Manual end-to-end pass on the Docker stack still to do (checklist in `docs/test-report.md`).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Status and actual hours updated in the POC plan sheet
