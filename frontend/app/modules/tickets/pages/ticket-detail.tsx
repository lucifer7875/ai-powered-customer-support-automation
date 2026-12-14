import { Ticket } from 'lucide-react';
import { useParams } from 'react-router';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';

const ticketLabel = (id: string | undefined) => `Ticket #${id ?? ''}`;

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
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Ticket detail page at `/tickets/:id`. Placeholder until FE-005 adds the ticket, AI
 * result, live progress and review actions.
 */
export default function TicketDetail() {
  const { id } = useParams();

  return (
    <div className="space-y-6">
      <PageHeader title={ticketLabel(id)} />
      <div className="rounded-xl border">
        <EmptyState
          icon={Ticket}
          title="Ticket details are on their way"
          description="The message, AI result, live agent progress and review actions are coming soon."
        />
      </div>
    </div>
  );
}
