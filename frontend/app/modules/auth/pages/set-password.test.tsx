import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';

import { loggedOutHandlers, makeUser, meHandler } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import SetPassword, { clientLoader } from './set-password';

// Test-only values (not real secrets).
const TEMP_PASSWORD = 'Temp#Pass1'; // pragma: allowlist secret
const NEW_PASSWORD = 'Sample#Pass1'; // pragma: allowlist secret

/** Stand-in for the other screens: shows where the user was sent. */
function PathProbe() {
  const { pathname } = useLocation();
  return <h1>Probe {pathname}</h1>;
}

function renderSetPassword() {
  return renderRoutes(
    [
      { path: '/set-password', Component: SetPassword, loader: clientLoader },
      { path: '/login', Component: PathProbe },
      { path: '/dashboard', Component: PathProbe },
    ],
    '/set-password',
  );
}

const pendingUser = () => meHandler({ ...makeUser([]), must_change_password: true });

async function fillForm(user: ReturnType<typeof renderSetPassword>['user']) {
  await user.type(await screen.findByLabelText('Temporary password'), TEMP_PASSWORD);
  await user.type(screen.getByLabelText('New password'), NEW_PASSWORD);
  await user.type(screen.getByLabelText('Confirm new password'), NEW_PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Save password' }));
}

describe('auth › set password (first login)', () => {
  it('should send a logged-out visitor to login', async () => {
    server.use(...loggedOutHandlers);
    renderSetPassword();

    expect(await screen.findByRole('heading', { name: 'Probe /login' })).toBeInTheDocument();
  });

  it('should send a user who already chose a password to the home page', async () => {
    server.use(meHandler());
    renderSetPassword();

    expect(await screen.findByRole('heading', { name: 'Probe /dashboard' })).toBeInTheDocument();
  });

  it('should change the password, log out, then go to login', async () => {
    let body: unknown;
    let loggedOut = false;
    server.use(
      pendingUser(),
      http.post('*/api/auth/change-password', async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('*/api/auth/logout', () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderSetPassword();
    expect(await screen.findByText(/your password was set by an admin/)).toBeInTheDocument();

    await fillForm(user);

    expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeInTheDocument();
    expect(body).toEqual({ current_password: TEMP_PASSWORD, new_password: NEW_PASSWORD });
    expect(loggedOut).toBe(true);
    await user.click(screen.getByRole('link', { name: 'Go to login' }));
    expect(await screen.findByRole('heading', { name: 'Probe /login' })).toBeInTheDocument();
  });

  it('should show a wrong temporary password on its field', async () => {
    server.use(
      pendingUser(),
      http.post('*/api/auth/change-password', () =>
        HttpResponse.json(
          {
            code: 'INVALID_CURRENT_PASSWORD',
            message: 'Current password is incorrect.',
            field_errors: { current_password: 'Current password is incorrect.' },
            request_id: 'req-400',
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderSetPassword();

    await fillForm(user);

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Password changed' })).not.toBeInTheDocument();
  });

  it('should log out from the screen', async () => {
    server.use(
      pendingUser(),
      http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
    );
    const { user } = renderSetPassword();

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Probe /login' })).toBeInTheDocument();
  });
});
