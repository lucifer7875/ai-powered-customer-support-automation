import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { RunStatusResponse, TicketDetail } from '~/shared/lib/api-types';
import { makeUser } from '~/shared/test/auth';
import { server } from '~/shared/test/server';

import {
  apiError,
  DRAFT,
  LIST_ITEM,
  renderTickets,
  runStatus,
  serveList,
  TICKET,
} from './tickets-test-utils';

// Poll fast in tests; the hook's behaviour is the same at any interval.
vi.mock('../constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../constants')>()),
  RUN_STATUS_POLL_MS: 20,
}));

const FAILED: TicketDetail = {
  ...TICKET,
  status: 'NEW',
  category: null,
  priority: null,
  latest_run_status: 'FAILED',
  reply: null,
  sources: [],
  latest_run: {
    id: 5,
    status: 'FAILED',
    escalated: false,
    duration_ms: 1200,
    error_message: 'Timed out',
  },
};

const failedStatus = (): RunStatusResponse => ({
  ...runStatus('FAILED', ['FAILED']),
  run: { ...runStatus('FAILED', ['FAILED']).run!, id: 5, error_message: 'Timed out' },
});

/** Right after `POST /rerun`: the same ticket with the new run 6, still queued. */
const RERUN_QUEUED: TicketDetail = {
  ...FAILED,
  latest_run_status: 'QUEUED',
  latest_run: { id: 6, status: 'QUEUED', escalated: false, duration_ms: null, error_message: null },
};
/** Run 6 finished with a draft. */
const RERUN_DONE: TicketDetail = { ...TICKET, latest_run: { ...TICKET.latest_run!, id: 6 } };

/** Run 5 failed; after `POST /rerun` the ticket has run 6, which goes QUEUED -> RUNNING -> DONE. */
function serveFailedThenRerun() {
  let rerun = false;
  let polls = 0;
  const posted = { count: 0 };
  const detailNow = () => {
    if (!rerun) return FAILED;
    return polls >= 3 ? RERUN_DONE : RERUN_QUEUED;
  };
  server.use(
    http.get('*/api/tickets/42', () => HttpResponse.json(detailNow())),
    http.get('*/api/tickets/42/status', () => {
      if (!rerun) return HttpResponse.json(failedStatus());
      polls += 1;
      const next = [
        runStatus('QUEUED', []),
        runStatus('RUNNING', ['RUNNING']),
        runStatus('DONE', ['DONE', 'DONE', 'DONE']),
      ][Math.min(polls - 1, 2)];
      return HttpResponse.json({ ...next, run: { ...next.run!, id: 6 } });
    }),
    http.post('*/api/tickets/42/rerun', () => {
      rerun = true;
      posted.count += 1;
      return HttpResponse.json(FAILED, { status: 202 });
    }),
  );
  return posted;
}

describe('tickets › failed run and Retry AI', () => {
  it('should flag a failed AI run in the list', async () => {
    serveList([{ ...LIST_ITEM, status: 'NEW', latest_run_status: 'FAILED' }]);
    renderTickets('/tickets');

    expect(await screen.findByText('AI failed')).toBeInTheDocument();
  });

  it('should retry a failed run, follow the new run live and show the draft', async () => {
    const posted = serveFailedThenRerun();
    const { user } = renderTickets('/tickets/42');

    expect(await screen.findByText('The AI run failed')).toBeInTheDocument();
    expect(screen.getByText('Timed out')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry AI' }));

    expect((await screen.findAllByText('AI run started')).length).toBeGreaterThan(0);
    expect(await screen.findByText(DRAFT)).toBeInTheDocument();
    expect(screen.queryByText('The AI run failed')).not.toBeInTheDocument();
    expect(posted.count).toBe(1);
  });

  it('should toast RERUN_NOT_ALLOWED and reload the ticket', async () => {
    let loads = 0;
    server.use(
      http.get('*/api/tickets/42', () => {
        loads += 1;
        return HttpResponse.json(FAILED);
      }),
      http.get('*/api/tickets/42/status', () => HttpResponse.json(failedStatus())),
      http.post('*/api/tickets/42/rerun', () =>
        apiError(
          409,
          'RERUN_NOT_ALLOWED',
          'Only a ticket whose last AI run failed can be run again.',
        ),
      ),
    );
    const { user } = renderTickets('/tickets/42');

    await user.click(await screen.findByRole('button', { name: 'Retry AI' }));

    expect(
      await screen.findByText('Only a ticket whose last AI run failed can be run again.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(loads).toBe(2));
  });

  it('should hide Retry AI without tickets.review', async () => {
    server.use(
      http.get('*/api/tickets/42', () => HttpResponse.json(FAILED)),
      http.get('*/api/tickets/42/status', () => HttpResponse.json(failedStatus())),
    );
    renderTickets('/tickets/42', makeUser(['tickets.view']));

    expect(await screen.findByText('The AI run failed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry AI' })).not.toBeInTheDocument();
  });
});
