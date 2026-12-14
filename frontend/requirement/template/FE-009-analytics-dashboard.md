# FE-009: Analytics dashboard

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-009                               |
| Area            | Frontend                             |
| Plan day / date | Day 16 / 06-Jan-2027                 |
| Phase           | Week 4: Polish, Test & Demo          |
| Milestone       | M4: POC demo delivered               |
| Priority        | Medium                               |
| Estimate        | 5 h (Day 16 shared with BE-013, 3 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | Not Started                          |
| Depends on      | FE-003, BE-013                       |
| Blocks          | -                                    |

## Source (POC plan)

- **Task:** Analytics dashboard
- **Details:** Charts/cards: tickets by category & priority, % approved without edits, escalation rate, average AI processing time.
- **Deliverable:** Dashboard page with key metrics

## Goal

Managers see the key POC metrics at a glance.

## Requirements

1. Replace the starter sample dashboard (`modules/dashboard/sample-data.ts`) with real data from `GET /api/analytics/summary`.
2. KPI cards: total tickets, % approved without edits (target 60%), escalation rate, average AI processing time (target < 60 s), failed runs.
3. Bar chart: tickets by category. Bar chart: tickets by priority. Optional: tickets by status.
4. Optional date range (`from`, `to`) in URL params, using the existing range picker.
5. All numbers come from the server; the UI only formats them (`shared/lib/format.ts`).
6. Charts have accessible titles and a text / table fallback.

## UI states

- Loading: card and chart skeletons.
- Empty (no tickets): "No data yet" message, cards show 0.
- Error: error card with retry.

## Technical notes

- Module: `app/modules/dashboard/` (reuse `kpi-cards.tsx`, `dashboard-card.tsx`, Recharts via `ui/chart.tsx`).
- Route `_admin.dashboard.tsx`.

## Acceptance criteria

- [ ] Cards and charts match the API response.
- [ ] No client-side percentage or average calculation.
- [ ] Empty database shows zeros, not errors.

## Test plan

- Vitest + MSW: populated, empty and error fixtures.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Loading, empty and error states; accessible charts
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
