import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { TicketDetail } from '~/shared/lib/api-types';
import { makeUser } from '~/shared/test/auth';
import { server } from '~/shared/test/server';

import {
  apiError,
  DRAFT,
  renderTickets,
  runStatus,
  serveTicket,
  TICKET,
} from './tickets-test-utils';

/** Records the bodies posted to one review action. */
function serveAction(action: string, reply: () => Response = () => HttpResponse.json(TICKET)) {
  const bodies: unknown[] = [];
  server.use(
    http.post(`*/api/tickets/42/${action}`, async ({ request }) => {
      const text = await request.text();
      bodies.push(text ? JSON.parse(text) : null);
      return reply();
    }),
  );
  return bodies;
}

/** Opens the approve dialog and confirms it. */
async function approveAsIs(user: ReturnType<typeof renderTickets>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Approve' }));
  const dialog = screen.getByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: 'Approve reply' }));
}

const withTicket = (changes: Partial<TicketDetail>): TicketDetail => ({ ...TICKET, ...changes });

describe('tickets › detail', () => {
  it('should show the message, classification, sources and draft', async () => {
    serveTicket();
    renderTickets('/tickets/42');

    expect(await screen.findByRole('heading', { name: 'Ticket #42' })).toBeInTheDocument();
    expect(screen.getByText(/My card was charged twice/)).toBeInTheDocument();
    expect(screen.getByText(/Confidence 87%/)).toBeInTheDocument();
    expect(screen.getByText('Duplicate payment on the card.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Duplicate or double charges' })).toHaveAttribute(
      'href',
      '/kb?article=1',
    );
    expect(screen.getByText('Deleted article (#2)')).toBeInTheDocument();
    expect(screen.getByText(DRAFT)).toBeInTheDocument();
  });

  it('should show HTML in the ticket body as plain text', async () => {
    serveTicket(withTicket({ body: '<script>alert(1)</script><b>bold</b>' }));
    const { container } = renderTickets('/tickets/42');

    expect(await screen.findByText('<script>alert(1)</script><b>bold</b>')).toBeInTheDocument();
    expect(container.querySelector('script, b')).toBeNull();
  });

  it('should show the escalation banner and no draft for an escalated ticket', async () => {
    serveTicket(
      withTicket({
        status: 'ESCALATED',
        reply: null,
        sources: [],
        latest_run: { ...TICKET.latest_run!, escalated: true },
      }),
      runStatus('DONE', ['DONE', 'SKIPPED', 'SKIPPED']),
    );
    renderTickets('/tickets/42');

    expect(await screen.findByText('Escalated to a human')).toBeInTheDocument();
    expect(screen.getByText('No AI draft for this ticket.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark resolved' })).toBeInTheDocument();
  });

  it('should show the failed-run banner with the stored error', async () => {
    serveTicket(
      withTicket({
        status: 'NEW',
        reply: null,
        latest_run: { ...TICKET.latest_run!, status: 'FAILED', error_message: 'TimeoutError' },
      }),
      runStatus('FAILED', ['DONE', 'FAILED']),
    );
    renderTickets('/tickets/42');

    expect(await screen.findByText('The AI run failed')).toBeInTheDocument();
    expect(screen.getByText(/TimeoutError/)).toBeInTheDocument();
  });
});

