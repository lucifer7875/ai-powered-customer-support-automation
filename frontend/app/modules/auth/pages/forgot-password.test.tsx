import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import ForgotPassword from './forgot-password';

const SENT = 'If an account exists for that email, we sent a link to reset the password.';

function renderForgot() {
  return renderRoutes(
    [{ path: '/forgot-password', Component: ForgotPassword }],
    '/forgot-password',
  );
}

describe('auth › forgot password', () => {
  it('should send the email and show the same message whatever the answer', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/auth/forgot-password', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ message: SENT }, { status: 202 });
      }),
    );
    const { user } = renderForgot();

    await user.type(screen.getByLabelText('Email'), 'asha.rao@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeVisible();
    expect(screen.getByText(SENT)).toBeInTheDocument();
    expect(body).toEqual({ email: 'asha.rao@example.com' });
    expect(screen.getByRole('link', { name: 'Back to login' })).toHaveAttribute('href', '/login');
  });

  it('should reject an invalid email without calling the server', async () => {
    let called = false;
    server.use(
      http.post('*/api/auth/forgot-password', () => {
        called = true;
        return HttpResponse.json({ message: SENT }, { status: 202 });
      }),
    );
    const { user } = renderForgot();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(called).toBe(false);
  });
});
