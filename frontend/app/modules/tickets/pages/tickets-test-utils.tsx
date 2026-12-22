// Shared fixtures of the ticket page tests (imported only by *.test.tsx files).
import { http, HttpResponse } from 'msw';

import type {
  AiTrace,
  CurrentUser,
  Page,
  RunStatusResponse,
  TicketDetail,
  TicketListItem,
} from '~/shared/lib/api-types';
import { RouteErrorBoundary } from '~/shared/components/route-error-boundary';
import { makeUser } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';
import { signedIn } from '~/shared/test/signed-in';

import TicketDetailPage, { clientLoader as detailLoader } from './ticket-detail';
import TicketList, { clientLoader as listLoader } from './ticket-list';
import NewTicket from './ticket-new';

export const LIST_ITEM: TicketListItem = {
  id: 42,
  customer_name: 'Meera Shah',
  customer_email: 'meera@example.com',
  subject: 'Charged twice this month',
  status: 'AI_DRAFTED',
  category: 'BILLING',
  priority: 'HIGH',
  created_at: '2026-12-20T10:00:00Z',
  latest_run_status: 'DONE',
};

export const DRAFT = 'Hi Meera, we refunded the duplicate charge.';

export const TICKET: TicketDetail = {
  ...LIST_ITEM,
  body: 'My card was charged twice.\nPlease refund one.',
  sentiment: 'NEGATIVE',
  confidence: 0.87,
  classification_reasoning: 'Duplicate payment on the card.',
  resolution_message: null,
  updated_at: '2026-12-20T10:01:00Z',
  latest_run: { id: 5, status: 'DONE', escalated: false, duration_ms: 12400, error_message: null },
  reply: {
    id: 9,
    draft_body: DRAFT,
    final_body: null,
    edited: false,
    review_action: null,
    reject_reason: null,
    reviewed_at: null,
  },
  sources: [
    { id: 1, title: 'Duplicate or double charges', score: 0.91, deleted: false },
    { id: 2, title: null, score: null, deleted: true },
  ],
};

const STEP_ORDER = ['CLASSIFIER', 'KB_SEARCHER', 'REPLY_WRITER'] as const;

/** A status payload: run status plus the three step states in pipeline order. */
export function runStatus(
  status: 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED',
  states: RunStatusResponse['steps'][number]['state'][],
): RunStatusResponse {
  return {
    ticket_status: status === 'DONE' ? 'AI_DRAFTED' : 'NEW',
    run: {
      id: 5,
      status,
      started_at: '2026-12-20T10:00:01Z',
      finished_at: status === 'DONE' ? '2026-12-20T10:00:13Z' : null,
      duration_ms: status === 'DONE' ? 12400 : null,
      error_message: null,
    },
    steps: STEP_ORDER.map((agent, index) => ({
      agent,
      state: states[index] ?? 'PENDING',
      started_at: null,
      finished_at: null,
    })),
  };
}

export const DONE_STATUS = runStatus('DONE', ['DONE', 'DONE', 'DONE']);

export const apiError = (status: number, code: string, message: string, fieldErrors = {}) =>
  HttpResponse.json({ code, message, field_errors: fieldErrors, request_id: 'req-1' }, { status });

/** Serves the ticket list and records its query strings. */
export function serveList(items: TicketListItem[] = [LIST_ITEM]) {
  const queries: string[] = [];
  server.use(
    http.get('*/api/tickets', ({ request }) => {
      queries.push(new URL(request.url).search);
      const page: Page<TicketListItem> = { items, total: items.length, page: 1, page_size: 20 };
      return HttpResponse.json(page);
    }),
  );
  return queries;
}

/** Serves one ticket and a finished run status; counts detail loads (revalidations). */
export function serveTicket(ticket: TicketDetail = TICKET, status = DONE_STATUS) {
  const loads = { count: 0 };
  server.use(
    http.get(`*/api/tickets/${ticket.id}`, () => {
      loads.count += 1;
      return HttpResponse.json(ticket);
    }),
    http.get(`*/api/tickets/${ticket.id}/status`, () => HttpResponse.json(status)),
    http.get(`*/api/tickets/${ticket.id}/ai-trace`, () => HttpResponse.json(traceOf(status))),
  );
  return loads;
}

/** A plain AI trace that matches a run status (no outputs), for pages that do not test the flow. */
export function traceOf(status: RunStatusResponse): AiTrace {
  return {
    run: status.run,
    decision: null,
    confidence_threshold: 0.6,
    steps: status.steps.map((step) => ({ ...step, duration_ms: null, error: null })),
    classification: null,
    articles: [],
    draft: null,
  };
}

export function renderTickets(entry: string, user: CurrentUser = makeUser()) {
  return renderRoutes(
    [
      signedIn(
        [
          {
            path: 'tickets',
            Component: TicketList,
            loader: listLoader,
            ErrorBoundary: RouteErrorBoundary,
          },
          { path: 'tickets/new', Component: NewTicket },
          {
            path: 'tickets/:id',
            Component: TicketDetailPage,
            loader: detailLoader,
            ErrorBoundary: () => <p>Ticket error</p>,
          },
        ],
        user,
      ),
    ],
    entry,
  );
}
