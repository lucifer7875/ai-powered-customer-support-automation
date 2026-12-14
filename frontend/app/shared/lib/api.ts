import { errorMessages } from '~/shared/constants/messages';
import type { ApiErrorBody } from '~/shared/lib/api-types';
import { ApiError } from '~/shared/lib/errors';

/** REST base: `VITE_API_URL` (e.g. `http://localhost:8000`), else the app's own origin. */
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/** Query string values; empty ones (`undefined`, `null`, `''`) are left out of the URL. */
export type QueryParams = Record<string, string | number | null | undefined>;

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface RequestOptions {
  params?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
}

function buildUrl(path: string, params?: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    // Skip empty filters so the server applies its own defaults.
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${API_URL}${path}?${query}` : `${API_URL}${path}`;
}

async function readErrorBody(response: Response): Promise<Partial<ApiErrorBody>> {
  try {
    return (await response.json()) as Partial<ApiErrorBody>;
  } catch {
    // Non-JSON error page (proxy, crash): keep the HTTP status fallbacks below.
    return {};
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = await readErrorBody(response);
  return new ApiError(
    body.message || response.statusText || errorMessages.generic,
    body.code || `HTTP_${response.status}`,
    body.field_errors ?? {},
    body.request_id ?? response.headers.get('X-Request-ID') ?? undefined,
  );
}

// Session calls themselves: a 401 here means "wrong password" or "no session", never "refresh and retry".
const NO_REFRESH_PATHS = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'];

// The refresh call in flight, so parallel 401s share ONE refresh (the server rotates the refresh
// token, so a second call with the old cookie would look like token theft). Holds no token.
let refreshInFlight: Promise<boolean> | null = null;

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Asks the auth service for a new access token (httpOnly refresh cookie); true when the
 * session was renewed. Only one refresh runs at a time.
 */
export function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

function send(method: Method, path: string, options: RequestOptions): Promise<Response> {
  const hasBody = options.body !== undefined;
  return fetch(buildUrl(path, options.params), {
    method,
    // Auth is httpOnly cookies only; never an Authorization header built from JS-stored tokens.
    credentials: 'include',
    headers: hasBody
      ? { Accept: 'application/json', 'Content-Type': 'application/json' }
      : { Accept: 'application/json' },
    body: hasBody ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });
}

async function request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
  let response = await send(method, path, options);

  // Expired access token: renew the session once, then repeat the same request once.
  if (response.status === 401 && !NO_REFRESH_PATHS.includes(path)) {
    const renewed = await refreshSession();
    if (renewed) response = await send(method, path, options);
  }

  if (!response.ok) throw await toApiError(response);
  // 204 No Content (delete) has no JSON to read.
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description GET `path` (e.g. `/api/tickets`) with optional query params; throws `ApiError` on a non-2xx response.
 * Pass the route `request.signal` so a cancelled navigation aborts the call. Every call renews an
 * expired session once (`refreshSession`) and retries before giving up with 401.
 */
export function apiGet<T>(path: string, params?: QueryParams, signal?: AbortSignal): Promise<T> {
  return request<T>('GET', path, { params, signal });
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description POST a JSON body (optional, e.g. `/resolve` has none); throws `ApiError` on a non-2xx response.
 */
export function apiPost<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>('POST', path, { body, signal });
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description PUT a JSON body; throws `ApiError` on a non-2xx response.
 */
export function apiPut<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>('PUT', path, { body, signal });
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description DELETE `path`; resolves on 204, throws `ApiError` on a non-2xx response.
 */
export function apiDelete(path: string, signal?: AbortSignal): Promise<void> {
  return request<void>('DELETE', path, { signal });
}
