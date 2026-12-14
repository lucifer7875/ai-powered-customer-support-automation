import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { zonedToday } from '~/shared/lib/format';

import { presetParams, type RangePreset, readRange } from '../constants';

const URL_OPTIONS = { replace: true, preventScrollReset: true } as const;

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Range lives in the URL as real dates: `?range=<preset|custom>&from=YYYY-MM-DD&to=YYYY-MM-DD`.
 * `from` / `to` are what the analytics API receives; `range` only marks the active button. The page
 * loader puts the 30-day default in the URL when the dates are missing.
 */
export function useDashboardRange() {
  const [params, setParams] = useSearchParams();
  const { range } = useMemo(() => readRange(params, zonedToday()), [params]);

  // Preset ranges always end today in the app time zone, so they stay correct on later visits.
  const setPreset = useCallback(
    (preset: RangePreset) => setParams(presetParams(preset, zonedToday()), URL_OPTIONS),
    [setParams],
  );
  const setCustom = useCallback(
    (customFrom: string, customTo: string) =>
      setParams({ range: 'custom', from: customFrom, to: customTo }, URL_OPTIONS),
    [setParams],
  );

  return { range, setPreset, setCustom };
}
