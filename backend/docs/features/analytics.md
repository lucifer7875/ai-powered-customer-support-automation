# Analytics

Updated: 2026-12-14

## Overview
`GET /api/analytics/summary` returns every dashboard number in one call: ticket counts by category, priority and
status, % of approved replies sent without edits, escalation rate, average AI processing time and failed runs.

## Why
The dashboard (FE-009) shows KPI cards and charts after login. The project rule is "no business calculations in the
UI", so every rate is computed here (`requirement/template/BE-013-analytics-api.md`). Built in Phase 4, before the
AI pipeline, so the dashboard uses real data from Phase 5 on.

## How it works
```mermaid
flowchart LR
  R[routes/analytics.py] --> S[services/analytics_service.py]
  S --> T[(tickets)]
  S --> A[(ai_runs)]
  S --> P[(replies)]
```
- A handful of `COUNT` / `AVG` queries, each joined to `tickets` so the optional date range applies to all of them.
- `from` / `to` are UTC dates, both inclusive, compared with the ticket's `created_at`. Runs and replies follow
  their ticket (a run of a ticket created in the range counts, whenever it ran).
- Every enum key is always present (`0` when there is none); unclassified tickets (null category / priority) only
  count in `total_tickets` and `by_status`.

| Field | Formula |
| --- | --- |
| `approved_without_edits_pct` | replies with `review_action=APPROVED` and `edited=false` / all approved replies x 100 |
| `escalation_rate_pct` | `DONE` runs with `escalated=true` / all `DONE` runs x 100 |
| `avg_processing_seconds` | average `duration_ms` of `DONE` runs / 1000 |
| `failed_runs` | runs with status `FAILED` |

Percentages and seconds are rounded to 1 decimal. A zero denominator gives `0.0`, never an error or NaN.

## API
| Method | Path | Right | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/analytics/summary?from=&to=` | `dashboard.view` | 200 `AnalyticsSummaryOut` | 401, 403, 422 |

- 422 `VALIDATION_ERROR`: a date that is not `YYYY-MM-DD` (`field_errors.from` / `.to`), or `from` after `to`
  (`field_errors.to`).

```json
{
  "total_tickets": 4,
  "by_category": { "BILLING": 2, "TECHNICAL": 1, "ACCOUNT": 0, "GENERAL": 0 },
  "by_priority": { "LOW": 1, "MEDIUM": 0, "HIGH": 1, "URGENT": 1 },
  "by_status": { "NEW": 1, "AI_DRAFTED": 1, "ESCALATED": 1, "APPROVED": 1, "REJECTED": 0, "RESOLVED": 0 },
  "approved_without_edits_pct": 66.7,
  "escalation_rate_pct": 33.3,
  "avg_processing_seconds": 4.0,
  "failed_runs": 1
}
```

## Usage
Log in first (see `features/auth.md`), then:
```bash
curl -b jar localhost:8000/api/analytics/summary
curl -b jar 'localhost:8000/api/analytics/summary?from=2026-12-01&to=2026-12-31'
```

## Configuration
No analytics env vars. Login settings as in `features/tickets.md` (`JWT_PUBLIC_KEY_PATH`, `JWT_ISSUER`).

## Files (in `backend/ticket-service/`)
- `app/api/routes/analytics.py`: endpoint and its right
- `app/services/analytics_service.py`: queries, formulas, date range check
- `app/schemas/analytics.py`: `AnalyticsQuery` (`from` / `to` aliases), `AnalyticsSummaryOut`
- `tests/api/test_analytics.py`: API tests; `tests/api/test_permissions.py`: 401 / 403

## Security
- Needs a login and `dashboard.view` (BE-023); the default roles give it to every role.
- Returns counts only: no customer names, emails or ticket text.
- Dates are parsed by Pydantic and passed as bound parameters (no SQL built from input).

## Testing
`pytest tests/api/test_analytics.py`: empty DB returns zeros with every key; a 4-ticket dataset matches
hand-calculated numbers (66.7 %, 33.3 %, 4.0 s, 1 failed run); `to` includes the whole day; 422 for `from` after
`to` and for a bad date.

## Limitations
- Numbers stay near zero until the AI pipeline (BE-009, BE-011) writes runs and reviewed replies.
- No time series yet (per-day counts); add them here if the dashboard needs trend charts.
- Counts run live on each call (fine for the POC data size; no caching).

## Changelog
- 2026-12-14: Summary endpoint added (BE-013, built early in Phase 4).
