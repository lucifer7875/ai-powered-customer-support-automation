import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import ResetPassword from './reset-password';

// Test-only values (not real secrets).
const TOKEN = 'reset-token-123'; // pragma: allowlist secret
const NEW_PASSWORD = 'Sample#Pass1'; // pragma: allowlist secret

function renderReset(entry = `/reset-password?token=${TOKEN}`) {
  return renderRoutes([{ path: '/reset-password', Component: ResetPassword }], entry);
}

const rule = (name: RegExp) =>
  within(screen.getByRole('list', { name: 'Password requirements' })).getByText(name);

describe('auth › reset password', () => {
  it('should show "Link not valid" without a token', () => {
    renderReset('/reset-password');

    expect(screen.getByRole('heading', { name: 'Link not valid' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('should tick the rules live while typing', async () => {
    const { user } = renderReset();
    const input = screen.getByLabelText('New password');

    await user.type(input, 'abc');
    expect(rule(/One lowercase letter/)).toHaveTextContent('(met)');
    expect(rule(/One uppercase letter/)).toHaveTextContent('(not met)');
    expect(rule(/8-15 characters/)).toHaveTextContent('(not met)');

    await user.clear(input);
    await user.type(input, NEW_PASSWORD);
    expect(
      within(screen.getByRole('list', { name: 'Password requirements' })).queryAllByText(
        '(not met)',
      ),
    ).toHaveLength(0);
  });

  it('should block a weak or mismatched password', async () => {
    let called = false;
    server.use(
      http.post('*/api/auth/reset-password', () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderReset();

    await user.type(screen.getByLabelText('New password'), 'weak');
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('Password does not meet all requirements')).toBeVisible();

    await user.clear(screen.getByLabelText('New password'));
    await user.type(screen.getByLabelText('New password'), NEW_PASSWORD);
    await user.type(screen.getByLabelText('Confirm new password'), 'Different#1');
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('The passwords do not match')).toBeVisible();
    expect(called).toBe(false);
  });

  it('should save the new password with the token and show the check mark', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/auth/reset-password', async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderReset();

    await user.type(screen.getByLabelText('New password'), NEW_PASSWORD);
    await user.type(screen.getByLabelText('Confirm new password'), NEW_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeVisible();
    expect(body).toEqual({ token: TOKEN, new_password: NEW_PASSWORD });
    expect(screen.getByRole('link', { name: 'Go to login' })).toHaveAttribute('href', '/login');
  });

  it('should show "Link not valid" when the server rejects the token', async () => {
    server.use(
      http.post('*/api/auth/reset-password', () =>
        HttpResponse.json(
          { code: 'INVALID_RESET_TOKEN', message: 'This link is not valid.', field_errors: {} },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderReset();

    await user.type(screen.getByLabelText('New password'), NEW_PASSWORD);
    await user.type(screen.getByLabelText('Confirm new password'), NEW_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(await screen.findByRole('heading', { name: 'Link not valid' })).toBeVisible();
  });
});
