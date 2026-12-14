import {
  CircleCheckBig,
  CircleX,
  type LucideIcon,
  Ticket,
  Timer,
  TriangleAlert,
} from 'lucide-react';

import { Card, CardContent } from '~/shared/components/ui/card';
import { Skeleton } from '~/shared/components/ui/skeleton';
import type { AnalyticsSummary } from '~/shared/lib/api-types';
import { formatDecimal, formatNumber, formatPercentValue } from '~/shared/lib/format';

interface Kpi {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}

// Every value is a server number; the UI only formats it. Goals come from the POC success metrics.
function toKpis(summary: AnalyticsSummary): Kpi[] {
  return [
    {
      label: 'Total tickets',
      value: formatNumber(summary.total_tickets),
      hint: 'Created in this range',
      icon: Ticket,
    },
    {
      label: 'Approved without edits',
      value: formatPercentValue(summary.approved_without_edits_pct),
      hint: 'Goal: 60% or more',
      icon: CircleCheckBig,
    },
    {
      label: 'Escalation rate',
      value: formatPercentValue(summary.escalation_rate_pct),
      hint: 'Of finished AI runs',
      icon: TriangleAlert,
    },
    {
      label: 'Avg AI processing time',
      value: `${formatDecimal(summary.avg_processing_seconds)} s`,
      hint: 'Goal: under 60 s',
      icon: Timer,
    },
    {
      label: 'Failed AI runs',
      value: formatNumber(summary.failed_runs),
      hint: 'Need a rerun',
      icon: CircleX,
    },
  ];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description KPI row from `GET /api/analytics/summary`: total tickets, % approved without edits,
 * escalation rate, average AI time and failed runs. `loading` shows skeleton values.
 */
export function KpiCards({ summary, loading }: { summary: AnalyticsSummary; loading?: boolean }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {toKpis(summary).map((kpi) => (
        <Card key={kpi.label} className="gap-0 py-4">
          <CardContent className="flex flex-col gap-2 px-4">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-sm font-medium text-muted-foreground">{kpi.label}</dt>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <kpi.icon className="size-4" aria-hidden />
              </span>
            </div>
            <dd className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
              {loading ? <Skeleton className="h-8 w-20" /> : kpi.value}
            </dd>
            <dd className="text-xs text-muted-foreground">{kpi.hint}</dd>
          </CardContent>
        </Card>
      ))}
    </dl>
  );
}
