import { Link } from 'react-router';

import type { TableColumn } from '~/shared/components/data-table';
import { StatusBadge } from '~/shared/components/status-badge';
import {
  TICKET_CATEGORY_LABEL,
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_TONE,
  TICKET_STATUS_LABEL,
  TICKET_STATUS_TONE,
} from '~/shared/constants/status';
import type { TicketListItem } from '~/shared/lib/api-types';
import { formatDateTime, formatRelative } from '~/shared/lib/format';

/** "Not classified" placeholder while the AI run has not set a value yet. */
const Pending = () => <span className="text-muted-foreground">-</span>;

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-22
 * @description Columns of the ticket list (FE-004). The subject is a real link (keyboard and
 * middle-click work); the page also opens a row on click. Sortable: priority, status, created.
 * The status cell adds "AI failed" when the ticket's latest AI run failed (FE-010).
 */
export function ticketColumns(): TableColumn<TicketListItem>[] {
  return [
    {
      id: 'subject',
      name: 'Subject',
      grow: 3,
      ignoreRowClick: true,
      cell: (ticket) => (
        <div className="min-w-0 py-2">
          <Link
            to={`/tickets/${ticket.id}`}
            viewTransition
            className="block truncate font-medium hover:underline focus-visible:underline"
          >
            {ticket.subject}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {ticket.customer_name} · {ticket.customer_email}
          </p>
        </div>
      ),
    },
    {
      id: 'status',
      name: 'Status',
      sortable: true,
      sortField: 'status',
      cell: (ticket) => (
        <div className="flex flex-wrap gap-1 py-1">
          <StatusBadge
            label={TICKET_STATUS_LABEL[ticket.status]}
            tone={TICKET_STATUS_TONE[ticket.status]}
          />
          {ticket.latest_run_status === 'FAILED' && <StatusBadge label="AI failed" tone="danger" />}
        </div>
      ),
    },
    {
      id: 'category',
      name: 'Category',
      cell: (ticket) => (ticket.category ? TICKET_CATEGORY_LABEL[ticket.category] : <Pending />),
    },
    {
      id: 'priority',
      name: 'Priority',
      sortable: true,
      sortField: 'priority',
      cell: (ticket) =>
        ticket.priority ? (
          <StatusBadge
            label={TICKET_PRIORITY_LABEL[ticket.priority]}
            tone={TICKET_PRIORITY_TONE[ticket.priority]}
          />
        ) : (
          <Pending />
        ),
    },
    {
      id: 'created_at',
      name: 'Created',
      sortable: true,
      sortField: 'created_at',
      cell: (ticket) => (
        <time dateTime={ticket.created_at} title={formatDateTime(ticket.created_at)}>
          {formatRelative(ticket.created_at)}
        </time>
      ),
    },
  ];
}
