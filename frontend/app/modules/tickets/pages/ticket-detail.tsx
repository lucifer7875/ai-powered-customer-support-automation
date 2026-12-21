import { CircleAlert, TriangleAlert } from 'lucide-react';
import { useLoaderData } from 'react-router';

import { PageHeader } from '~/shared/components/page-header';
import { StatusBadge } from '~/shared/components/status-badge';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import {
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_TONE,
  TICKET_STATUS_LABEL,
  TICKET_STATUS_TONE,
} from '~/shared/constants/status';
import { apiGet } from '~/shared/lib/api';
import type { TicketDetail as Ticket } from '~/shared/lib/api-types';

import { AgentStepTracker } from '../components/agent-step-tracker';
import { AiResultCard } from '../components/ai-result-card';
import { ReviewPanel } from '../components/review-panel';
import { TicketMessageCard } from '../components/ticket-message-card';

const ticketLabel = (id: string | number | undefined) => `Ticket #${id ?? ''}`;

export const handle: RouteHandle = {
  breadcrumb: (params) => ticketLabel(params.id),
  parent: { label: 'Tickets', to: '/tickets' },
  permission: 'tickets.view',
};

export function meta({ params }: { params: Record<string, string | undefined> }) {
  return [{ title: pageTitle(ticketLabel(params.id)) }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description `GET /api/tickets/{id}`; a 404 (`NOT_FOUND`) reaches the shell's error boundary,
 * which shows "not found".
 */
export async function clientLoader({
  params,
  request,
}: {
  params: Record<string, string | undefined>;
  request: Request;
}) {
  return apiGet<Ticket>(`/api/tickets/${params.id ?? ''}`, undefined, request.signal);
}

function Banner({
  tone,
  title,
  text,
}: {
  tone: 'warning' | 'danger';
  title: string;
  text: string;
}) {
  const Icon = tone === 'danger' ? CircleAlert : TriangleAlert;
  return (
    <div
      role="status"
      className={
        tone === 'danger'
          ? 'flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm'
          : 'flex gap-3 rounded-xl border border-chart-3/40 bg-chart-3/10 p-4 text-sm'
      }
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

/** Escalation and failed-run notices, from the server's ticket and run status. */
function TicketBanners({ ticket }: { ticket: Ticket }) {
  const run = ticket.latest_run;
  return (
    <>
      {ticket.status === 'ESCALATED' && (
        <Banner
          tone="warning"
          title="Escalated to a human"
          text="The AI did not draft a reply: the ticket is urgent or the AI was not sure. Reply to the customer yourself, then mark it resolved."
        />
      )}
      {run?.status === 'FAILED' && (
        <Banner
          tone="danger"
          title="The AI run failed"
          text={run.error_message ?? 'The AI could not finish this ticket.'}
        />
      )}
    </>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-21
 * @description Ticket detail at `/tickets/:id` (FE-005, FE-006, FE-007). Left: the customer's
 * message and the AI result with sources. Right: live AI progress and the draft with the review
 * actions. Below `lg` the right column stacks under the left one.
 */
export default function TicketDetailPage() {
  const ticket = useLoaderData<typeof clientLoader>();

  return (
    <div className="space-y-6">
      <PageHeader
        title={ticketLabel(ticket.id)}
        actions={
          <div className="flex flex-wrap gap-2">
            <StatusBadge
              label={TICKET_STATUS_LABEL[ticket.status]}
              tone={TICKET_STATUS_TONE[ticket.status]}
            />
            {ticket.priority && (
              <StatusBadge
                label={TICKET_PRIORITY_LABEL[ticket.priority]}
                tone={TICKET_PRIORITY_TONE[ticket.priority]}
              />
            )}
          </div>
        }
      />
      <TicketBanners ticket={ticket} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <TicketMessageCard ticket={ticket} />
          <AiResultCard ticket={ticket} />
        </div>
        <div className="space-y-6">
          <AgentStepTracker key={ticket.latest_run?.id ?? 'none'} ticketId={ticket.id} />
          <ReviewPanel key={ticket.reply?.id ?? 'none'} ticket={ticket} />
        </div>
      </div>
    </div>
  );
}
