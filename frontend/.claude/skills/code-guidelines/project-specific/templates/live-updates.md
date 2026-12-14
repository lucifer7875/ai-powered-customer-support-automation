# Live updates (AI run progress)

Applies to the agent step tracker on `/tickets/:id` (FE-006) and the "Retry AI" flow (FE-010).
Endpoint and payload: [api-contract.md](api-contract.md). One way to do it: polling through one hook.

## Payload (`GET /api/tickets/{id}/status`)

```ts
interface RunStatusResponse {
  ticket_status: TicketStatus;
  run: {
    id: number;
    status: RunStatus;
    started_at: string | null;
    finished_at: string | null;
    duration_ms: number | null;
    error_message: string | null;
  };
  steps: {
    agent: AgentName;
    state: StepState;
    started_at: string | null;
    finished_at: string | null;
  }[];
}
```

Steps always come in the order `CLASSIFIER`, `KB_SEARCHER`, `REPLY_WRITER`; render them in that order.

## Rules

| #   | Rule                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | All polling goes through `useRunStatus(ticketId)` in `app/modules/tickets/hooks/use-run-status.ts`; no other `setInterval` / fetch loop for run status. |
| 2   | Interval and limits are constants in `app/modules/tickets/constants.ts`: `RUN_STATUS_POLL_MS = 2500`, `MAX_POLL_ERRORS = 3`.                            |
| 3   | Fetch once on mount; keep polling only while `run.status` is `QUEUED` or `RUNNING`; stop on `DONE` / `FAILED`.                                          |
| 4   | Chain `setTimeout` after each response (one request in flight); never `setInterval`.                                                                    |
| 5   | Skip the request while `document.hidden` is true; keep the timer so polling resumes when the tab is visible.                                            |
| 6   | Cleanup on unmount: `AbortController.abort()` + `clearTimeout`; an aborted request never sets state.                                                    |
| 7   | When the run leaves `QUEUED` / `RUNNING`, call `useRevalidator().revalidate()` once so classification, sources and draft load from the detail loader.   |
| 8   | Errors: retry silently; after `MAX_POLL_ERRORS` failures in a row, stop and show "Live updates paused" with a Retry button.                             |
| 9   | Render the tracker with `key={run.id}` so a rerun (new run id) starts with fresh hook state.                                                            |
| 10  | Announce step changes in one `aria-live="polite"` region (for example "Reply Writer finished"); never announce every poll.                              |
| 11  | Spinner for a running step uses `Spinner` from `ui/` and `motion-reduce:animate-none`.                                                                  |
| 12  | The UI shows server state only: no client timers that fake progress, no client-side duration math beyond formatting.                                    |

✅ `timer = setTimeout(tick, RUN_STATUS_POLL_MS);` after the response is handled
❌ `setInterval(() => fetch(url).then(...), 2000)` inside a component

## Reference shape (adapt, keep the rules)

```ts
export function useRunStatus(ticketId: string) {
  const [data, setData] = useState<RunStatusResponse | null>(null);
  const [paused, setPaused] = useState(false);
  const running = data !== null && isActiveRun(data.run.status);
  const keepPolling = data === null || running; // first fetch, then only while running

  useEffect(() => {
    if (!keepPolling || paused) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let errors = 0;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const next = await apiGet<RunStatusResponse>(`/api/tickets/${ticketId}/status`, {
            signal: controller.signal,
          });
          errors = 0;
          setData(next);
          if (!isActiveRun(next.run.status)) return; // rule 3: stop
        } catch {
          if (controller.signal.aborted) return;
          errors += 1;
          if (errors >= MAX_POLL_ERRORS) {
            setPaused(true); // rule 8
            return;
          }
        }
      }
      timer = setTimeout(tick, RUN_STATUS_POLL_MS);
    };
    void tick();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [ticketId, keepPolling, paused]);

  // rule 7: refresh loader data once when a run we saw running finishes
  const revalidator = useRevalidator();
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) void revalidator.revalidate();
    wasRunning.current = running;
  }, [running, revalidator]);

  return { data, paused, resume: () => setPaused(false) };
}
```

`apiGet` comes from `app/shared/lib/api.ts` (FE-003). `isActiveRun(status)` returns true for `QUEUED` / `RUNNING`.

## Optional SSE (`/status/stream`)

Only behind the same `useRunStatus` return shape; fall back to polling on any stream error. Not required for the POC.

## Tests (`use-run-status.test.ts`, `agent-step-tracker.test.tsx`)

- `vi.useFakeTimers()` + MSW returning a sequence: `QUEUED` -> `RUNNING` -> `DONE`; assert steps update and polling stops.
- Escalated run: `KB_SEARCHER` and `REPLY_WRITER` show "Skipped".
- `FAILED` stops polling; 3 network errors in a row show "Live updates paused"; Retry resumes.
- Unmount mid-poll: no further requests, no state update warning.
- Hidden tab (`document.hidden = true`): no request is sent.
