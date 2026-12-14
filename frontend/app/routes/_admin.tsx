import { Outlet, useLocation } from 'react-router';

import { AppBreadcrumb } from '~/shared/components/app-breadcrumb';
import { AppSidebar } from '~/shared/components/app-sidebar';
import { RouteErrorBoundary } from '~/shared/components/route-error-boundary';
import { Separator } from '~/shared/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '~/shared/components/ui/sidebar';

/**
 * Pages render in the browser only (the build prerenders `HydrateFallback`), so values that depend
 * on the visitor's clock or screen never mismatch between build time and hydration.
 */
export function clientLoader() {
  return null;
}

// Browsers without View Transitions re-key the content so it fades in on every route change.
const supportsViewTransition = typeof document !== 'undefined' && 'startViewTransition' in document;

/** Sidebar + topbar around `children`; shared by the page view and the error view. */
function Shell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();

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

/**
 * App shell: sidebar + topbar stay put; only the page content fades in on navigation.
 *
 * @author
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-14
 * @description Sidebar shell around every `_admin.*` page.
 */
export default function AdminLayout() {
  return (
    <Shell>
      <Outlet />
    </Shell>
  );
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
