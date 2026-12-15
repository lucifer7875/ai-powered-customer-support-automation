import { Outlet } from 'react-router';
import type { createRoutesStub } from 'react-router';

import { Toaster } from '~/shared/components/ui/sonner';
import type { CurrentUser } from '~/shared/lib/api-types';
import { ADMIN_ROUTE_ID } from '~/shared/lib/auth';

import { makeUser } from './auth';

type StubRoute = Parameters<typeof createRoutesStub>[0][number];

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Test stand-in for the `_admin` shell: page routes nested under it see `user` through
 * `useAuth()` (same route id as the real shell), and toasts render.
 * Use: `renderRoutes([signedIn([{ path: 'users', Component: UsersList, loader }])], '/users')`.
 */
export function signedIn(children: StubRoute[], user: CurrentUser = makeUser()): StubRoute {
  return {
    id: ADMIN_ROUTE_ID,
    path: '/',
    loader: () => user,
    Component: () => (
      <>
        <Outlet />
        <Toaster />
      </>
    ),
    children,
  };
}
