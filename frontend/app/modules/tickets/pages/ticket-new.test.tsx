import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { server } from '~/shared/test/server';

import { apiError, renderTickets, serveTicket, TICKET } from './tickets-test-utils';

async function fillForm(user: ReturnType<typeof renderTickets>['user']) {
  await user.type(await screen.findByLabelText(/Customer name/), '  Meera Shah ');
  await user.type(screen.getByLabelText(/Customer email/), 'meera@example.com');
  await user.type(screen.getByLabelText(/Subject/), 'Charged twice this month');
  await user.type(screen.getByLabelText(/Message/), 'My card was charged twice.');
}

describe('tickets › create', () => {
  it('should post the trimmed fields and open the new ticket', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/tickets', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(TICKET, { status: 201 });
      }),
    );
    serveTicket();
    const { user } = renderTickets('/tickets/new');

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByRole('heading', { name: 'Ticket #42' })).toBeInTheDocument();
    expect(body).toEqual({
      customer_name: 'Meera Shah',
      customer_email: 'meera@example.com',
      subject: 'Charged twice this month',
      body: 'My card was charged twice.',
    });
  });

  it('should show the first missing field and send nothing', async () => {
    let posted = false;
    server.use(
      http.post('*/api/tickets', () => {
        posted = true;
        return HttpResponse.json(TICKET, { status: 201 });
      }),
    );
    const { user } = renderTickets('/tickets/new');

    await user.click(await screen.findByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByText('Customer name is required')).toBeInTheDocument();
    expect(posted).toBe(false);
  });

  it('should check the message length like the server', async () => {
    const { user } = renderTickets('/tickets/new');
    await user.type(await screen.findByLabelText(/Customer name/), 'Meera');
    await user.type(screen.getByLabelText(/Customer email/), 'meera@example.com');
    await user.type(screen.getByLabelText(/Subject/), 'Hello');
    await user.type(screen.getByLabelText(/Message/), 'short');

    await user.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByText('Use 10-5000 characters')).toBeInTheDocument();
  });

  it('should count only trimmed text, so spaces cannot fill a field', async () => {
    const { user } = renderTickets('/tickets/new');
    await user.type(await screen.findByLabelText(/Customer name/), '   ');
    await user.click(screen.getByRole('button', { name: 'Create ticket' }));
    expect(await screen.findByText('Customer name is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Customer name/), 'Meera');
    await user.type(screen.getByLabelText(/Customer email/), 'meera@example.com');
    await user.type(screen.getByLabelText(/Subject/), '  ab  ');
    await user.type(screen.getByLabelText(/Message/), 'Help me please');
    await user.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByText('Use 3-200 characters')).toBeInTheDocument();
  });

  it('should put server field errors on the field', async () => {
    server.use(
      http.post('*/api/tickets', () =>
        apiError(422, 'VALIDATION_ERROR', 'Invalid input', {
          customer_email: 'Enter a valid email address',
        }),
      ),
    );
    const { user } = renderTickets('/tickets/new');

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByLabelText(/Customer email/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('should show other errors above the buttons', async () => {
    server.use(http.post('*/api/tickets', () => apiError(500, 'INTERNAL_ERROR', 'Server broke')));
    const { user } = renderTickets('/tickets/new');

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create ticket' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Server broke');
  });
});
