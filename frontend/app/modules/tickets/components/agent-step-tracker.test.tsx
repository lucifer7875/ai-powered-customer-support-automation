import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { RunStatusResponse } from '~/shared/lib/api-types';
import { server } from '~/shared/test/server';

import { describeStepChanges } from '../hooks/use-run-status';
import { renderTickets, runStatus, serveTicket } from '../pages/tickets-test-utils';

// Poll fast in tests; the hook's behaviour is the same at any interval.
vi.mock('../constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../constants')>()),
  RUN_STATUS_POLL_MS: 20,
}));

type Answer = RunStatusResponse | 'error';

/** Answers the status endpoint from a list (the last answer repeats) and counts the calls. */
function serveStatuses(answers: Answer[]) {
  const calls = { count: 0 };
  server.use(
    http.get('*/api/tickets/42/status', () => {
      const answer = answers[Math.min(calls.count, answers.length - 1)];
      calls.count += 1;
      return answer === 'error' ? HttpResponse.error() : HttpResponse.json(answer);
    }),
  );
  return calls;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('tickets › live AI progress', () => {
  afterEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('should follow a run until it ends, then stop polling and reload once', async () => {
    const loads = serveTicket();
    const calls = serveStatuses([
      runStatus('QUEUED', []),
      runStatus('RUNNING', ['RUNNING']),
      runStatus('RUNNING', ['DONE', 'RUNNING']),
      runStatus('DONE', ['DONE', 'DONE', 'DONE']),
    ]);
    renderTickets('/tickets/42');

    expect(await screen.findByText('Took 12.4 s')).toBeInTheDocument();
    await waitFor(() => expect(loads.count).toBe(2));
    const finalCount = calls.count;
    await sleep(100);
    expect(calls.count).toBe(finalCount);
    expect(loads.count).toBe(2);
  });

  it('should show skipped steps of an escalated run without polling again', async () => {
    serveTicket();
    const calls = serveStatuses([runStatus('DONE', ['DONE', 'SKIPPED', 'SKIPPED'])]);
    renderTickets('/tickets/42');

    expect(await screen.findAllByText('Skipped')).toHaveLength(2);
    await sleep(100);
    expect(calls.count).toBe(1);
  });

  it('should stop polling when the run fails', async () => {
    serveTicket();
    const calls = serveStatuses([
      runStatus('RUNNING', ['RUNNING']),
      runStatus('FAILED', ['FAILED']),
    ]);
    renderTickets('/tickets/42');

    expect(await screen.findAllByText('Failed')).not.toHaveLength(0);
    await sleep(100);
    expect(calls.count).toBe(2);
  });

  it('should pause after three errors in a row and resume on Retry', async () => {
    serveTicket();
    const calls = serveStatuses([
      'error',
      'error',
      'error',
      runStatus('DONE', ['DONE', 'DONE', 'DONE']),
    ]);
    const { user } = renderTickets('/tickets/42');

    expect(await screen.findByText('Live updates paused')).toBeInTheDocument();
    expect(calls.count).toBe(3);
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Took 12.4 s')).toBeInTheDocument();
    expect(screen.queryByText('Live updates paused')).not.toBeInTheDocument();
  });

  it('should send no more requests after the page is closed', async () => {
    serveTicket();
    const calls = serveStatuses([runStatus('RUNNING', ['RUNNING'])]);
    const { unmount } = renderTickets('/tickets/42');

    await waitFor(() => expect(calls.count).toBeGreaterThan(0));
    unmount();
    const countAtUnmount = calls.count;
    await sleep(100);
    expect(calls.count).toBe(countAtUnmount);
  });

  it('should not ask the server while the tab is hidden', async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    serveTicket();
    const calls = serveStatuses([runStatus('RUNNING', ['RUNNING'])]);
    renderTickets('/tickets/42');

    expect(await screen.findByRole('heading', { name: 'Ticket #42' })).toBeInTheDocument();
    await sleep(100);
    expect(calls.count).toBe(0);
  });

  it('should describe only the steps that changed', () => {
    const before = runStatus('RUNNING', ['DONE', 'RUNNING']).steps;
    const after = runStatus('RUNNING', ['DONE', 'DONE', 'RUNNING']).steps;

    expect(describeStepChanges(before, after)).toBe('KB Searcher finished. Reply Writer started');
  });
});
