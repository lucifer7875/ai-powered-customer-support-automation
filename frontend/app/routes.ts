import type { RouteConfig } from '@react-router/dev/routes';
import { flatRoutes } from '@react-router/fs-routes';

/** File-based routing: every file in `app/routes/` is a route; `_admin.*` = pages inside the sidebar shell. */
export default flatRoutes({ ignoredRouteFiles: ['**/*.test.*'] }) satisfies RouteConfig;
