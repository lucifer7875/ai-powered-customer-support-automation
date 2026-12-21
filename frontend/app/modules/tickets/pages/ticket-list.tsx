import { Inbox, Plus } from 'lucide-react';
import { Link, useLoaderData, useNavigate, useNavigation, useRevalidator } from 'react-router';

import { DataTable } from '~/shared/components/data-table';
import { ListToolbar } from '~/shared/components/list-toolbar';
import { PageHeader } from '~/shared/components/page-header';
import { Button } from '~/shared/components/ui/button';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { useAuth } from '~/shared/hooks/use-auth';
import { useTableState } from '~/shared/hooks/use-table-state';
import { apiGet } from '~/shared/lib/api';
import type { Page, TicketListItem } from '~/shared/lib/api-types';
import { toListParams } from '~/shared/lib/list-params';

import { TicketFilters } from '../components/ticket-filters';
import { TICKET_FILTERS } from '../constants';
import { ticketColumns } from '../hooks/use-column';

export const handle: RouteHandle = { breadcrumb: 'Tickets', permission: 'tickets.view' };

export function meta() {
  return [{ title: pageTitle('Tickets') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description One page of `GET /api/tickets` for the URL's search, filters, sort and paging.
 */
export async function clientLoader({ request }: { request: Request }) {
  const { searchParams } = new URL(request.url);
  return apiGet<Page<TicketListItem>>(
    '/api/tickets',
    toListParams(searchParams, TICKET_FILTERS),
    request.signal,
  );
}

/** "New ticket" button, shown only with `tickets.create`. */
function NewTicketButton() {
  return (
    <Button asChild>
      <Link to="/tickets/new" viewTransition>
        <Plus aria-hidden />
        New ticket
      </Link>
    </Button>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-21
 * @description Ticket list at `/tickets` (FE-004): search, status / category / priority filters,
 * sort and paging, all in the URL. A row opens the ticket. "New ticket" needs `tickets.create`.
 */
export default function TicketList() {
  const tickets = useLoaderData<typeof clientLoader>();
  const { can } = useAuth();
  const table = useTableState();
  const navigate = useNavigate();
  const loading = useNavigation().state === 'loading';
  const { revalidate } = useRevalidator();
  const filtered = Boolean(table.state.search) || Object.keys(table.state.filters).length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tickets"
        description="Customer tickets with their AI classification and review status."
        actions={can('tickets.create') && <NewTicketButton />}
      />
      <div>
        <ListToolbar
          key={table.state.search}
          search={table.state.search}
          onSearch={table.setSearch}
          placeholder="Search subject or message"
          filters={<TicketFilters filters={table.state.filters} onChange={table.setFilter} />}
        />
        <DataTable
          columns={ticketColumns()}
          rows={tickets.items}
          total={tickets.total}
          loading={loading}
          onRetry={() => void revalidate()}
          page={table.state.page}
          pageSize={table.state.pageSize}
          onPageChange={table.setPage}
          onPageSizeChange={table.setPageSize}
          onSort={table.setSort}
          onRowClick={(ticket) => void navigate(`/tickets/${ticket.id}`, { viewTransition: true })}
          empty={
            filtered
              ? {
                  icon: Inbox,
                  title: 'No tickets found',
                  description: 'Try another search or filter.',
                }
              : {
                  icon: Inbox,
                  title: 'No tickets yet',
                  description: 'New customer tickets show up here with their AI result.',
                  action: can('tickets.create') ? <NewTicketButton /> : undefined,
                }
          }
        />
      </div>
    </div>
  );
}
