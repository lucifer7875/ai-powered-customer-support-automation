import { StatusBadge } from '~/shared/components/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '~/shared/components/ui/card';
import { Skeleton } from '~/shared/components/ui/skeleton';
import type { AiTrace } from '~/shared/lib/api-types';

import { isLiveTrace, useAiTrace } from '../hooks/use-ai-trace';
import { AiTraceFlow } from './ai-trace-flow';
import { TraceError } from './ai-trace-sheet';

function FlowBody({
  data,
  error,
  onRetry,
}: {
  data: AiTrace | null;
  error: string | null;
  onRetry: () => void;
}) {
  if (error) return <TraceError message={error} onRetry={onRetry} />;
  if (!data) return <Skeleton className="h-72 w-full" aria-label="Loading the AI flow" />;
  if (!data.run) {
    return <p className="text-sm text-muted-foreground">The flow appears once the AI runs.</p>;
  }
  return <AiTraceFlow trace={data} />;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-22
 * @updated 2026-12-22
 * @description "AI flow" card on the ticket page: the live flow chart of the latest run, loaded at
 * once from `GET /api/tickets/{id}/ai-trace` and refreshed every RUN_STATUS_POLL_MS while the run
 * is QUEUED / RUNNING ("Live" badge), so the boxes light up as each agent works and the decision
 * branch is taken. Mount it with `key={run.id}` so a new run (Retry AI) starts fresh.
 */
export function AiFlowCard({ ticketId }: { ticketId: number }) {
  const { data, error, reload } = useAiTrace(ticketId, true);
  const live = isLiveTrace(data);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">AI flow</CardTitle>
        {live && <StatusBadge label="Live" tone="info" />}
      </CardHeader>
      <CardContent>
        <FlowBody data={data} error={error} onRetry={reload} />
      </CardContent>
    </Card>
  );
}
