import { useMemo } from 'react';

import type { DashboardRange, DashboardStats } from '../constants';
import { sampleDashboardStats } from '../sample-data';

export interface DashboardStatsResult {
  data: DashboardStats | undefined;
  loading: boolean;
  error: Error | undefined;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-10
 * @description Single data source for every dashboard widget. Today: sample data. When your server has a stats
 * endpoint, fetch `DashboardStats` for `range.from` / `range.to` here (e.g. `fetch` in an effect or
 * your data library's query hook) and return the same shape; widgets stay unchanged.
 */
export function useDashboardStats(range: DashboardRange): DashboardStatsResult {
  const data = useMemo(() => sampleDashboardStats(range), [range]);
  return { data, loading: false, error: undefined };
}
