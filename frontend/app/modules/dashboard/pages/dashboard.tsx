import { ChartNoAxesColumn } from 'lucide-react';
import { redirect, useLoaderData, useLocation, useNavigation } from 'react-router';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import {
  TICKET_CATEGORY_LABEL,
  TICKET_PRIORITY_LABEL,
  TICKET_STATUS_LABEL,
} from '~/shared/constants/status';
import { apiGet } from '~/shared/lib/api';
import type { AnalyticsSummary } from '~/shared/lib/api-types';
import { zonedToday } from '~/shared/lib/format';

import { CountBarChart, type CountRow } from '../components/count-bar-chart';
import { KpiCards } from '../components/kpi-cards';
import { RangePicker } from '../components/range-picker';
import { DEFAULT_RANGE, presetParams, readRange } from '../constants';
import { useDashboardRange } from '../hooks/use-dashboard-range';

export const handle: RouteHandle = { breadcrumb: 'Dashboard', permission: 'dashboard.view' };

export function meta() {
  return [{ title: pageTitle('Dashboard') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Loads `GET /api/analytics/summary` for the URL's `from` / `to`. A URL without valid
 * dates is replaced by the 30-day default first, so the dates are always visible and shareable.
 */
export async function clientLoader({ request }: { request: Request }) {
  const url = new URL(request.url);
  const today = zonedToday();
  const { range, valid } = readRange(url.searchParams, today);
  if (!valid) {
    const params = new URLSearchParams(presetParams(DEFAULT_RANGE, today));
    throw redirect(`${url.pathname}?${params.toString()}`);
  }
  return apiGet<AnalyticsSummary>(
    '/api/analytics/summary',
    { from: range.from, to: range.to },
    request.signal,
  );
}

/** One chart row per enum value, in the label map's order (counts come from the server). */
function toRows<K extends string>(
  counts: Record<K, number>,
  labels: Record<K, string>,
): CountRow[] {
  return (Object.keys(labels) as K[]).map((key) => ({
    key,
    label: labels[key],
    count: counts[key] ?? 0,
  }));
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Dashboard at `/dashboard` (the home page after login): KPI cards and tickets by
 * category, priority and status for the date range in the URL. All numbers come from the server.
 * Changing the range shows skeletons; no tickets in the range shows "No data yet".
 */
export default function Dashboard() {
  const summary = useLoaderData<typeof clientLoader>();
  const { range, setPreset, setCustom } = useDashboardRange();
  const navigation = useNavigation();
  const location = useLocation();
  // A new range is loading: same page, new search params.
  const loading =
    navigation.state === 'loading' && navigation.location.pathname === location.pathname;

  return (
    <div className="space-y-6" aria-busy={loading}>
      <PageHeader
        title="Dashboard"
        description="How the AI and your team are handling tickets."
        actions={<RangePicker range={range} onPreset={setPreset} onCustom={setCustom} />}
      />

      <KpiCards summary={summary} loading={loading} />

      {summary.total_tickets === 0 && !loading ? (
        <div className="rounded-xl border">
          <EmptyState
            icon={ChartNoAxesColumn}
            title="No data yet"
            description="Charts appear here once tickets are created in this date range."
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <CountBarChart
            title="Tickets by category"
            description="Classified tickets only"
            rows={toRows(summary.by_category, TICKET_CATEGORY_LABEL)}
            color="var(--chart-1)"
            loading={loading}
          />
          <CountBarChart
            title="Tickets by priority"
            description="Classified tickets only"
            rows={toRows(summary.by_priority, TICKET_PRIORITY_LABEL)}
            color="var(--chart-2)"
            loading={loading}
          />
          <CountBarChart
            title="Tickets by status"
            rows={toRows(summary.by_status, TICKET_STATUS_LABEL)}
            color="var(--chart-4)"
            loading={loading}
          />
        </div>
      )}
    </div>
  );
}
