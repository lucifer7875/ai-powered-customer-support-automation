import { useEffect, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';

import { AGENT_NAME_LABEL } from '~/shared/constants/status';
import { apiGet } from '~/shared/lib/api';
import type { RunStatusResponse } from '~/shared/lib/api-types';

import { isActiveRun, MAX_POLL_ERRORS, RUN_STATUS_POLL_MS } from '../constants';

type Steps = RunStatusResponse['steps'];

const FINISHED_TEXT = { DONE: 'finished', FAILED: 'failed', SKIPPED: 'skipped' } as const;

/** Screen-reader text for steps whose state changed since the last poll, e.g. "Classifier finished". */
export function describeStepChanges(before: Steps, after: Steps): string {
  const changes: string[] = [];
  for (const step of after) {
    const previous = before.find((item) => item.agent === step.agent);
    if (previous?.state === step.state) continue;
    const label = AGENT_NAME_LABEL[step.agent];
    if (step.state === 'RUNNING') changes.push(`${label} started`);
    else if (step.state !== 'PENDING') changes.push(`${label} ${FINISHED_TEXT[step.state]}`);
  }
  return changes.join('. ');
}

const isRunning = (data: RunStatusResponse | null) =>
  data !== null && data.run !== null && isActiveRun(data.run.status);

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Live AI progress of a ticket (FE-006), following templates/live-updates.md: one
 * request in flight (chained `setTimeout`), polls only while the run is QUEUED / RUNNING, skips
 * while the tab is hidden, aborts on unmount, pauses after MAX_POLL_ERRORS failures in a row, and
 * revalidates the page once when a run it saw running ends (so the draft and sources load).
 */
export function useRunStatus(ticketId: number) {
  const [data, setData] = useState<RunStatusResponse | null>(null);
  const [paused, setPaused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const lastSteps = useRef<Steps | null>(null);
  const running = isRunning(data);
  const keepPolling = data === null || running; // first fetch, then only while running

  useEffect(() => {
    if (!keepPolling || paused) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errors = 0;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const next = await apiGet<RunStatusResponse>(
            `/api/tickets/${ticketId}/status`,
            undefined,
            controller.signal,
          );
          errors = 0;
          // The first answer is the starting point, not a change worth announcing.
          if (lastSteps.current)
            setAnnouncement(describeStepChanges(lastSteps.current, next.steps));
          lastSteps.current = next.steps;
          setData(next);
          if (!isRunning(next)) return; // run ended (or never ran): stop polling
        } catch {
          if (controller.signal.aborted) return;
          errors += 1;
          if (errors >= MAX_POLL_ERRORS) {
            setPaused(true);
            return;
          }
        }
      }
      timer = setTimeout(() => void tick(), RUN_STATUS_POLL_MS);
    };
    void tick();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [ticketId, keepPolling, paused]);

  // Reload the page data once when a run we saw running has ended.
  const { revalidate } = useRevalidator();
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) void revalidate();
    wasRunning.current = running;
  }, [running, revalidate]);

  return { data, paused, announcement, resume: () => setPaused(false) };
}
