import { TicketPlus } from 'lucide-react';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';

export const handle: RouteHandle = {
  breadcrumb: 'New ticket',
  parent: { label: 'Tickets', to: '/tickets' },
  permission: 'tickets.create',
};

export function meta() {
  return [{ title: pageTitle('New ticket') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Create ticket page at `/tickets/new`. Placeholder until FE-004 adds the form.
 */
export default function NewTicket() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="New ticket"
        description="Log a customer request. The AI classifies it and drafts a reply."
      />
      <div className="rounded-xl border">
        <EmptyState
          icon={TicketPlus}
          title="The ticket form is on its way"
          description="Name, email, subject and message fields are coming in the next update."
        />
      </div>
    </div>
  );
}
