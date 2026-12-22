import { CircleCheck, CircleDashed, CircleMinus, CircleX, RefreshCw } from 'lucide-react';

import { StatusBadge } from '~/shared/components/status-badge';
import { Button } from '~/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/shared/components/ui/card';
import { Skeleton } from '~/shared/components/ui/skeleton';
import { Spinner } from '~/shared/components/ui/spinner';
import {
  AGENT_NAME_LABEL,
  RUN_STATUS_LABEL,
  RUN_STATUS_TONE,
  STEP_STATE_LABEL,
} from '~/shared/constants/status';
import type { RunStatusResponse, StepState } from '~/shared/lib/api-types';
import { formatDecimal } from '~/shared/lib/format';
import { cn } from '~/shared/lib/utils';

import { useRunStatus } from '../hooks/use-run-status';
import { AiTraceButton } from './ai-trace-sheet';

/** Icon per step state; the text label next to it carries the meaning (never the icon alone). */
function StepIcon({ state }: { state: StepState }) {
  const className = 'size-4 shrink-0';
  if (state === 'RUNNING')
    return <Spinner className={cn(className, 'motion-reduce:animate-none')} />;
  if (state === 'DONE')
    return <CircleCheck className={cn(className, 'text-primary')} aria-hidden />;
  if (state === 'FAILED')
    return <CircleX className={cn(className, 'text-destructive')} aria-hidden />;
  if (state === 'SKIPPED')
    return <CircleMinus className={cn(className, 'text-muted-foreground')} aria-hidden />;
  return <CircleDashed className={cn(className, 'text-muted-foreground')} aria-hidden />;
}

function StepList({ steps }: { steps: RunStatusResponse['steps'] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step) => (
        <li key={step.agent} className="flex items-center gap-3 text-sm">
          <StepIcon state={step.state} />
          <span className="flex-1 font-medium">{AGENT_NAME_LABEL[step.agent]}</span>
          <span
            className={cn(
              'text-xs text-muted-foreground',
              step.state === 'FAILED' && 'text-destructive',
            )}
          >
            {STEP_STATE_LABEL[step.state]}
          </span>
        </li>
      ))}
    </ol>
  );
}

function PausedNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
      <span>Live updates paused</span>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Retry
      </Button>
    </div>
  );
}

/** Loading rows, "never ran", or the steps with the run's duration. */
function TrackerBody({ data, paused }: { data: RunStatusResponse | null; paused: boolean }) {
  if (data === null) {
    if (paused) return null;
    return (
      <div className="space-y-3" aria-label="Loading AI progress">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }
  if (data.run === null) {
    return <p className="text-sm text-muted-foreground">The AI has not run on this ticket.</p>;
  }
  return (
    <>
      <StepList steps={data.steps} />
      {data.run.duration_ms !== null && (
        <p className="mt-4 text-xs text-muted-foreground">
          Took {formatDecimal(data.run.duration_ms / 1000)} s
        </p>
      )}
    </>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-22
 * @description "AI progress" card (FE-006): the three agent steps of the latest run, updated live by
 * `useRunStatus`, the run status and its duration from the server. Step changes are announced in a
 * polite live region. "How the AI decided" opens the live flow chart and step-by-step trace.
 * Mount it with `key={run.id}` so a new run starts with fresh state.
 */
export function AgentStepTracker({ ticketId }: { ticketId: number }) {
  const { data, paused, announcement, resume } = useRunStatus(ticketId);
  const run = data?.run ?? null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">AI progress</CardTitle>
        {run && (
          <StatusBadge label={RUN_STATUS_LABEL[run.status]} tone={RUN_STATUS_TONE[run.status]} />
        )}
      </CardHeader>
      <CardContent>
        <TrackerBody data={data} paused={paused} />
        {paused && <PausedNotice onRetry={resume} />}
        {run && (
          <div className="mt-4">
            <AiTraceButton ticketId={ticketId} />
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
      </CardContent>
    </Card>
  );
}
