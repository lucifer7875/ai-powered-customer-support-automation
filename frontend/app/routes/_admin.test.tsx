import { screen } from '@testing-library/react';

import { renderRoutes } from '~/shared/test/render';

import AdminLayout from './_admin';
import Landing, { handle } from './_admin._index';

function renderShell(entry = '/') {
  return renderRoutes(
    [
      {
        path: '/',
        Component: AdminLayout,
        children: [{ index: true, handle, Component: Landing }],
      },
    ],
    entry,
  );
}

describe('AdminLayout', () => {
  it('should render the dashboard at / inside the sidebar shell', async () => {
    renderShell();

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Acme home' })).toHaveAttribute('href', '/');
    // The breadcrumb's current page is also role="link"; the nav item is the one with an href.
    const navItem = screen
      .getAllByRole('link', { name: 'Dashboard' })
      .find((link) => link.getAttribute('href') === '/');
    expect(navItem).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('navigation', { name: 'breadcrumb' })).toHaveTextContent('Dashboard');
  });

  it('should not show any sign-in or account controls', async () => {
    renderShell();

    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(screen.queryByRole('button', { name: /sign out/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /user menu/i })).not.toBeInTheDocument();
  });
});
