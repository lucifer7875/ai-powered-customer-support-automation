import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import type { AiTrace } from '~/shared/lib/api-types';
import { server } from '~/shared/test/server';

import { apiError, renderTickets, runStatus, serveTicket } from '../pages/tickets-test-utils';

// Refresh fast in tests; the hook's behaviour is the same at any interval.
vi.mock('../constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../constants')>()),
  RUN_STATUS_POLL_MS: 20,
}));

const STEP = { started_at: null, finished_at: null, error: null };

const ESCALATED: AiTrace = {
  run: {
    id: 5,
    status: 'DONE',
    started_at: null,
    finished_at: null,
    duration_ms: 6700,
    error_message: null,
  },
  decision: {
    outcome: 'ESCALATED',
    reason:
      "The Classifier's confidence (50%) is below the 60% threshold, so the AI did not guess.",
  },
  confidence_threshold: 0.6,
  steps: [
    { ...STEP, agent: 'CLASSIFIER', state: 'DONE', duration_ms: 6500 },
    { ...STEP, agent: 'KB_SEARCHER', state: 'SKIPPED', duration_ms: null },
    { ...STEP, agent: 'REPLY_WRITER', state: 'SKIPPED', duration_ms: null },
  ],
  classification: {
    category: 'TECHNICAL',
    priority: 'HIGH',
    sentiment: 'NEGATIVE',
    confidence: 0.5,
    reasoning: 'The customer gives no details of what is broken.',
  },
  articles: [],
  draft: null,
};

const DRAFTED: AiTrace = {
  ...ESCALATED,
  decision: { outcome: 'DRAFTED', reason: 'Confidence meets the threshold.' },
  steps: [
    { ...STEP, agent: 'CLASSIFIER', state: 'DONE', duration_ms: 2000 },
    { ...STEP, agent: 'KB_SEARCHER', state: 'DONE', duration_ms: 1500 },
    { ...STEP, agent: 'REPLY_WRITER', state: 'DONE', duration_ms: 3000 },
  ],
  articles: [
    { id: 3, title: 'Resetting your password', score: 0.82, reason: 'Has the reset steps' },
    { id: 5, title: 'Email not arriving', score: 0.71, reason: '' },
  ],
  draft: { body: 'Hi Khushi, open Forgot password.', source_article_ids: [3], grounded: true },
};

const RUNNING: AiTrace = {
  ...ESCALATED,
  run: { ...ESCALATED.run!, status: 'RUNNING', duration_ms: null },
  decision: { outcome: 'RUNNING', reason: 'The AI is still working on this ticket.' },
  steps: [
    { ...STEP, agent: 'CLASSIFIER', state: 'RUNNING', duration_ms: null },
    { ...STEP, agent: 'KB_SEARCHER', state: 'PENDING', duration_ms: null },
    { ...STEP, agent: 'REPLY_WRITER', state: 'PENDING', duration_ms: null },
  ],
  classification: null,
};

function serveTrace(answers: (AiTrace | 'error')[]) {
  const calls = { count: 0 };
  server.use(
    http.get('*/api/tickets/42/ai-trace', () => {
      const answer = answers[Math.min(calls.count, answers.length - 1)];
      calls.count += 1;
      if (answer === 'error') return apiError(500, 'INTERNAL', 'Something went wrong.');
      return HttpResponse.json(answer);
    }),
  );
  return calls;
}

async function openPanel(render = true) {
  const user = userEvent.setup();
  if (render) renderTickets('/tickets/42');
  await user.click(await screen.findByRole('button', { name: 'How the AI decided' }));
  return { user, panel: await screen.findByRole('dialog', { name: 'How the AI decided' }) };
}

const flowChart = () => screen.findByRole('figure', { name: 'AI flow chart' });

describe('tickets › live AI flow card', () => {
  it('should draw the path of an escalated run on the ticket page', async () => {
    serveTicket();
    serveTrace([ESCALATED]);
    renderTickets('/tickets/42');

    const flow = await flowChart();
    expect(await within(flow).findByText('Yes: to a person')).toBeInTheDocument();
    expect(within(flow).getByText('Confidence 50%')).toBeInTheDocument();
    expect(within(flow).getByText('Sent to a person')).toBeInTheDocument();
  });

  it('should move live while the agents run, then stop refreshing', async () => {
    serveTicket(undefined, runStatus('RUNNING', ['RUNNING']));
    const calls = serveTrace([RUNNING, ESCALATED]);
    renderTickets('/tickets/42');

    const flow = await flowChart();
    expect(await within(flow).findByText(': running now')).toBeInTheDocument();
    expect(within(flow).getByText('Waiting for the AI')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();

    expect(await within(flow).findByText('Sent to a person')).toBeInTheDocument();
    expect(screen.queryByText('Live')).not.toBeInTheDocument();
    const finalCount = calls.count;
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(calls.count).toBe(finalCount);
  });

  it('should show the end of a drafted run', async () => {
    serveTicket();
    serveTrace([DRAFTED]);
    renderTickets('/tickets/42');

    const flow = await flowChart();
    expect(await within(flow).findByText('Draft ready for review')).toBeInTheDocument();
    expect(within(flow).queryByText('Yes: to a person')).not.toBeInTheDocument();
  });
});

describe('tickets › how the AI decided', () => {
  it('should explain a low-confidence escalation step by step', async () => {
    serveTicket();
    serveTrace([ESCALATED]);
    const { panel } = await openPanel();

    expect(await within(panel).findByText('Sent to a person')).toBeInTheDocument();
    expect(within(panel).getByText(/below the 60% threshold/)).toBeInTheDocument();
    expect(within(panel).getByText('50%')).toBeInTheDocument();
    expect(within(panel).getByText(/a draft needs 60% or more/)).toBeInTheDocument();
    expect(within(panel).getByText(/gives no details/)).toBeInTheDocument();
    expect(within(panel).getAllByText('Skipped: a person takes this ticket.')).toHaveLength(2);
    expect(within(panel).getByText(/Latest run #5, took 6.7 s/)).toBeInTheDocument();
  });

  it('should show the articles found and the cited draft of a drafted run', async () => {
    serveTicket();
    serveTrace([DRAFTED]);
    const { panel } = await openPanel();

    expect(await within(panel).findByText('Draft written')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Resetting your password' })).toHaveAttribute(
      'href',
      '/kb?article=3',
    );
    expect(within(panel).getByText('82% match')).toBeInTheDocument();
    expect(within(panel).getByText('Has the reset steps')).toBeInTheDocument();
    expect(within(panel).getByText('Grounded in the KB')).toBeInTheDocument();
    expect(within(panel).getByText('Cites: Resetting your password')).toBeInTheDocument();
    expect(within(panel).getByText('Hi Khushi, open Forgot password.')).toBeInTheDocument();
  });

  it('should show an error and load again on Try again', async () => {
    serveTicket();
    // 1st call: the flow card; 2nd: the panel (fails); 3rd: Try again.
    const calls = serveTrace([ESCALATED, 'error', ESCALATED]);
    renderTickets('/tickets/42');
    await flowChart();
    const { user, panel } = await openPanel(false);

    expect(await within(panel).findByRole('alert')).toHaveTextContent('Something went wrong.');
    await user.click(within(panel).getByRole('button', { name: 'Try again' }));

    expect(await within(panel).findByText('Sent to a person')).toBeInTheDocument();
    expect(calls.count).toBe(3);
  });
});
