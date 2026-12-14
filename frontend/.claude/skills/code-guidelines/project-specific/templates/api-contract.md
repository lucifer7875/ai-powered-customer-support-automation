# API contract (frontend view)

Source of truth: `backend/requirement/requirement.md` §6 and Swagger at `http://localhost:8000/docs` (tickets)
and `http://localhost:8001/docs` (auth, users, roles).
Contract changes start in the backend; update this file in the same change. Missing endpoint: stop and raise it.

## Base URL

- Every call goes through `apiGet` / `apiPost` / `apiPut` / `apiDelete` in `app/shared/lib/api.ts`
  (`${API_URL}/api/...`, `credentials: 'include'`); no raw `fetch` in modules.
  ✅ `apiGet<Page<TicketListItem>>('/api/tickets', params, request.signal)` · ❌ `fetch(API_URL + '/api/tickets')` in a page
- Health check is outside the prefix: `GET ${API_URL}/health`.
- `app/shared/lib/upload.ts` posts to `/api/v1/uploads`: this backend has no `/api/v1` and no upload endpoint.

## Endpoints

| Method             | Path                             | Used by                                                                    | Returns                         |
| ------------------ | -------------------------------- | -------------------------------------------------------------------------- | ------------------------------- |
| POST               | `/api/tickets`                   | FE-004 create form                                                         | `TicketDetail` (201)            |
| GET                | `/api/tickets`                   | FE-004 list                                                                | `Page<TicketListItem>`          |
| GET                | `/api/tickets/{id}`              | FE-005 detail loader                                                       | `TicketDetail`                  |
| GET                | `/api/tickets/{id}/status`       | FE-006 tracker ([live-updates.md](live-updates.md))                        | `RunStatusResponse`             |
| POST               | `/api/tickets/{id}/approve`      | FE-007 (`{ body? }`)                                                       | `TicketDetail`                  |
| POST               | `/api/tickets/{id}/reject`       | FE-007 (`{ reason }`)                                                      | `TicketDetail`                  |
| POST               | `/api/tickets/{id}/resolve`      | FE-007                                                                     | `TicketDetail`                  |
| POST               | `/api/tickets/{id}/rerun`        | FE-010                                                                     | `TicketDetail`                  |
| GET / POST         | `/api/kb/articles`               | FE-008                                                                     | `Page<KbArticle>` / `KbArticle` |
| GET / PUT / DELETE | `/api/kb/articles/{id}`          | FE-008                                                                     | `KbArticle` / `KbArticle` / 204 |
| GET                | `/api/analytics/summary`         | FE-009                                                                     | `AnalyticsSummary`              |
| GET / POST         | `/api/users`                     | FE-017 list / create                                                       | `Page<User>` / `User` (201)     |
| PUT / DELETE       | `/api/users/{id}`                | FE-017 edit / delete                                                       | `User` / 204                    |
| POST               | `/api/users/{id}/reset-password` | FE-017 Super Admin reset (`{ password }` or `{ generate_password: true }`) | 204                             |
| GET                | `/api/roles`                     | FE-017 role picker, FE-018 list                                            | `Role[]`                        |
| GET / PUT          | `/api/roles/{id}`                | FE-018 editor (roles are never added or deleted)                           | `Role` / `Role`                 |
| GET                | `/api/permissions`               | FE-018 rights grid                                                         | `PermissionModule[]`            |

List query params: `page`, `page_size` (max 100), `sort`, `order` (`asc` / `desc`), `q`, plus filters
(`status`, `category`, `priority` for tickets; `category` for KB; `role_id`, `is_active` for users). The page URL
uses `useTableState` names (`pageSize`, `dir`); `toListParams(searchParams, filters)` (`app/shared/lib/list-params.ts`)
turns them into the API names in the loader.

Passwords set by an admin: `POST /api/users` and the reset take a typed `password` or `generate_password: true`
(exactly one). The user then has `must_change_password: true` in `/me` with empty `permissions`; the `_admin` loader
sends them to `/set-password` until they change it.

## Enums (server values, labels in `app/shared/constants/status.ts`)

