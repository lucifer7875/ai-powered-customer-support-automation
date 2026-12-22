import { RefreshCw, Workflow } from 'lucide-react';

import { Button } from '~/shared/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '~/shared/components/ui/sheet';
import { Skeleton } from '~/shared/components/ui/skeleton';
import type { AiTrace } from '~/shared/lib/api-types';
import { formatDecimal } from '~/shared/lib/format';

import { useAiTrace } from '../hooks/use-ai-trace';
import { AiTraceSteps } from './ai-trace-steps';

export function TraceError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-destructive/30 p-4 text-sm">
      <p>Could not load how the AI decided. {message}</p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw aria-hidden />
        Try again
      </Button>
    </div>
  );
}

function TraceBody({
  data,
  error,
  onRetry,
}: {
  data: AiTrace | null;
  error: string | null;
  onRetry: () => void;
}) {
  if (error) return <TraceError message={error} onRetry={onRetry} />;
  if (!data) {
    return (
      <div className="space-y-4" aria-label="Loading how the AI decided">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (!data.run) {
    return <p className="text-sm text-muted-foreground">The AI has not run on this ticket.</p>;
  }
  return <AiTraceSteps trace={data} />;
}

/** "Run #12, took 6.7 s" once loaded; a plain description before. */
function runSummary(data: AiTrace | null): string {
  if (!data?.run) return 'What each AI agent did in the latest run, and why.';
  const took =
    data.run.duration_ms !== null ? `, took ${formatDecimal(data.run.duration_ms / 1000)} s` : '';
  return `Latest run #${data.run.id}${took}. What each AI agent did, and why.`;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-22
 * @updated 2026-12-22
 * @description "How the AI decided" button for the AI progress card. It opens a side panel that
 * loads `GET /api/tickets/{id}/ai-trace` and shows the latest run step by step (refreshed while the
 * agents run): the Classifier's labels and confidence, the routing decision with the server's
 * reason, the articles found and the draft. The flow chart itself is the page's "AI flow" card.
 * Read only; loading, error (with "Try again") and "never ran" states included.
 */
export function AiTraceButton({ ticketId }: { ticketId: number }) {
  const { open, setOpen, data, error, reload } = useAiTrace(ticketId);
  return (
    <>
      <Button size="sm" variant="outline" className="w-full" onClick={() => setOpen(true)}>
        <Workflow aria-hidden />
        How the AI decided
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex flex-col gap-0">
          <SheetHeader className="border-b">
            <SheetTitle>How the AI decided</SheetTitle>
            <SheetDescription>{runSummary(data)}</SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-4 py-5">
            <TraceBody data={data} error={error} onRetry={reload} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
