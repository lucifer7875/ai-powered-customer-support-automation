import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';

import { loggedOutHandlers, makeUser, meHandler } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import Login, { clientLoader } from './login';

// Test-only credentials (not real secrets).
const EMAIL = 'asha.rao@example.com';
const PASSWORD = 'Sample#Pass1'; // pragma: allowlist secret

function Probe() {
  const { pathname, search } = useLocation();
  return <h1>Landed on {pathname + search}</h1>;
}

function renderLogin(entry = '/login') {
  return renderRoutes(
    [
      { path: '/login', Component: Login, loader: clientLoader },
      { path: '*', Component: Probe },
    ],
    entry,
  );
}

const loginError = (code: string, message: string, status: number) =>
  http.post('*/api/auth/login', () =>
    HttpResponse.json({ code, message, field_errors: {} }, { status }),
  );

async function fillAndSubmit(user: ReturnType<typeof renderLogin>['user']) {
  await user.type(await screen.findByLabelText('Email'), EMAIL);
  await user.type(screen.getByLabelText('Password'), PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('auth › login', () => {
  beforeEach(() => server.use(...loggedOutHandlers));

  it('should log in and go back to the page in redirectTo', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/auth/login', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeUser());
      }),
    );
    const { user } = renderLogin('/login?redirectTo=%2Ftickets%2F42');

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Landed on /tickets/42' })).toBeVisible();
    expect(body).toEqual({ email: EMAIL, password: PASSWORD });
  });

  it('should ignore an external redirectTo and open the home page', async () => {
    server.use(http.post('*/api/auth/login', () => HttpResponse.json(makeUser())));
    const { user } = renderLogin('/login?redirectTo=%2F%2Fevil.example%2Fphish');

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Landed on /dashboard' })).toBeVisible();
  });

  it('should show the server message and shake the card on wrong credentials', async () => {
    server.use(loginError('INVALID_CREDENTIALS', 'Invalid email or password.', 401));
    const { user } = renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(
      screen.getByRole('heading', { name: 'Welcome back' }).parentElement?.parentElement,
    ).toHaveClass('animate-shake');
  });

  it('should explain a locked and a disabled account', async () => {
    server.use(
      loginError('ACCOUNT_LOCKED', 'Too many failed logins. Try again in 15 minutes.', 423),
    );
    const { user } = renderLogin();

    await fillAndSubmit(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 15 minutes.');

    server.use(loginError('ACCOUNT_DISABLED', 'Your account is disabled.', 403));
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText(/Contact an admin/)).toBeInTheDocument();
  });

  it('should check the fields before calling the server', async () => {
    let called = false;
    server.use(
      http.post('*/api/auth/login', () => {
        called = true;
        return HttpResponse.json(makeUser());
      }),
    );
    const { user } = renderLogin();

    await user.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(called).toBe(false);
  });

  it('should skip the form when the user is already logged in', async () => {
    server.use(meHandler());

    renderLogin('/login?redirectTo=%2Fkb');

    expect(await screen.findByRole('heading', { name: 'Landed on /kb' })).toBeVisible();
  });
});
