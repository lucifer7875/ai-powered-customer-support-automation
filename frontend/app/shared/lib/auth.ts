import { APP } from '~/shared/constants/app';
import { apiGet, apiPost } from '~/shared/lib/api';
import type { CurrentUser, PermissionKey } from '~/shared/lib/api-types';

/** Route id of the sidebar shell (`app/routes/_admin.tsx`); its loader returns the `CurrentUser`. */
export const ADMIN_ROUTE_ID = 'routes/_admin';

/** First-login screen: a user whose password an admin set must choose their own here first. */
export const SET_PASSWORD_PATH = '/set-password';

// Screens outside the shell: never a target after login (would loop back to the form).
const AUTH_PATHS = ['/login', '/forgot-password', '/reset-password', SET_PASSWORD_PATH];

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description The logged-in user (`GET /api/auth/me`); throws `ApiError` 401 `UNAUTHENTICATED`
 * when there is no session.
 */
export function getCurrentUser(signal?: AbortSignal): Promise<CurrentUser> {
  return apiGet<CurrentUser>('/api/auth/me', undefined, signal);
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Ends the session on the server, which clears both httpOnly cookies.
 */
export function logout(): Promise<void> {
  return apiPost<void>('/api/auth/logout');
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description True when the user's role has the right. The UI only hides things with it; the
 * services check every right again.
 */
export function can(user: CurrentUser | undefined, permission: PermissionKey): boolean {
  return !!user && user.permissions.includes(permission);
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Only an internal app path is allowed after login: anything else (absolute URL,
 * `//host`, `javascript:`, backslashes, an auth screen, empty) gives `APP.homePath`.
 */
export function safeRedirectPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return APP.homePath;
  }
  // Parse against a fake origin: a path that resolves to another origin is rejected.
  const url = new URL(value, 'https://app.invalid');
  if (url.origin !== 'https://app.invalid') return APP.homePath;
  if (AUTH_PATHS.includes(url.pathname)) return APP.homePath;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Login URL that brings the user back to `path` afterwards, e.g.
 * `/login?redirectTo=%2Ftickets%3Fpage%3D2`; no `redirectTo` for the home page.
 */
export function loginHref(path: string): string {
  const target = safeRedirectPath(path);
  if (target === APP.homePath) return APP.loginPath;
  return `${APP.loginPath}?redirectTo=${encodeURIComponent(target)}`;
}
