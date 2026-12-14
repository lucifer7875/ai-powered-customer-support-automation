import type { DashboardRange, DashboardStats, KpiValue } from './constants';

// Deterministic SAMPLE data standing in for your dashboard stats API until it exists.
// Plays the server's role, so derived numbers (averages, rates) are computed here, never in widgets.

/** Small seeded PRNG so the same range always shows the same numbers. */
function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = 86_400_000;
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

/** Bucket start times (UTC ISO): hourly for one day, weekly over 92 days, else daily. */
function buckets(range: DashboardRange): string[] {
  const start = Date.parse(`${range.from}T00:00:00Z`);
  const days = Math.max(1, Math.round((Date.parse(`${range.to}T00:00:00Z`) - start) / DAY) + 1);
  if (days === 1) {
    return Array.from({ length: 12 }, (_, i) =>
      new Date(start + (8 + i) * 3_600_000).toISOString(),
    );
  }
  if (days > 92) {
    return Array.from({ length: Math.ceil(days / 7) }, (_, i) =>
      new Date(start + i * 7 * DAY).toISOString(),
    );
  }
  return Array.from({ length: days }, (_, i) => new Date(start + i * DAY).toISOString());
}

const kpi = (series: number[], drift: number): KpiValue => {
  const value = series.reduce((a, b) => a + b, 0);
  return { value, previous: Math.round(value * drift), series };
};

export function sampleDashboardStats(range: DashboardRange): DashboardStats {
  const rand = seeded(hash(`${range.from}|${range.to}`));
  const int = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1));
  const points = buckets(range);
  // `points.length > 1` is checked first, so both entries exist.
  const weekly = points.length > 1 && Date.parse(points[1]!) - Date.parse(points[0]!) === 7 * DAY;
  const hourly = points.length === 12 && range.from === range.to;

  const trend = points.map((bucket) => {
    const transactions = hourly ? int(0, 3) : weekly ? int(30, 85) : int(3, 14);
    let revenue = 0;
    for (let i = 0; i < transactions; i += 1) revenue += int(18, 160) * 10;
    return { bucket, transactions, revenue };
  });

  const revenue = kpi(
    trend.map((t) => t.revenue),
    0.78 + rand() * 0.35,
  );
  const transactions = kpi(
    trend.map((t) => t.transactions),
    0.8 + rand() * 0.3,
  );
  const averageValue: KpiValue = {
    value: transactions.value ? Math.round(revenue.value / transactions.value) : 0,
    previous: transactions.previous ? Math.round(revenue.previous / transactions.previous) : 0,
    series: trend.map((t) => (t.transactions ? Math.round(t.revenue / t.transactions) : 0)),
  };
  const conversionRate: KpiValue = {
    value: 0.02 + rand() * 0.04,
    previous: 0.02 + rand() * 0.04,
    series: trend.map(() => 0.02 + rand() * 0.04),
  };

  return { kpis: { revenue, transactions, averageValue, conversionRate }, trend };
}