| Type                      | Values                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `TicketCategory`          | `BILLING` `TECHNICAL` `ACCOUNT` `GENERAL`                                                 |
| `TicketPriority`          | `LOW` `MEDIUM` `HIGH` `URGENT`                                                            |
| `Sentiment`               | `POSITIVE` `NEUTRAL` `NEGATIVE`                                                           |
| `TicketStatus`            | `NEW` `AI_DRAFTED` `ESCALATED` `APPROVED` `REJECTED` `RESOLVED`                           |
| `RunStatus`               | `QUEUED` `RUNNING` `DONE` `FAILED`                                                        |
| `AgentName` / `StepState` | `CLASSIFIER` `KB_SEARCHER` `REPLY_WRITER` / `PENDING` `RUNNING` `DONE` `FAILED` `SKIPPED` |

## Types

- Types live in `app/shared/lib/api-types.ts` (added when the endpoint exists on the server) and mirror the JSON exactly (snake_case keys, `null` where the server sends `null`).
  No camelCase conversion layer.
  ✅ `ticket.customer_name` · ❌ `ticket.customerName` built by a mapper
- `Page<T>` = `{ items: T[]; total: number; page: number; page_size: number }`.
- Dates are UTC ISO strings: show them with `formatDateTime` / `formatRelative` (`app/shared/lib/format.ts`).
- Classification fields (`category`, `priority`, `sentiment`, `confidence`) are `null` until the AI run finishes.

## Units the UI only formats (no business math)

| Field                                               | Unit          | Show with                                       |
| --------------------------------------------------- | ------------- | ----------------------------------------------- |
| `confidence`, KB source `score`                     | ratio 0-1     | `formatPercent(value)`                          |
| `approved_without_edits_pct`, `escalation_rate_pct` | percent 0-100 | `formatPercent(value / 100)` (unit change only) |
| `avg_processing_seconds`                            | seconds       | number + "s"                                    |
| `duration_ms`                                       | milliseconds  | seconds with one decimal                        |

- Never compute a rate, average, total, `edited` flag or status transition in the UI.
  ✅ `<KpiCard value={formatPercent(summary.escalation_rate_pct / 100)} />`
  ❌ `const rate = tickets.filter((t) => t.status === 'ESCALATED').length / tickets.length;`

## Errors

Every error body: `{ code, message, field_errors, request_id }`. The API client turns it into
`new ApiError(message, code, field_errors, request_id)` (`app/shared/lib/errors.ts`).

| HTTP | `code`                                                    | UI                                                                   |
| ---- | --------------------------------------------------------- | -------------------------------------------------------------------- |
| 422  | `VALIDATION_ERROR`                                        | `applyFieldErrors` on the form, `FormAlert` for keys not on the form |
| 404  | `NOT_FOUND`                                               | `StatusScreen` / `errorMessages.notFound(thing)`                     |
| 409  | `INVALID_STATUS_TRANSITION`                               | `toastError`, then revalidate the ticket                             |
| 409  | `DUPLICATE_TITLE`                                         | error on the KB `title` field                                        |
| 502  | `EMBEDDING_FAILED`                                        | `toastError` on KB save                                              |
| 409  | `DUPLICATE_EMAIL` / `DUPLICATE_ROLE_NAME`                 | error on the user `email` / role `name` field                        |
| 409  | `LAST_SUPER_ADMIN`, `CANNOT_CHANGE_SELF`, `USER_INACTIVE` | `toastError` (users)                                                 |
| 409  | `SYSTEM_ROLE_LOCKED`                                      | `toastError` (roles)                                                 |
| 500  | `INTERNAL_ERROR`                                          | `toastError` (shows the request id)                                  |
| any  | `HTTP_<status>`                                           | `toastError`                                                         |
| none | `NETWORK` (client side, from `parseError`)                | `errorMessages.network` + retry                                      |

- Branch on `code`, never on `message` text.
  ✅ `if (parseError(error).code === 'DUPLICATE_TITLE')` · ❌ `if (error.message.includes('already'))`
- Field keys in `field_errors` match the request body keys (`customer_email`, `reason`, `title`...).
- The response header `X-Request-ID` equals `request_id`; show it only through `toastError` / `parseError`.

## Tests

- Mock every endpoint used by a test with MSW (`app/shared/test/server.ts`) using the shapes above.
- Each data screen has a fixture for success, empty list, a `VALIDATION_ERROR` or `NOT_FOUND`, and a network error.
