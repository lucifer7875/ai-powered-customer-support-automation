import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';

import { type ChartConfig, ChartContainer } from '~/shared/components/ui/chart';
import { useReducedMotion } from '~/shared/hooks/use-reduced-motion';
import { formatNumber } from '~/shared/lib/format';

import { DashboardCard } from './dashboard-card';

export interface CountRow {
  key: string;
  label: string;
  count: number;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Horizontal bar chart of ticket counts (one bar per enum value, count at the bar's
 * end). The chart is hidden from screen readers; a visually hidden table gives the same numbers.
 */
export function CountBarChart({
  title,
  description,
  rows,
  color,
  loading,
}: {
  title: string;
  description?: string;
  rows: CountRow[];
  /** A chart token, e.g. `var(--chart-1)`. */
  color: string;
  loading?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const config = { count: { label: 'Tickets', color } } satisfies ChartConfig;

  return (
    <DashboardCard title={title} description={description} loading={loading}>
      <ChartContainer config={config} className="aspect-auto h-48 w-full" aria-hidden>
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={96}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12 }}
          />
          <Bar
            dataKey="count"
            fill="var(--color-count)"
            radius={4}
            barSize={18}
            isAnimationActive={!reducedMotion}
          >
            <LabelList
              dataKey="count"
              position="right"
              className="fill-foreground"
              fontSize={12}
              formatter={(value) => formatNumber(Number(value))}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Value</th>
            <th scope="col">Tickets</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{formatNumber(row.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DashboardCard>
  );
}
