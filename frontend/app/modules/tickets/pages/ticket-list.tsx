import { Inbox, Plus } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { Button } from '~/shared/components/ui/button';
import { pageTitle } from '~/shared/constants/app';
import { useAuth } from '~/shared/hooks/use-auth';
import type { RouteHandle } from '~/shared/constants/route-handle';

export const handle: RouteHandle = { breadcrumb: 'Tickets', permission: 'tickets.view' };

export function meta() {
  return [{ title: pageTitle('Tickets') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Ticket list page at `/tickets`. Placeholder until FE-004 adds the table with filters,
 * sorting and paging. "New ticket" shows only with `tickets.create`.
 */
export default function TicketList() {
  const { can } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tickets"
        description="Customer tickets with their AI classification and review status."
        actions={
          can('tickets.create') && (
            <Button asChild>
              <Link to="/tickets/new" viewTransition>
                <Plus aria-hidden />
                New ticket
              </Link>
            </Button>
          )
        }
      />
      <div className="rounded-xl border">
        <EmptyState
          icon={Inbox}
          title="No tickets to show yet"
          description="The ticket list with filters, sorting and paging is coming in the next update."
        />
      </div>
    </div>
  );
}