describe('tickets › detail › review', () => {
  it('should approve the draft as it is and reload the ticket', async () => {
    const loads = serveTicket();
    const bodies = serveAction('approve');
    const { user } = renderTickets('/tickets/42');

    await approveAsIs(user);

    expect(
      await screen.findAllByText('Reply approved and emailed to the customer'),
    ).not.toHaveLength(0);
    expect(bodies).toEqual([null]);
    await waitFor(() => expect(loads.count).toBe(2));
  });

  it('should approve an edited reply with the new text', async () => {
    serveTicket();
    const bodies = serveAction('approve');
    const { user } = renderTickets('/tickets/42');

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const reply = screen.getByLabelText(/Reply/);
    await user.clear(reply);
    await user.type(reply, 'Hi Meera, the refund is on its way.');
    await user.click(screen.getByRole('button', { name: 'Approve edited reply' }));

    await waitFor(() => expect(bodies).toEqual([{ body: 'Hi Meera, the refund is on its way.' }]));
    expect(
      await screen.findAllByText('Reply approved and emailed to the customer'),
    ).not.toHaveLength(0);
  });

  it('should show the server reason error in the reject dialog', async () => {
    serveTicket();
    const bodies = serveAction('reject', () =>
      apiError(422, 'VALIDATION_ERROR', 'Check the form.', { reason: 'Reason is too vague.' }),
    );
    const { user } = renderTickets('/tickets/42');

    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('alertdialog');
    await user.type(within(dialog).getByLabelText(/Reason/), '  Wrong article  ');
    await user.click(within(dialog).getByRole('button', { name: 'Reject draft' }));

    expect(await within(dialog).findByText('Reason is too vague.')).toBeInTheDocument();
    expect(bodies).toEqual([{ reason: 'Wrong article' }]);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('should mark an approved ticket resolved', async () => {
    serveTicket(
      withTicket({ status: 'APPROVED', reply: { ...TICKET.reply!, review_action: 'APPROVED' } }),
    );
    const bodies = serveAction('resolve');
    const { user } = renderTickets('/tickets/42');

    expect(await screen.findAllByText('Approved')).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark resolved' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Mark resolved' }),
    );

    expect(await screen.findAllByText('Ticket resolved and customer emailed')).not.toHaveLength(0);
    expect(bodies).toEqual([null]);
  });

  it('should toast a 409 and reload when someone else acted first', async () => {
    const loads = serveTicket();
    serveAction('approve', () =>
      apiError(409, 'INVALID_STATUS_TRANSITION', 'This ticket was already reviewed.'),
    );
    const { user } = renderTickets('/tickets/42');

    await approveAsIs(user);

    expect(await screen.findByText('This ticket was already reviewed.')).toBeInTheDocument();
    await waitFor(() => expect(loads.count).toBe(2));
  });

  it('should hide the review buttons without tickets.review', async () => {
    serveTicket();
    renderTickets('/tickets/42', makeUser(['tickets.view']));

    expect(await screen.findByText(DRAFT)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('should show the error view for a missing ticket', async () => {
    server.use(
      http.get('*/api/tickets/404', () => apiError(404, 'NOT_FOUND', 'Ticket not found.')),
    );
    renderTickets('/tickets/404');

    expect(await screen.findByText('Ticket error')).toBeInTheDocument();
  });
});

describe('tickets › detail › resolve email', () => {
  it('should send the optional message when resolving an escalated ticket', async () => {
    serveTicket(withTicket({ status: 'ESCALATED', reply: null }));
    const bodies = serveAction('resolve');
    const { user } = renderTickets('/tickets/42');

    await user.click(await screen.findByRole('button', { name: 'Mark resolved' }));
    const dialog = screen.getByRole('alertdialog');
    await user.type(
      within(dialog).getByLabelText('Message to the customer (optional)'),
      '  We fixed your account.  ',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Mark resolved' }));

    expect(await screen.findAllByText('Ticket resolved and customer emailed')).not.toHaveLength(0);
    expect(bodies).toEqual([{ message: 'We fixed your account.' }]);
  });

  it('should send no message when the escalated resolve box is left empty', async () => {
    serveTicket(withTicket({ status: 'ESCALATED', reply: null }));
    const bodies = serveAction('resolve');
    const { user } = renderTickets('/tickets/42');

    await user.click(await screen.findByRole('button', { name: 'Mark resolved' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Mark resolved' }),
    );

    expect(await screen.findAllByText('Ticket resolved and customer emailed')).not.toHaveLength(0);
    expect(bodies).toEqual([null]);
  });

  it('should show the message that was sent on resolve', async () => {
    serveTicket(
      withTicket({ status: 'RESOLVED', reply: null, resolution_message: 'We fixed it.' }),
    );
    renderTickets('/tickets/42');

    expect(await screen.findByText('Message sent on resolve')).toBeInTheDocument();
    expect(screen.getByText('We fixed it.')).toBeInTheDocument();
  });
});
