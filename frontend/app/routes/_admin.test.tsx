import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';

import type { RouteHandle } from '~/shared/constants/route-handle';
import type { PermissionKey } from '~/shared/lib/api-types';
import { ADMIN_ROUTE_ID } from '~/shared/lib/auth';
import { ApiError } from '~/shared/lib/errors';
import {
  loggedOutHandlers,
  makeUser,
  meHandler,
  summaryHandler,
  VIEWER_PERMISSIONS,
} from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import { serveArticles } from '../modules/kb/pages/kb-test-utils';
import { serveList, serveTicket } from '../modules/tickets/pages/tickets-test-utils';

import AdminLayout, { clientLoader as adminLoader, ErrorBoundary } from './_admin';
import IndexRedirect, { clientLoader as indexLoader } from './_admin._index';
import Dashboard, {
  clientLoader as dashboardLoader,
  handle as dashboardHandle,
  meta as dashboardMeta,
} from './_admin.dashboard';
import KbArticles, {
  clientLoader as kbLoader,
  handle as kbHandle,
  meta as kbMeta,
} from './_admin.kb';
import TicketDetail, {
  clientLoader as detailLoader,
  handle as detailHandle,
  meta as detailMeta,
} from './_admin.tickets.$id';
import TicketList, {
  clientLoader as listLoader,
  handle as listHandle,
  meta as listMeta,
} from './_admin.tickets._index';
import NewTicket, { handle as newHandle, meta as newMeta } from './_admin.tickets.new';

interface ChildRoute {
  path: string;
  Component: () => React.ReactNode;
  handle?: RouteHandle;
  loader?: (args: { request: Request; params: Record<string, string | undefined> }) => unknown;
}

const PAGES: ChildRoute[] = [
  { path: 'tickets', Component: TicketList, handle: listHandle, loader: listLoader },
  { path: 'tickets/new', Component: NewTicket, handle: newHandle },
  { path: 'tickets/:id', Component: TicketDetail, handle: detailHandle, loader: detailLoader },
  { path: 'kb', Component: KbArticles, handle: kbHandle, loader: kbLoader },
  { path: 'dashboard', Component: Dashboard, handle: dashboardHandle, loader: dashboardLoader },
];

/** Login screen stand-in that shows where the guard sent the user. */
function LoginProbe() {
  const { pathname, search } = useLocation();
  return <h1>Login probe {pathname + search}</h1>;
}

function renderShell(entry: string, extraRoutes: ChildRoute[] = []) {
  return renderRoutes(
    [
      {
        id: ADMIN_ROUTE_ID,
        path: '/',
        Component: AdminLayout,
        ErrorBoundary,
        loader: adminLoader,
        children: [
          { index: true, loader: indexLoader, Component: IndexRedirect },
          ...PAGES,
          ...extraRoutes,
        ],
      },
      { path: '/login', Component: LoginProbe },
      // Same probe: shows that the guard sent a first-login user to choose a password.
      { path: '/set-password', Component: LoginProbe },
    ],
    entry,
  );
}

/** Logged in with `permissions` (default: every right); the ticket pages get a list and ticket 42. */
function loginAs(permissions?: PermissionKey[]) {
  server.use(meHandler(makeUser(permissions)), summaryHandler());
  serveList();
  serveTicket();
  serveArticles();
}

/** The sidebar link (the breadcrumb's current page also has role="link" but no href). */
const navLink = (label: string) =>
  screen.queryAllByRole('link', { name: label }).find((link) => link.hasAttribute('href'));

