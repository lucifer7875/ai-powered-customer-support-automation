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
import { AiFlowCard } from '../components/ai-flow-card';
import { AiResultCard } from '../components/ai-result-card';
import { ReviewPanel } from '../components/review-panel';
import { TicketBanners } from '../components/ticket-banners';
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

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-22
 * @description Ticket detail at `/tickets/:id` (FE-005, FE-006, FE-007). Left: the customer's
 * message, the live AI flow chart and the AI result with sources. Right: live AI progress and the draft with the review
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
          <AiFlowCard key={ticket.latest_run?.id ?? 'none'} ticketId={ticket.id} />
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
