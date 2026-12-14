import { useId } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Area, AreaChart } from 'recharts';

import { Card, CardContent } from '~/shared/components/ui/card';
import { type ChartConfig, ChartContainer } from '~/shared/components/ui/chart';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatNumber,
  formatPercent,
} from '~/shared/lib/format';
import { cn } from '~/shared/lib/utils';

import type { DashboardStats, KpiValue } from '../constants';

const sparkConfig = { value: { label: 'Value', color: 'var(--chart-1)' } } satisfies ChartConfig;

// Change vs the previous period; under 0.5% either way counts as flat.
function Delta({ value, previous }: Pick<KpiValue, 'value' | 'previous'>) {
  // No previous value (or zero): a percentage change would be meaningless.
  if (!previous) return <span className="text-xs text-muted-foreground">No previous data</span>;
  const change = (value - previous) / previous;
  const Icon = Math.abs(change) < 0.005 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  const down = change <= -0.005;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium',
        down ? 'bg-destructive/10 text-destructive' : 'bg-accent text-foreground',
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {change > 0 ? '+' : ''}
      {formatPercent(change)}
      <span className="sr-only"> compared with the previous period</span>
    </span>
  );
}

function Sparkline({ series }: { series: number[] }) {
  // useId() keeps gradient ids unique per card; colons are stripped because `url(#...)` breaks on them.
  const gradientId = `spark-${useId().replace(/:/g, '')}`;
  const data = series.map((value, i) => ({ i, value }));
  return (
    <ChartContainer config={sparkConfig} className="aspect-auto h-10 w-full" aria-hidden>
      <AreaChart data={data} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          dataKey="value"
          type="monotone"
          stroke="var(--color-value)"
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

function KpiCard({
  label,
  kpi,
  display,
  full,
}: {
  label: string;
  kpi: KpiValue;
  display: string;
  full?: string;
}) {
  return (
    <Card className="gap-3 py-4">
      <CardContent className="space-y-2 px-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <Delta value={kpi.value} previous={kpi.previous} />
        </div>
        <p className="font-heading text-2xl font-semibold tracking-tight tabular-nums" title={full}>
          {display}
        </p>
        <Sparkline series={kpi.series} />
      </CardContent>
    </Card>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-10
 * @description KPI row: value, change vs the previous period and a sparkline over the range.
 * Money shows compact (e.g. 1.2M) with the full amount in the tooltip (`title`).
 */
export function KpiCards({ kpis }: { kpis: DashboardStats['kpis'] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Revenue"
        kpi={kpis.revenue}
        display={formatCurrencyCompact(kpis.revenue.value)}
        full={formatCurrency(kpis.revenue.value)}
      />
      <KpiCard
        label="Transactions"
        kpi={kpis.transactions}
        display={formatNumber(kpis.transactions.value)}
      />
      <KpiCard
        label="Average value"
        kpi={kpis.averageValue}
        display={formatCurrencyCompact(kpis.averageValue.value)}
        full={formatCurrency(kpis.averageValue.value)}
      />
      <KpiCard
        label="Conversion rate"
        kpi={kpis.conversionRate}
        display={formatPercent(kpis.conversionRate.value)}
      />
    </div>
  );
}
