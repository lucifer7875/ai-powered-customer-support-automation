import { formatDistanceToNowStrict } from 'date-fns';

import { APP } from '~/shared/constants/app';

const { locale, currency, timeZone } = APP;

const money = new Intl.NumberFormat(locale, { style: 'currency', currency });
const moneyCompact = new Intl.NumberFormat(locale, {
  style: 'currency',
  currency,
  notation: 'compact',
  maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat(locale);
const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });

/** Money in `APP.currency`, e.g. $123,456.00 */
export const formatCurrency = (value: number): string => money.format(value);

/** $1.2K / $3.4M: axis ticks and tight cards only; full value goes in tooltips. */
export const formatCurrencyCompact = (value: number): string => moneyCompact.format(value);

/** 123,456 */
export const formatNumber = (value: number): string => integer.format(value);

/** 0.425 → 42.5% */
export const formatPercent = (ratio: number): string => percent.format(ratio);

const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

/** 4 → 4, 21.46 → 21.5 (a server number shown with at most one decimal) */
export const formatDecimal = (value: number): string => decimal.format(value);

/** A percentage the server already computed (0-100): 66.7 → 66.7% (no maths in the UI). */
export const formatPercentValue = (value: number): string => `${decimal.format(value)}%`;

/** "12 min ago" */
export const formatRelative = (date: Date | string): string =>
  formatDistanceToNowStrict(new Date(date), { addSuffix: true });

const zonedParts = (date: Date, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat(locale, { timeZone, ...options })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  ) as Record<Intl.DateTimeFormatPartTypes, string>;

/** `dd MMM yyyy, hh:mm a` in `APP.timeZone` (project convention). */
export function formatDateTime(date: Date | string): string {
  const p = zonedParts(new Date(date), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}

/** `dd MMM` in `APP.timeZone` (chart axes). */
export function formatDayMonth(date: Date | string): string {
  const p = zonedParts(new Date(date), { day: '2-digit', month: 'short' });
  return `${p.day} ${p.month}`;
}

/** `h a` in `APP.timeZone`, e.g. "8 AM" (hourly chart axes). */
export const formatHour = (date: Date | string): string =>
  new Intl.DateTimeFormat(locale, { timeZone, hour: 'numeric', hour12: true }).format(
    new Date(date),
  );

/** Today's calendar date in `APP.timeZone` as `YYYY-MM-DD`. */
export const zonedToday = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
