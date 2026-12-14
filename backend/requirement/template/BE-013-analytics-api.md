# BE-013: Analytics summary API

| Field | Value |
| --- | --- |
| Ticket ID | BE-013 |
| Area | Backend |
| Plan day / date | Day 16 / 06-Jan-2027 |
| Phase | Week 4: Polish, Test & Demo |
| Milestone | M4: POC demo delivered |
| Priority | Medium |
| Estimate | 3 h (Day 16 shared with FE-009, 5 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-011 |
| Blocks | FE-009 |

## Source (POC plan)

- **Task:** Analytics dashboard
- **Details:** Charts/cards: tickets by category & priority, % approved without edits, escalation rate, average AI processing time.
- **Deliverable:** Dashboard page with key metrics

## Goal

All dashboard metrics computed on the server in one call.

## Requirements

1. `GET /api/analytics/summary?from=&to=` (optional UTC dates) returns:
   ```json
   {
     "total_tickets": 0,
     "by_category": { "BILLING": 0, "TECHNICAL": 0, "ACCOUNT": 0, "GENERAL": 0 },
     "by_priority": { "LOW": 0, "MEDIUM": 0, "HIGH": 0, "URGENT": 0 },
     "by_status": { "NEW": 0, "AI_DRAFTED": 0, "ESCALATED": 0, "APPROVED": 0, "REJECTED": 0, "RESOLVED": 0 },
     "approved_without_edits_pct": 0.0,
     "escalation_rate_pct": 0.0,
     "avg_processing_seconds": 0.0,
     "failed_runs": 0
   }
   ```
2. `approved_without_edits_pct` = approved replies with `edited=false` / all approved replies x 100.
3. `escalation_rate_pct` = escalated runs / completed runs x 100.
4. `avg_processing_seconds` = average `duration_ms` of `DONE` runs / 1000.
5. Zero denominators return `0.0` (never error / NaN). Every enum key always present.

## Out of scope

- Charts (FE-009).

## Acceptance criteria

- [ ] Values match hand-calculated numbers on a seeded dataset.
- [ ] Empty database returns all zeros.

## Test plan

- Pytest with a fixed fixture dataset and an empty dataset.

## Changed during build

- Built early, in Phase 4 (asked by Hardik on 14-Dec-2026: dashboard with real numbers after login), before BE-011.
  The numbers stay near zero until the AI pipeline (BE-009, BE-011) writes runs and replies.
- `from` / `to` filter by the ticket's creation day (UTC, both inclusive); runs and replies follow their ticket.
  `from` after `to` -> 422 with `field_errors.to`.
- "Escalated runs / completed runs" = escalated `DONE` runs / all `DONE` runs. Percentages and seconds are rounded
  to 1 decimal.
- Needs `dashboard.view` (BE-023).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
