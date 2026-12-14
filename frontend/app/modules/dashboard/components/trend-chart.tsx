import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '~/shared/components/ui/chart';
import { ToggleGroup, ToggleGroupItem } from '~/shared/components/ui/toggle-group';
import {
  formatDayMonth,
  formatHour,
  formatCurrency,
  formatCurrencyCompact,
  formatNumber,
} from '~/shared/lib/format';

import type { DashboardStats } from '../constants';
import { DashboardCard } from './dashboard-card';

type Measure = 'revenue' | 'transactions';

const config = {
  revenue: { label: 'Revenue', color: 'var(--chart-1)' },
  transactions: { label: 'Transactions', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** Value / Count switch in the card header. */
function MeasureToggle({ value, onChange }: { value: Measure; onChange: (m: Measure) => void }) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      value={value}
      // Radix sends '' when the active item is clicked again: keep the current measure then.
      onValueChange={(v) => v && onChange(v as Measure)}
      aria-label="Measure"
    >
      <ToggleGroupItem value="revenue">Value</ToggleGroupItem>
      <ToggleGroupItem value="transactions">Count</ToggleGroupItem>
    </ToggleGroup>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-10
 * @description Trend card: one measure at a time (no dual axis), hover tooltip with bucket + value.
 * Toggle switches between Value (revenue) and Count (transactions).
 */
export function TrendChart({
  trend,
  totals,
}: {
  trend: DashboardStats['trend'];
  /** Period totals come from the server KPIs, never summed from the buckets. */
  totals: Pick<DashboardStats['kpis'], Measure>;
}) {
  const [measure, setMeasure] = useState<Measure>('revenue');
  // All buckets on the same day means hourly data: label ticks by hour instead of by date.
  const hourly =
    trend.length > 1 && trend[0]?.bucket.slice(0, 10) === trend.at(-1)?.bucket.slice(0, 10);
  const label = hourly ? formatHour : formatDayMonth;
  const format = measure === 'revenue' ? formatCurrency : formatNumber;
  const total = totals[measure].value;

  return (
    <DashboardCard
      title="Trend"
      description={`${measure === 'revenue' ? formatCurrency(total) : `${formatNumber(total)} transactions`} in this period`}
      className="xl:col-span-2"
      action={<MeasureToggle value={measure} onChange={setMeasure} />}
    >
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <AreaChart data={trend} margin={{ left: 4, right: 8, top: 8 }} accessibilityLayer>
          <defs>
            <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={`var(--color-${measure})`} stopOpacity={0.28} />
              <stop offset="100%" stopColor={`var(--color-${measure})`} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="bucket"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={24}
            tickFormatter={label}
          />
          <YAxis
            width={56}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) =>
              measure === 'revenue' ? formatCurrencyCompact(v) : formatNumber(v)
            }
            allowDecimals={false}
          />
          <ChartTooltip
            cursor={{ strokeDasharray: '4 4' }}
            content={
              <ChartTooltipContent
                indicator="line"
                labelFormatter={(_, payload) => {
                  const bucket = payload?.[0]?.payload?.bucket as string | undefined;
                  return bucket ? label(bucket) : '';
                }}
                formatter={(value) => (
                  <span className="font-medium tabular-nums">{format(Number(value))}</span>
                )}
              />
            }
          />
          <Area
            dataKey={measure}
            type="monotone"
            stroke={`var(--color-${measure})`}
            strokeWidth={2}
            fill="url(#trend-fill)"
            activeDot={{ r: 4 }}
            animationDuration={500}
          />
        </AreaChart>
      </ChartContainer>
    </DashboardCard>
  );
}
