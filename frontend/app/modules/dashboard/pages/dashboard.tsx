import { PageHeader } from '~/shared/components/page-header';
import { APP, pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';

import { KpiCards } from '../components/kpi-cards';
import { RangePicker } from '../components/range-picker';
import { TrendChart } from '../components/trend-chart';
import { useDashboardRange } from '../hooks/use-dashboard-range';
import { useDashboardStats } from '../hooks/use-dashboard-stats';

export const handle: RouteHandle = { breadcrumb: 'Dashboard' };

export function meta() {
  return [{ title: pageTitle('Dashboard') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Dashboard page at `/dashboard`: KPI cards and a trend chart for the date range in
 * the URL (sample data until FE-009). Add new widgets as `DashboardCard`s inside the grid.
 */
export default function Dashboard() {
  const { range, setPreset, setCustom } = useDashboardRange();
  const { data } = useDashboardStats(range);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Here's how ${APP.name} is doing.`}
        actions={<RangePicker range={range} onPreset={setPreset} onCustom={setCustom} />}
      />

      {/* Widgets render once stats are available; each card handles its own loading / error. */}
      {data && (
        <>
          <KpiCards kpis={data.kpis} />
          <div className="grid gap-4 xl:grid-cols-3">
            <TrendChart trend={data.trend} totals={data.kpis} />
          </div>
        </>
      )}
    </div>
  );
}
