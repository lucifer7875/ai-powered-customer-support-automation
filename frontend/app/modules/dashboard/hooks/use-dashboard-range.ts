import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { zonedToday } from '~/shared/lib/format';

import {
  type DashboardRange,
  DEFAULT_RANGE,
  presetStart,
  RANGE_PRESETS,
  type RangePreset,
} from '../constants';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS = new Set<string>(RANGE_PRESETS.map((p) => p.value));
const URL_OPTIONS = { replace: true, preventScrollReset: true } as const;

// Preset ranges always end today in the app time zone, so they stay correct on later visits.
const presetParams = (preset: RangePreset) => {
  const to = zonedToday();
  return { range: preset, from: presetStart(preset, to), to };
};

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-10
 * @description Range lives in the URL as real dates: `?range=<preset|custom>&from=YYYY-MM-DD&to=YYYY-MM-DD`.
 * `from` / `to` are what the dashboard API receives; `range` only marks the active button.
 */
export function useDashboardRange() {
  const [params, setParams] = useSearchParams();
  const rangeParam = params.get('range');
  const from = params.get('from');
  const to = params.get('to');
  const valid = !!from && !!to && ISO_DAY.test(from) && ISO_DAY.test(to) && from <= to;

  // No (or broken) dates in the URL → write the 30-day default so the dates are always visible.
  useEffect(() => {
    if (!valid) setParams(presetParams(DEFAULT_RANGE), URL_OPTIONS);
  }, [valid, setParams]);

  const range = useMemo<DashboardRange>(() => {
    if (valid && from && to) {
      // Unknown `range` values with valid dates are treated as a custom range.
      const preset = rangeParam && PRESETS.has(rangeParam) ? (rangeParam as RangePreset) : 'custom';
      return { from, to, preset };
    }
    const fallback = presetParams(DEFAULT_RANGE);
    return { from: fallback.from, to: fallback.to, preset: DEFAULT_RANGE };
  }, [valid, rangeParam, from, to]);

  const setPreset = useCallback(
    (preset: RangePreset) => setParams(presetParams(preset), URL_OPTIONS),
    [setParams],
  );
  const setCustom = useCallback(
    (customFrom: string, customTo: string) =>
      setParams({ range: 'custom', from: customFrom, to: customTo }, URL_OPTIONS),
    [setParams],
  );

  return { range, setPreset, setCustom };
}
