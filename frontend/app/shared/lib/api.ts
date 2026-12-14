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

async function request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
  const hasBody = options.body !== undefined;
  const response = await fetch(buildUrl(path, options.params), {
    method,
    // Cookie auth only (none yet); never an Authorization header built from JS-stored tokens.
    credentials: 'include',
    headers: hasBody
      ? { Accept: 'application/json', 'Content-Type': 'application/json' }
      : { Accept: 'application/json' },
    body: hasBody ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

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
 * Pass the route `request.signal` so a cancelled navigation aborts the call.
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
