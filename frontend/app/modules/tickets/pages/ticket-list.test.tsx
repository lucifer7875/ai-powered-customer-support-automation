import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { makeUser } from '~/shared/test/auth';
import { server } from '~/shared/test/server';

import {
  DONE_STATUS,
  LIST_ITEM,
  renderTickets,
  serveList,
  serveTicket,
  TICKET,
} from './tickets-test-utils';

describe('tickets › list', () => {
  it('should show tickets and send the URL state with the API names', async () => {
    const queries = serveList();
    renderTickets('/tickets?q=refund&status=AI_DRAFTED&sort=created_at&dir=DESC&pageSize=50');

    const link = await screen.findByRole('link', { name: LIST_ITEM.subject });
    const row = within(link.closest('[role="row"]') as HTMLElement);
    expect(row.getByText('Meera Shah · meera@example.com')).toBeInTheDocument();
    expect(row.getByText('AI drafted')).toBeInTheDocument();
    expect(row.getByText('Billing')).toBeInTheDocument();
    expect(row.getByText('High')).toBeInTheDocument();
    expect(Object.fromEntries(new URLSearchParams(queries[0]))).toEqual({
      q: 'refund',
      status: 'AI_DRAFTED',
      sort: 'created_at',
      order: 'desc',
      page_size: '50',
    });
  });

  it('should show a dash while a ticket is not classified yet', async () => {
    serveList([{ ...LIST_ITEM, status: 'NEW', category: null, priority: null }]);
    renderTickets('/tickets');

    await screen.findByText(LIST_ITEM.subject);
    expect(screen.getAllByText('-')).toHaveLength(2);
  });

  it('should offer "New ticket" in the empty state without filters', async () => {
    serveList([]);
    renderTickets('/tickets');

    expect(await screen.findByText('No tickets yet')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'New ticket' })).toHaveLength(2);
  });

  it('should say "No tickets found" when filters match nothing', async () => {
    serveList([]);
    renderTickets('/tickets?priority=URGENT');

    expect(await screen.findByText('No tickets found')).toBeInTheDocument();
  });

  it('should hide "New ticket" without tickets.create', async () => {
    serveList();
    renderTickets('/tickets', makeUser(['tickets.view']));

    await screen.findByText(LIST_ITEM.subject);
    expect(screen.queryByRole('link', { name: 'New ticket' })).not.toBeInTheDocument();
  });

  it('should put a filter in the URL and reload with it', async () => {
    const queries = serveList();
    const { user } = renderTickets('/tickets');
    await screen.findByText(LIST_ITEM.subject);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Priority' }), 'Urgent');

    await waitFor(() => expect(queries.at(-1)).toContain('priority=URGENT'));
  });

  it('should open the ticket from the subject link', async () => {
    serveList();
    serveTicket(TICKET, DONE_STATUS);
    const { user } = renderTickets('/tickets');

    await user.click(await screen.findByRole('link', { name: LIST_ITEM.subject }));

    expect(await screen.findByRole('heading', { name: 'Ticket #42' })).toBeInTheDocument();
  });

  it('should show the error view with retry when the list fails', async () => {
    server.use(http.get('*/api/tickets', () => HttpResponse.error()));
    renderTickets('/tickets');

    expect(
      await screen.findByText(/can't reach the server|something went wrong/i),
    ).toBeInTheDocument();
  });
});
