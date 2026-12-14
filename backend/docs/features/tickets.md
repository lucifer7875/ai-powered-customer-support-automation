# Tickets

Updated: 2026-12-14

## Overview
Customer support tickets: create, list (filters, search, sort, paging), get and delete under `/api/tickets`.
Every endpoint needs a login and a right from the auth service's token (BE-023).
A ticket holds the customer message, its lifecycle status and the AI classification (empty until the AI run
fills it in, from BE-009).

## Why
Every later feature (AI runs, replies, review actions, dashboard) hangs off a ticket. BE-004 gives the web form and
the ticket list a stable API and data model first (`requirement/template/BE-004-database-and-ticket-apis.md`).

## How it works
```mermaid
flowchart LR
  R[routes/tickets.py] --> S[services/ticket_service.py] --> D[(tickets)]
  D -- ON DELETE CASCADE --> A[(ai_runs)] --> G[(agent_steps)]
  D -- ON DELETE CASCADE --> P[(replies)]
```
- Routes only validate and call the service; the service builds the query and commits.
- New tickets get status `NEW`; `category`, `priority`, `sentiment`, `confidence` and `classification_reasoning`
  stay `null` until the AI run sets them.
- Enums are stored as `VARCHAR(20)` (no PostgreSQL ENUM type), so a new value needs no type migration.
- Priority and status sort by a rank (`case(...)`), not by the text: `LOW < MEDIUM < HIGH < URGENT`;
  unclassified (null) ranks lowest. `id` is a tie-breaker, so pages stay stable.
- Delete removes the ticket; the database cascades to its runs, agent steps and replies.
- Login: `app/core/auth.py` checks the `access_token` cookie with the auth service's public key (RS256, issuer,
  expiry). The whole `/api` router needs a login; each route adds `require_permission("tickets.<right>")`.
  Permissions come from the token, so there is no call to the auth service per request.

## API
| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| POST | `/api/tickets` (`tickets.create`) | 201 `TicketOut` | 422 `VALIDATION_ERROR` |
| GET | `/api/tickets` (`tickets.view`) | 200 `Page[TicketListItemOut]` | 422 `VALIDATION_ERROR` |
| GET | `/api/tickets/{ticket_id}` (`tickets.view`) | 200 `TicketOut` | 404 `NOT_FOUND`, 422 |
| DELETE | `/api/tickets/{ticket_id}` (`tickets.delete`) | 204, no body | 404 `NOT_FOUND`, 422 |

All also: 401 `UNAUTHENTICATED` (no / bad cookie), 403 `FORBIDDEN` (no right), 503 (public key unreadable).

**Create body** (`TicketCreate`, unknown fields such as `status` are rejected, spaces trimmed)

| Field | Rule |
| --- | --- |
| `customer_name` | 1-120 chars |
| `customer_email` | valid email, max 254 |
| `subject` | 3-200 chars |
| `body` | 10-5000 chars |

**List query params**

| Param | Values | Default |
| --- | --- | --- |
| `status` | `NEW`, `AI_DRAFTED`, `ESCALATED`, `APPROVED`, `REJECTED`, `RESOLVED` | - |
| `category` | `BILLING`, `TECHNICAL`, `ACCOUNT`, `GENERAL` | - |
| `priority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` | - |
| `q` | text in subject or body, case-insensitive, max 200 | - |
| `sort` | `created_at`, `priority`, `status` | `created_at` |
| `order` | `asc`, `desc` | `desc` |
| `page` / `page_size` | `page >= 1`, `page_size` 1-100 | 1 / 20 |

**Responses**
- `TicketListItemOut`: `id`, `customer_name`, `customer_email`, `subject`, `status`, `category`, `priority`,
  `created_at`.
- `TicketOut`: list fields + `body`, `sentiment`, `confidence`, `classification_reasoning`, `updated_at`.
- `Page`: `{items, total, page, page_size}`. Errors: `{code, message, field_errors, request_id}`.
- `ticket_id` must be 1 to 2147483647 (PostgreSQL `INTEGER`), else 422.

## Usage
Log in first (`curl -c jar ... localhost:8001/api/auth/login`, see `features/auth.md`), then send the cookie:
```bash
curl -b jar -X POST localhost:8000/api/tickets -H 'content-type: application/json' \
  -d '{"customer_name":"Asha Rao","customer_email":"asha@example.com","subject":"Cannot log in","body":"Reset did not help."}'
curl -b jar 'localhost:8000/api/tickets?priority=HIGH&sort=priority&order=desc&page_size=10'
curl -b jar -X DELETE localhost:8000/api/tickets/1
```

## Configuration
Uses `DATABASE_URL`; page size limits live in `ticket-service/app/utils/pagination.py`. Login check:
`JWT_PUBLIC_KEY_PATH` (default `../auth-service/secrets/jwt_public.pem`, Compose `/keys/jwt_public.pem` from the
read-only `jwt_keys` volume) and `JWT_ISSUER` (default `support-auth`).

## Files (in `backend/ticket-service/`)
- `app/api/routes/tickets.py`: endpoints and their rights
- `app/core/auth.py`, `app/api/deps.py` (`CurrentUser`, `require_permission`), `app/api/router.py`: login check
- `app/services/ticket_service.py`: create, list, get, delete; sort allowlist and ranks
- `app/schemas/ticket.py`: `TicketCreate`, `TicketListQuery`, `TicketSort`, `TicketListItemOut`, `TicketOut`
- `app/models/ticket.py`, `app/models/enums.py`, `app/db/types.py`: table, enums, column helpers
- `alembic/versions/20261214_1441_075231f692b1_*.py`: creates the table and its indexes
- `data/sample_tickets.json`: 20 labelled sample tickets (used by tests now, by the AI accuracy check later)
- `tests/api/test_tickets.py`: API tests; `tests/api/test_permissions.py`, `tests/core/test_auth.py`: login

## Security
- Request bodies use `extra="forbid"`: clients cannot set `status` or AI fields.
- `sort` is an allowlist enum, never a raw column name.
- `q` uses `icontains(..., autoescape=True)` (`ILIKE ... ESCAPE '/'` on PostgreSQL): `%` and `_` match
  literally, and the value is a bound parameter (no SQL injection).
- Customer name and email are PII: never log them.
- Only RS256 tokens signed by the auth service's key are accepted (`none`, other keys, tampered or expired
  tokens, wrong issuer or claim types -> 401). The ticket service never holds the private key.
- `/health` is the only public endpoint. `tests/api/test_permissions.py` fails when an `/api` route has no
  row in its permission table, so new endpoints get 401 / 403 tests.

## Testing
`pytest tests/api/test_tickets.py` (SQLite in memory with foreign keys on, so cascades are tested). Covers create +
DB state, every sample ticket, 422 `field_errors`, rejected extra fields, filters, search with `%`, `_` and
`' OR 1=1 --`, priority rank sort, default order, paging limits, 404, bad ids and cascade delete. `client` is
logged in with every right (test key pair); login tests cover 401 / 403 / allowed per endpoint and bad tokens.

## Limitations
- Creating a ticket does not start the AI yet (BE-009).
- No update endpoint; status changes come with the review actions (BE-011).
- Search is a simple `ILIKE` on subject and body (no full-text index).
- A deactivated user or changed role counts here only when the token expires (max 15 min); no per-ticket owner.

## Changelog
- 2026-12-14: Ticket model and CRUD endpoints added (BE-004, commits `0d5efbf`, `5f6700e`).
- 2026-12-14: Login and rights required on every endpoint (BE-023, Phase 4).
