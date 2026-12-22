import { useEffect, useState } from 'react';

import { apiGet } from '~/shared/lib/api';
import type { AiTrace } from '~/shared/lib/api-types';
import { parseError } from '~/shared/lib/errors';

import { isActiveRun, RUN_STATUS_POLL_MS } from '../constants';

/** True while the trace's run is QUEUED / RUNNING (the chart is still moving). */
export const isLiveTrace = (data: AiTrace | null): boolean =>
  data?.run != null && isActiveRun(data.run.status);

interface TraceResult {
  attempt: number;
  data: AiTrace | null;
  error: string | null;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-22
 * @updated 2026-12-22
 * @description Open state and data of the AI trace, for the "How the AI decided" panel and the
 * live "AI flow" card (`startOpen` true: loads at once). Every open (and "Try
 * again") is a new attempt that loads `GET /api/tickets/{id}/ai-trace`; only the answer of the
 * current attempt is shown (no stale data). While the run is QUEUED / RUNNING the panel refreshes
 * every RUN_STATUS_POLL_MS (the last answer stays on screen meanwhile), so the flow chart moves
 * live. Requests are aborted when the panel closes or the page unmounts.
 */
export function useAiTrace(ticketId: number, startOpen = false) {
  const [open, setOpenState] = useState(startOpen);
  const [attempt, setAttempt] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<TraceResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    apiGet<AiTrace>(`/api/tickets/${ticketId}/ai-trace`, undefined, controller.signal)
      .then((data) => setResult({ attempt, data, error: null }))
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ attempt, data: null, error: parseError(err).message });
        }
      });
    return () => controller.abort();
  }, [ticketId, open, attempt, refresh]);

  const current = result?.attempt === attempt ? result : null;
  const data = current?.data ?? null;
  const running = open && isLiveTrace(data);

  // Poll while the run is going: one timer per answer, so one request at a time.
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setRefresh((n) => n + 1), RUN_STATUS_POLL_MS);
    return () => clearTimeout(timer);
  }, [running, data]);

  const reload = () => setAttempt((n) => n + 1);
  const setOpen = (next: boolean) => {
    if (next) reload(); // a fresh load on every open
    setOpenState(next);
  };

  return { open, setOpen, data, error: current?.error ?? null, reload };
}
