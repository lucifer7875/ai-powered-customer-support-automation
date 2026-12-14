import { screen } from '@testing-library/react';

import type { RouteHandle } from '~/shared/constants/route-handle';
import { ApiError } from '~/shared/lib/errors';
import { renderRoutes } from '~/shared/test/render';

import AdminLayout, { ErrorBoundary } from './_admin';
import IndexRedirect, { clientLoader as indexLoader } from './_admin._index';
import Dashboard, { handle as dashboardHandle, meta as dashboardMeta } from './_admin.dashboard';
import KbArticles, { handle as kbHandle, meta as kbMeta } from './_admin.kb';
import TicketDetail, { handle as detailHandle, meta as detailMeta } from './_admin.tickets.$id';
import TicketList, { handle as listHandle, meta as listMeta } from './_admin.tickets._index';
import NewTicket, { handle as newHandle, meta as newMeta } from './_admin.tickets.new';

interface ChildRoute {
  path: string;
  Component: () => React.ReactNode;
  handle?: RouteHandle;
  loader?: () => unknown;
}

const PAGES: ChildRoute[] = [
  { path: 'tickets', Component: TicketList, handle: listHandle },
  { path: 'tickets/new', Component: NewTicket, handle: newHandle },
  { path: 'tickets/:id', Component: TicketDetail, handle: detailHandle },
  { path: 'kb', Component: KbArticles, handle: kbHandle },
  { path: 'dashboard', Component: Dashboard, handle: dashboardHandle },
];

function renderShell(entry: string, extraRoutes: ChildRoute[] = []) {
  return renderRoutes(
    [
      {
        path: '/',
        Component: AdminLayout,
        ErrorBoundary,
        children: [
          { index: true, loader: indexLoader, Component: IndexRedirect },
          ...PAGES,
          ...extraRoutes,
        ],
      },
    ],
    entry,
  );
}

/** The sidebar link (the breadcrumb's current page also has role="link" but no href). */
const navLink = (label: string) =>
  screen.getAllByRole('link', { name: label }).find((link) => link.hasAttribute('href'));

describe('_admin › routes', () => {
  it('should redirect / to the ticket list', async () => {
    renderShell('/');

    expect(await screen.findByRole('heading', { name: 'Tickets', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'SupportDesk home' })).toHaveAttribute(
      'href',
      '/tickets',
    );
  });

  it.each([
    { entry: '/tickets', heading: 'Tickets', crumbs: 'Tickets', nav: 'Tickets' },
    {
      entry: '/tickets/new',
      heading: 'New ticket',
      crumbs: 'TicketsNew ticket',
      nav: 'New ticket',
    },
    { entry: '/tickets/42', heading: 'Ticket #42', crumbs: 'TicketsTicket #42', nav: 'Tickets' },
    { entry: '/kb', heading: 'Knowledge base', crumbs: 'Knowledge base', nav: 'Knowledge base' },
    { entry: '/dashboard', heading: 'Dashboard', crumbs: 'Dashboard', nav: 'Dashboard' },
  ])('should render $entry with its breadcrumb and active nav item', async (route) => {
    renderShell(route.entry);

    expect(
      await screen.findByRole('heading', { name: route.heading, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'breadcrumb' })).toHaveTextContent(route.crumbs);
    expect(navLink(route.nav)).toHaveAttribute('data-active', 'true');
  });

  it('should light up only the most specific nav item', async () => {
    renderShell('/tickets/new');

    await screen.findByRole('heading', { name: 'New ticket', level: 1 });
    expect(navLink('New ticket')).toHaveAttribute('data-active', 'true');
    expect(navLink('Tickets')).toHaveAttribute('data-active', 'false');
  });

  it('should set the tab title of every page', () => {
    expect(listMeta()[0].title).toBe('Tickets · SupportDesk AI');
    expect(newMeta()[0].title).toBe('New ticket · SupportDesk AI');
    expect(detailMeta({ params: { id: '42' } })[0].title).toBe('Ticket #42 · SupportDesk AI');
    expect(kbMeta()[0].title).toBe('Knowledge base · SupportDesk AI');
    expect(dashboardMeta()[0].title).toBe('Dashboard · SupportDesk AI');
  });

  it('should not show any sign-in or account controls', async () => {
    renderShell('/tickets');

    await screen.findByRole('heading', { name: 'Tickets', level: 1 });
    expect(screen.queryByRole('button', { name: /sign out/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /user menu/i })).not.toBeInTheDocument();
  });
});

describe('_admin › ErrorBoundary', () => {
  it('should show a failed load inside the shell and retry it', async () => {
    let calls = 0;
    const flaky: ChildRoute = {
      path: 'flaky',
      loader: () => {
        calls += 1;
        if (calls === 1) throw new ApiError('Database is not reachable.', 'HTTP_503', {}, 'req-7');
        return null;
      },
      Component: () => <h1>Loaded</h1>,
    };
    const { user } = renderShell('/flaky', [flaky]);

    expect(await screen.findByText("Couldn't load this page")).toBeInTheDocument();
    expect(screen.getByText('Database is not reachable. (Request ID: req-7)')).toBeInTheDocument();
    expect(navLink('Tickets')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Loaded' })).toBeInTheDocument();
  });

  it('should show "not found" without a retry for a NOT_FOUND error', async () => {
    const missing: ChildRoute = {
      path: 'missing',
      loader: () => {
        throw new ApiError('Ticket 9 not found', 'NOT_FOUND');
      },
      Component: () => null,
    };
    renderShell('/missing', [missing]);

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
