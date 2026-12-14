import { useRouteLoaderData } from 'react-router';

import type { CurrentUser, PermissionKey } from '~/shared/lib/api-types';
import { ADMIN_ROUTE_ID, can } from '~/shared/lib/auth';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description The logged-in user (loaded once by the sidebar shell) and `can("<module>.<right>")`
 * to hide nav items, pages and buttons. `user` is undefined outside the shell.
 */
export function useAuth() {
  const user = useRouteLoaderData(ADMIN_ROUTE_ID) as CurrentUser | undefined;
  return {
    user,
    can: (permission: PermissionKey) => can(user, permission),
  };
}
