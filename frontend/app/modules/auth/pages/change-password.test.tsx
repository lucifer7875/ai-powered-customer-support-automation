import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { Toaster } from '~/shared/components/ui/sonner';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import ChangePassword from './change-password';

// Test-only values (not real secrets).
const CURRENT = 'Current#Pass1'; // pragma: allowlist secret
const NEXT = 'Sample#Pass2'; // pragma: allowlist secret

function renderChange() {
  return renderRoutes(
    [
      {
        path: '/account/password',
        Component: () => (
          <>
            <ChangePassword />
            <Toaster />
          </>
        ),
      },
    ],
    '/account/password',
  );
}

async function fill(user: ReturnType<typeof renderChange>['user']) {
  await user.type(screen.getByLabelText('Current password'), CURRENT);
  await user.type(screen.getByLabelText('New password'), NEXT);
  await user.type(screen.getByLabelText('Confirm new password'), NEXT);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
}

describe('auth › change password', () => {
  it('should send current + new password (not the confirm) and clear the form', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/auth/change-password', async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderChange();

    await fill(user);

    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(body).toEqual({ current_password: CURRENT, new_password: NEXT });
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it('should show a wrong current password on that field', async () => {
    server.use(
      http.post('*/api/auth/change-password', () =>
        HttpResponse.json(
          {
            code: 'INVALID_CURRENT_PASSWORD',
            message: 'Your current password is wrong.',
            field_errors: {},
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderChange();

    await fill(user);

    expect(await screen.findByText('Your current password is wrong.')).toBeVisible();
    expect(screen.getByLabelText('Current password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Current password')).toHaveFocus();
  });

  it('should map a server field error onto the new password', async () => {
    server.use(
      http.post('*/api/auth/change-password', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'Some fields are invalid.',
            field_errors: { new_password: 'Use a password different from your current one.' },
          },
          { status: 422 },
        ),
      ),
    );
    const { user } = renderChange();

    await fill(user);

    expect(
      await screen.findByText('Use a password different from your current one.'),
    ).toBeVisible();
  });
});
