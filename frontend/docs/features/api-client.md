# API client

Updated: 2026-12-14

## Overview

One way to call the backend: `apiGet`, `apiPost`, `apiPut`, `apiDelete` in `app/shared/lib/api.ts`. Every failed
response becomes an `ApiError` with the server's `code`, `message`, `field_errors` and `request_id`. Response types
live in `app/shared/lib/api-types.ts`. A page whose loader throws shows the error inside the app shell with
"Try again" (`RouteErrorBoundary`).

## Why

FE-003 asks for a typed client so data screens (FE-004 onwards) do not each write `fetch`, JSON parsing and error
mapping. The backend always answers errors as `{ code, message, field_errors, request_id }`, so one mapping covers
every screen, and screens branch on `code`, never on message text.

## How it works

```mermaid
flowchart LR
  L[route clientLoader / action] --> A[apiGet / apiPost / apiPut / apiDelete]
  A -->|fetch API_URL + path| S[(FastAPI /api)]
  S -->|2xx JSON or 204| L
  S -->|non-2xx| E[ApiError]
  S -->|401, not a login call| R[POST /api/auth/refresh once]
  R -->|renewed| A
  R -->|failed| E
  E --> B[RouteErrorBoundary in _admin shell]
  E --> P[parseError / applyFieldErrors / toastError]
```

- URL: `API_URL + path`, plus query params; `undefined`, `null` and `''` params are left out so the server
  uses its defaults.
- Every request sends `credentials: 'include'` and `Accept: application/json`; a body is sent as JSON.
- `204 No Content` resolves to `undefined` (no JSON read).
- Errors: `message` from the body, else the HTTP status text, else `errorMessages.generic`; `code` from the body,
  else `HTTP_<status>` (non-JSON error page); `request_id` from the body, else the `X-Request-ID` header.
- No connection: `fetch` rejects with a `TypeError`, which `parseError` reports as code `NETWORK`.
- Session refresh (FE-016): a 401 calls `refreshSession()` (`POST /api/auth/refresh`) and, when it
  succeeds, sends the request once more. Parallel 401s share one refresh call. `/api/auth/login`,
  `/api/auth/refresh` and `/api/auth/logout` never trigger a refresh (their 401 is the answer).

## Usage

```ts
import { apiGet, apiPost } from '~/shared/lib/api';
import type { Page, TicketCreateInput, TicketDetail, TicketListItem } from '~/shared/lib/api-types';

export async function clientLoader({ request }: { request: Request }) {
  const { searchParams } = new URL(request.url);
  return apiGet<Page<TicketListItem>>(
    '/api/tickets',
    Object.fromEntries(searchParams),
    request.signal,
  );
}

const ticket = await apiPost<TicketDetail>('/api/tickets', input satisfies TicketCreateInput);
```

- Pass the route `request.signal` so a cancelled navigation aborts the call.
- Forms: `catch (error) { const parsed = parseError(error); applyFieldErrors(parsed.fieldErrors, setError, fields); }`.
- One-off actions: `toastError(error)` (message + request id).

## Configuration

`VITE_API_URL` (public, in `frontend/.env` or the Compose `environment`). Keep it **empty**: the app then calls
its own origin and the Vite proxy (`vite.config.ts`) sends `/api/auth`, `/api/users`, `/api/roles`,
`/api/permissions` to the auth service (`AUTH_API_PROXY`, default `http://localhost:8001`) and every other `/api`
path to the ticket service (`TICKET_API_PROXY`, default `http://localhost:8000`). One origin keeps the login
cookies first-party. Read only in `app/shared/lib/api.ts`.

## API / Interfaces

| Export               | Signature                                               | Notes                                                  |
| -------------------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `API_URL`            | `string`                                                | trailing `/` removed; `upload.ts` imports it from here |
| `apiGet<T>`          | `(path, params?, signal?) => Promise<T>`                | `params`: `QueryParams`                                |
| `apiPost<T>`         | `(path, body?, signal?) => Promise<T>`                  | body optional (`/resolve` has none)                    |
| `apiPut<T>`          | `(path, body, signal?) => Promise<T>`                   |                                                        |
| `apiDelete`          | `(path, signal?) => Promise<void>`                      | resolves on 204                                        |
| `refreshSession`     | `() => Promise<boolean>`                                | single-flight `POST /api/auth/refresh`                 |
| `QueryParams`        | `Record<string, string \| number \| null \| undefined>` |                                                        |
| `RouteErrorBoundary` | component                                               | `app/shared/components/route-error-boundary.tsx`       |

Types in `api-types.ts`: enums (`TicketStatus`, `TicketCategory`, `TicketPriority`, `Sentiment`, `RunStatus`,
`AgentName`, `StepState`), `Page<T>`, `ApiErrorBody`, `SortOrder`, `TicketCreateInput`, `TicketListParams`,
`TicketListItem`, `TicketDetail`, `AnalyticsSummary`, `CurrentUser`, `PermissionKey`, the auth inputs
(`LoginInput`, `ForgotPasswordInput`, `ResetPasswordInput`, `ChangePasswordInput`) and `MessageResponse`. Keys are
snake_case like the JSON; a shape is added when its endpoint exists.

**Error view** (`_admin.tsx` `ErrorBoundary` renders `RouteErrorBoundary` inside the shell):

| Error                                    | Shows                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| route 404 or `ApiError` code `NOT_FOUND` | "Page not found", home link, no retry                                                       |
| `ApiError` code `UNAUTHENTICATED`        | redirect to `/login?redirectTo=<page>` (refresh already failed)                             |
| `ApiError` code `FORBIDDEN`              | "No access" screen                                                                          |
| anything else                            | "Couldn't load this page", message + `(Request ID: ...)`, "Try again" (revalidates loaders) |

## Files

- `app/shared/lib/api.ts`, `app/shared/lib/api-types.ts`, `app/shared/lib/errors.ts` (`ApiError`, `parseError`)
- `app/shared/components/route-error-boundary.tsx`, `app/shared/components/status-screen.tsx` (`onRetry`)
- `app/routes/_admin.tsx` (`ErrorBoundary`)
- Rules: `.claude/skills/code-guidelines/project-specific/templates/api-contract.md`

## Security

- Auth by httpOnly cookie only (`credentials: 'include'`); never an `Authorization` header from JS-stored tokens.
- `VITE_API_URL` is public: never put a secret in a `VITE_*` value.
- Users see the server message and request id only; no stack traces or raw error objects.
- Backend CORS allows credentials only for listed origins (`CORS_ORIGINS`, never `*`).

## Testing

- `app/shared/lib/api.test.ts` (MSW): query building, JSON body, server error → `ApiError` fields, non-JSON error →
  `HTTP_<status>`, network failure → `NETWORK`, PUT, 204 and 404 on delete; refresh once + retry, give up when
  the refresh fails, one shared refresh for parallel 401s, no refresh for the login's own 401.
- `app/routes/_admin.test.tsx`: failed loader shows the error in the shell and "Try again" reloads it;
  `NOT_FOUND` shows "not found" without retry.

## Limitations

- No automatic retry (besides the one after a session refresh) or timeout; `fetch` waits as long as the browser allows.
- No response validation at runtime: types trust the server contract.
- `upload.ts` still posts to `/api/v1/uploads`, which the backend does not serve (unused by any screen).

## Changelog

- 2026-12-14: API client, API types and shell error view added (FE-003).
- 2026-12-14: session refresh-and-retry, Vite proxy, auth and analytics types, 401 / 403 error views (FE-016).
