import { FileQuestion, ServerCrash, ShieldX } from 'lucide-react';
import {
  isRouteErrorResponse,
  Navigate,
  useLocation,
  useRevalidator,
  useRouteError,
} from 'react-router';

import { StatusScreen } from '~/shared/components/status-screen';
import { errorMessages } from '~/shared/constants/messages';
import { loginHref } from '~/shared/lib/auth';
import { parseError } from '~/shared/lib/errors';

function isNotFound(error: unknown): boolean {
  if (isRouteErrorResponse(error)) return error.status === 404;
  return parseError(error).code === 'NOT_FOUND';
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Error view for a failed route (loader or render) inside the app shell: session
 * gone (401) goes to login and back; 403 shows "No access"; "not found" for 404 / `NOT_FOUND`;
 * otherwise the server message, request id and a "Try again" button that re-runs the loaders.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const { revalidate } = useRevalidator();
  const location = useLocation();
  const { code } = parseError(error);

  if (code === 'UNAUTHENTICATED') {
    return <Navigate to={loginHref(location.pathname + location.search)} replace />;
  }
  if (code === 'FORBIDDEN') return <NoAccess />;

  if (isNotFound(error)) {
    return (
      <StatusScreen
        icon={FileQuestion}
        title={errorMessages.notFound('Page')}
        description="This page or item doesn't exist, or it was deleted."
      />
    );
  }

  const { message, requestId } = parseError(error);
  return (
    <StatusScreen
      icon={ServerCrash}
      title={errorMessages.couldNotLoad('this page')}
      description={requestId ? `${message} (Request ID: ${requestId})` : message}
      onRetry={() => void revalidate()}
    />
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description "No access" view for a page the user's role may not open (route `handle.permission`
 * or a 403 from the API).
 */
export function NoAccess() {
  return (
    <StatusScreen
      icon={ShieldX}
      title="No access"
      description="Your role doesn't include this page. Ask an admin if you need it."
    />
  );
}
