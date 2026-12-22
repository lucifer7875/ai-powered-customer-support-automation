# Dashboard

Updated: 2026-12-22

## Overview

`/dashboard` (FE-009) is the home page after login. It shows how the AI and the team handle tickets in a date
range: five KPI cards and three bar charts (tickets by category, priority and status). Every number comes from
`GET /api/analytics/summary`; the page only formats it.

## Why

The POC is judged on its success metrics (approved without edits, processing time, escalations). The dashboard
shows them live, so the demo and the review session can be read from one screen.

## How it works

```mermaid
flowchart LR
  U[/dashboard?range&from&to/] --> L[clientLoader]
  L -->|dates missing or broken| R[redirect to 30-day default]
  L -->|GET /api/analytics/summary?from&to| S[(ticket-service)]
  U --> P[RangePicker] -->|replace URL params| U
  U --> K[KpiCards]
  U --> C[CountBarChart x3]
```

- **Range:** presets Today, 7 days, 30 days (default), Monthly, Quarterly, Yearly, or a custom from / to. The
  range lives in the URL (`?range=<preset|custom>&from=YYYY-MM-DD&to=YYYY-MM-DD`), so a link shows the same
  numbers. Days are calendar days in `APP.timeZone`; the year starts in `APP.fiscalYearStartMonth`.
- **KPI cards:**

  | Card                   | Server field                 | Meaning                                                                    |
  | ---------------------- | ---------------------------- | -------------------------------------------------------------------------- |
  | Total tickets          | `total_tickets`              | Tickets created in the range                                               |
  | Approved without edits | `approved_without_edits_pct` | Approved replies sent as drafted / all approved replies (goal 60% or more) |
  | Escalation rate        | `escalation_rate_pct`        | Escalated finished AI runs / finished AI runs                              |
  | Avg AI processing time | `avg_processing_seconds`     | Average AI run time in seconds (goal under 60 s)                           |
  | Failed AI runs         | `failed_runs`                | Runs that failed and need "Retry AI"                                       |

- **Charts:** one bar per enum value in the label map's order (missing values show 0). Category and priority
  count classified tickets only. Each chart has a screen-reader table.
- **States:** changing the range shows skeletons (`aria-busy`); no tickets in the range shows "No data yet";
  API errors go to the shell error view.

## API

| Action       | Call                                                       | Right            |
| ------------ | ---------------------------------------------------------- | ---------------- |
| Load summary | `GET /api/analytics/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | `dashboard.view` |

## Files

- Page `app/modules/dashboard/pages/dashboard.tsx` (route `app/routes/_admin.dashboard.tsx` re-exports
  `clientLoader`).
- `components/kpi-cards.tsx`, `components/count-bar-chart.tsx`, `components/range-picker.tsx`,
  `components/dashboard-card.tsx`, `hooks/use-dashboard-range.ts`, `constants.ts` (presets, `readRange`);
  type `AnalyticsSummary` in `app/shared/lib/api-types.ts`.
- Server side: `backend/ticket-service/app/services/analytics_service.py`.
