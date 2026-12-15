import { Outlet, redirect, useLocation, useMatches } from 'react-router';

import { AppBreadcrumb } from '~/shared/components/app-breadcrumb';
import { AppSidebar } from '~/shared/components/app-sidebar';
import { NoAccess, RouteErrorBoundary } from '~/shared/components/route-error-boundary';
import { Separator } from '~/shared/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '~/shared/components/ui/sidebar';
import { UserMenu } from '~/shared/components/user-menu';
import { isRouteHandle } from '~/shared/constants/route-handle';
import { useAuth } from '~/shared/hooks/use-auth';
import { getCurrentUser, loginHref, SET_PASSWORD_PATH } from '~/shared/lib/auth';
import { parseError } from '~/shared/lib/errors';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Loads the logged-in user for every page in the shell (`useAuth()`). No session (401,
 * after one refresh try) goes to `/login?redirectTo=<this page>`; a pending first-login password
 * change goes to `/set-password`. Runs in the browser only.
 */
export async function clientLoader({ request }: { request: Request }) {
  let user;
  try {
    user = await getCurrentUser(request.signal);
  } catch (error) {
    if (parseError(error).code === 'UNAUTHENTICATED') {
      const url = new URL(request.url);
      throw redirect(loginHref(url.pathname + url.search));
    }
    throw error;
  }
  // An admin set this password (new account or reset): the user chooses their own first.
  if (user.must_change_password) throw redirect(SET_PASSWORD_PATH);
  return user;
}

// Browsers without View Transitions re-key the content so it fades in on every route change.
const supportsViewTransition = typeof document !== 'undefined' && 'startViewTransition' in document;

/** Sidebar + topbar around `children`; shared by the page view and the error view. */
function Shell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  // Undefined only when loading the user failed (the error view still shows inside the shell).
  const { user } = useAuth();

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-1 data-vertical:h-4 data-vertical:self-center"
          />
          <AppBreadcrumb />
          {user && (
            <div className="ml-auto">
              <UserMenu user={user} />
            </div>
          )}
        </header>
        {/* Named for View Transitions: only this area cross-fades on navigation (app.css). */}
        <div
          key={supportsViewTransition ? undefined : pathname}
          className="flex flex-1 animate-page-in flex-col p-4 [view-transition-name:page] md:p-6"
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Right needed by the deepest matched page (`handle.permission`), if any. */
function usePagePermission() {
  const matches = useMatches();
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const handle = matches[i]?.handle;
    if (isRouteHandle(handle) && handle.permission) return handle.permission;
  }
  return undefined;
}

/**
 * App shell: sidebar + topbar stay put; only the page content fades in on navigation.
 *
 * @author
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Sidebar shell around every `_admin.*` page, with the user menu in the header. A page
 * whose right (`handle.permission`) the user lacks shows "No access" instead (the API checks too).
 */
export default function AdminLayout() {
  const { can } = useAuth();
  const permission = usePagePermission();

  return <Shell>{permission && !can(permission) ? <NoAccess /> : <Outlet />}</Shell>;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Any page error (failed loader or render crash) shows inside the shell, so the
 * sidebar stays usable: `RouteErrorBoundary` with "Try again".
 */
export function ErrorBoundary() {
  return (
    <Shell>
      <RouteErrorBoundary />
    </Shell>
  );
}
