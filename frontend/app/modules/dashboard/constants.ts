import { APP } from '~/shared/constants/app';

export type RangePreset = 'today' | '7d' | '30d' | 'month' | 'quarter' | 'year';

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'month', label: 'Monthly' },
  { value: 'quarter', label: 'Quarterly' },
  { value: 'year', label: 'Yearly' },
];

export const DEFAULT_RANGE: RangePreset = '30d';

const shiftDays = (day: string, delta: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

/**
 * First day of a preset ending on `today` (`YYYY-MM-DD` in `APP.timeZone`): rolling 1 / 7 / 30
 * days, this month, this quarter (Jan, Apr, Jul, Oct) or this year, starting in `yearStartMonth`
 * (1 = calendar year, 4 = April fiscal year).
 */
export function presetStart(
  preset: RangePreset,
  today: string,
  yearStartMonth: number = APP.fiscalYearStartMonth,
): string {
  const [y, m] = today.split('-').map(Number) as [number, number];
  const pad = (n: number) => String(n).padStart(2, '0');
  switch (preset) {
    case 'today':
      return today;
    case '7d':
      return shiftDays(today, -6);
    case '30d':
      return shiftDays(today, -29);
    case 'month':
      return `${y}-${pad(m)}-01`;
    case 'quarter':
      return `${y}-${pad(m - ((m - 1) % 3))}-01`;
    case 'year':
      return `${m >= yearStartMonth ? y : y - 1}-${pad(yearStartMonth)}-01`;
  }
}

/** Inclusive date range as `YYYY-MM-DD` (calendar days in `APP.timeZone`). */
export interface DashboardRange {
  from: string;
  to: string;
  preset: RangePreset | 'custom';
}

export interface KpiValue {
  value: number;
  previous: number;
  /** One value per bucket of `DashboardStats.trend` (sparkline). */
  series: number[];
}

/**
 * View model for the dashboard: what your stats API should return for a range. Replace the example
 * metrics with your own, and with generated types once the API exists (`useDashboardStats`).
 */
export interface DashboardStats {
  kpis: {
    revenue: KpiValue;
    transactions: KpiValue;
    averageValue: KpiValue;
    conversionRate: KpiValue;
  };
  /** Daily buckets (hourly for a single day, weekly for ranges over 92 days). */
  trend: { bucket: string; revenue: number; transactions: number }[];
}
