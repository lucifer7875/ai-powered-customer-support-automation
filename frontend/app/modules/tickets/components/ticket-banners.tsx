import { CircleAlert, RotateCw, TriangleAlert } from 'lucide-react';

import { Button } from '~/shared/components/ui/button';
import { Spinner } from '~/shared/components/ui/spinner';
import { useAuth } from '~/shared/hooks/use-auth';
import type { TicketDetail } from '~/shared/lib/api-types';

import { useTicketAction } from '../hooks/use-ticket-action';

function Banner({
  tone,
  title,
  text,
  action,
}: {
  tone: 'warning' | 'danger';
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  const Icon = tone === 'danger' ? CircleAlert : TriangleAlert;
  return (
    <div
      role="status"
      className={
        tone === 'danger'
          ? 'flex flex-wrap items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm'
          : 'flex flex-wrap items-start gap-3 rounded-xl border border-chart-3/40 bg-chart-3/10 p-4 text-sm'
      }
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{text}</p>
      </div>
      {action}
    </div>
  );
}

/** "Retry AI": `POST /rerun`; the page reloads and the tracker follows the new run. */
function RetryAiButton({ ticketId }: { ticketId: number }) {
  const { send, busy } = useTicketAction(ticketId);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy !== null}
      onClick={() => void send('rerun', undefined, 'AI run started')}
    >
      {busy === 'rerun' ? <Spinner /> : <RotateCw aria-hidden />}
      Retry AI
    </Button>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-22
 * @description Escalation and failed-run notices on the ticket detail (FE-005, FE-010), from the
 * server's ticket and run status. A failed run offers "Retry AI" with `tickets.review` (the server
 * allows it only while the latest run is FAILED, else 409 and the page reloads).
 */
export function TicketBanners({ ticket }: { ticket: TicketDetail }) {
  const { can } = useAuth();
  const run = ticket.latest_run;
  return (
    <>
      {ticket.status === 'ESCALATED' && (
        <Banner
          tone="warning"
          title="Escalated to a human"
          text="The AI did not draft a reply: the ticket is urgent, the AI was not sure, or the knowledge base had no answer. Reply to the customer yourself, then mark it resolved."
        />
      )}
      {run?.status === 'FAILED' && (
        <Banner
          tone="danger"
          title="The AI run failed"
          text={run.error_message ?? 'The AI could not finish this ticket.'}
          action={can('tickets.review') ? <RetryAiButton ticketId={ticket.id} /> : undefined}
        />
      )}
    </>
  );
}