describe('_admin › routes', () => {
  beforeEach(() => loginAs());

  it('should redirect / to the dashboard', async () => {
    renderShell('/');

    expect(await screen.findByRole('heading', { name: 'Dashboard', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'SupportDesk home' })).toHaveAttribute(
      'href',
      '/dashboard',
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

  it('should show the user menu with name, role, change password and log out', async () => {
    const { user } = renderShell('/tickets');

    await user.click(await screen.findByRole('button', { name: 'User menu' }));

    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('Asha Rao')).toBeInTheDocument();
    expect(within(menu).getByText('Super Admin')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Change password' })).toHaveAttribute(
      'href',
      '/account/password',
    );
    expect(within(menu).getByRole('menuitem', { name: 'Log out' })).toBeInTheDocument();
  });

  it('should log out on the server, then go to the login screen', async () => {
    let loggedOut = false;
    server.use(
      http.post('*/api/auth/logout', () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderShell('/tickets');

    await user.click(await screen.findByRole('button', { name: 'User menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Login probe /login' })).toBeInTheDocument();
    expect(loggedOut).toBe(true);
  });
});

describe('_admin › login guard and rights', () => {
  it('should send a logged-out visitor to login with the page to come back to', async () => {
    server.use(...loggedOutHandlers);

    renderShell('/tickets/42?tab=reply');

    expect(
      await screen.findByRole('heading', {
        name: 'Login probe /login?redirectTo=%2Ftickets%2F42%3Ftab%3Dreply',
      }),
    ).toBeInTheDocument();
  });

  it('should renew an expired session and stay on the page', async () => {
    let meCalls = 0;
    server.use(
      http.get('*/api/auth/me', () => {
        meCalls += 1;
        // First call: access token expired; after the refresh the retry succeeds.
        if (meCalls === 1) return HttpResponse.json({ code: 'UNAUTHENTICATED' }, { status: 401 });
        return HttpResponse.json(makeUser());
      }),
      http.post('*/api/auth/refresh', () => HttpResponse.json(makeUser())),
    );
    serveList();

    renderShell('/tickets');

    expect(await screen.findByRole('heading', { name: 'Tickets', level: 1 })).toBeInTheDocument();
    expect(meCalls).toBe(2);
  });

  it('should hide nav items and buttons the role may not use (Viewer)', async () => {
    loginAs(VIEWER_PERMISSIONS);

    renderShell('/tickets');

    await screen.findByRole('heading', { name: 'Tickets', level: 1 });
    expect(navLink('Tickets')).toBeInTheDocument();
    expect(navLink('Dashboard')).toBeInTheDocument();
    expect(navLink('Knowledge base')).toBeInTheDocument();
    expect(navLink('New ticket')).toBeUndefined();
    expect(screen.queryByRole('link', { name: 'New ticket' })).not.toBeInTheDocument();
  });

  it('should group Users and Roles under "Roles & permissions" below Knowledge base', async () => {
    loginAs();
    renderShell('/tickets');

    const parent = await screen.findByRole('button', { name: 'Roles & permissions' });
    const kb = navLink('Knowledge base');
    // Below Knowledge base in the sidebar.
    const position = kb?.compareDocumentPosition(parent) ?? 0;
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(parent);
    expect(await screen.findByRole('link', { name: 'Users' })).toHaveAttribute('href', '/users');
    expect(screen.getByRole('link', { name: 'Roles' })).toHaveAttribute('href', '/roles');
  });

  it('should hide "Roles & permissions" when the role has neither right (Viewer)', async () => {
    loginAs(VIEWER_PERMISSIONS);
    renderShell('/tickets');

    await screen.findByRole('heading', { name: 'Tickets', level: 1 });
    expect(screen.queryByRole('button', { name: 'Roles & permissions' })).not.toBeInTheDocument();
  });

  it('should show only the children the role may open', async () => {
    loginAs([...VIEWER_PERMISSIONS, 'users.view']);
    renderShell('/tickets');

    await userEvent.click(await screen.findByRole('button', { name: 'Roles & permissions' }));
    expect(await screen.findByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('should show "No access" for a page whose right the role lacks', async () => {
    loginAs(VIEWER_PERMISSIONS);

    renderShell('/tickets/new');

    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'New ticket', level: 1 })).not.toBeInTheDocument();
  });

  it('should show "No access" when the API answers 403', async () => {
    loginAs();
    server.use(
      http.get('*/api/analytics/summary', () =>
        HttpResponse.json({ code: 'FORBIDDEN', message: 'No.' }, { status: 403 }),
      ),
    );

    renderShell('/dashboard?range=7d&from=2026-12-08&to=2026-12-14');

    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
  });
});

describe('_admin › first login', () => {
  it('should send a user whose password an admin set to /set-password first', async () => {
    server.use(meHandler({ ...makeUser([]), must_change_password: true }));

    renderShell('/tickets');

    expect(
      await screen.findByRole('heading', { name: 'Login probe /set-password' }),
    ).toBeInTheDocument();
  });
});

describe('_admin › ErrorBoundary', () => {
  beforeEach(() => loginAs());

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
