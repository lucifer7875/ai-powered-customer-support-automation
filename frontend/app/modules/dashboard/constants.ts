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

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS = new Set<string>(RANGE_PRESETS.map((p) => p.value));

/** URL params of a preset range ending `today`: `{ range, from, to }`. */
export function presetParams(preset: RangePreset, today: string) {
  return { range: preset, from: presetStart(preset, today), to: today };
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description The range in the URL (`?range=<preset|custom>&from=YYYY-MM-DD&to=YYYY-MM-DD`).
 * `valid` is false when the dates are missing or broken; `range` is then the 30-day default. Used
 * by the page loader and the range picker, so both always agree.
 */
export function readRange(
  params: URLSearchParams,
  today: string,
): { range: DashboardRange; valid: boolean } {
  const rangeParam = params.get('range');
  const from = params.get('from');
  const to = params.get('to');
  if (from && to && ISO_DAY.test(from) && ISO_DAY.test(to) && from <= to) {
    // Unknown `range` values with valid dates are treated as a custom range.
    const preset = rangeParam && PRESETS.has(rangeParam) ? (rangeParam as RangePreset) : 'custom';
    return { range: { from, to, preset }, valid: true };
  }
  const fallback = presetParams(DEFAULT_RANGE, today);
  return { range: { from: fallback.from, to: fallback.to, preset: DEFAULT_RANGE }, valid: false };
}
