import {
  TICKET_CATEGORY_LABEL,
  TICKET_PRIORITY_LABEL,
  TICKET_STATUS_LABEL,
} from '~/shared/constants/status';
import type { RunStatus, TicketStatus } from '~/shared/lib/api-types';

/** URL filters of `/tickets` that are sent to `GET /api/tickets` as they are. */
export const TICKET_FILTERS = ['status', 'category', 'priority'] as const;

/** `{ value, label }` options from a label map, in the map's order. */
const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export const STATUS_OPTIONS = toOptions(TICKET_STATUS_LABEL);
export const CATEGORY_OPTIONS = toOptions(TICKET_CATEGORY_LABEL);
export const PRIORITY_OPTIONS = toOptions(TICKET_PRIORITY_LABEL);

/** Field limits of the create form: the same as the server (`TicketCreate`). */
export const TICKET_LIMITS = {
  customer_name: 120,
  customer_email: 254,
  subject: { min: 3, max: 200 },
  body: { min: 10, max: 5000 },
} as const;

/** Review limits: the same as the server (`ApproveRequest`, `RejectRequest`). */
export const REPLY_MAX = 5000;
export const REJECT_REASON = { min: 5, max: 500 } as const;
/** Optional message emailed on resolve: the same as the server (`ResolveRequest`). */
export const RESOLVE_MESSAGE_MAX = 5000;

// Live updates (templates/live-updates.md rule 2).
export const RUN_STATUS_POLL_MS = 2500;
export const MAX_POLL_ERRORS = 3;

/** A run the server is still working on: keep polling. */
export const isActiveRun = (status: RunStatus): boolean =>
  status === 'QUEUED' || status === 'RUNNING';

/**
 * Which review buttons to show for a ticket status. Display only: the server owns the transition
 * table (`services/ticket_status.py`) and answers 409 for anything else.
 */
export function reviewActions(status: TicketStatus) {
  return {
    canReview: status === 'AI_DRAFTED',
    canResolve: status === 'APPROVED' || status === 'REJECTED' || status === 'ESCALATED',
  };
}

/** Form values of the create ticket page (`POST /api/tickets`). */
export interface TicketForm {
  customer_name: string;
  customer_email: string;
  subject: string;
  body: string;
}

export const EMPTY_TICKET_FORM: TicketForm = {
  customer_name: '',
  customer_email: '',
  subject: '',
  body: '',
};
