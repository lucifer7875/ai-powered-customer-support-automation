# Tickets

Updated: 2026-12-14

## Overview
Customer support tickets: create, list (filters, search, sort, paging), get and delete under `/api/tickets`.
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

## API
| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| POST | `/api/tickets` | 201 `TicketOut` | 422 `VALIDATION_ERROR` |
| GET | `/api/tickets` | 200 `Page[TicketListItemOut]` | 422 `VALIDATION_ERROR` |
| GET | `/api/tickets/{ticket_id}` | 200 `TicketOut` | 404 `NOT_FOUND`, 422 |
| DELETE | `/api/tickets/{ticket_id}` | 204, no body | 404 `NOT_FOUND`, 422 |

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
```bash
curl -X POST localhost:8000/api/tickets -H 'content-type: application/json' \
  -d '{"customer_name":"Asha Rao","customer_email":"asha@example.com","subject":"Cannot log in","body":"Reset did not help."}'
curl 'localhost:8000/api/tickets?priority=HIGH&sort=priority&order=desc&page_size=10'
curl -X DELETE localhost:8000/api/tickets/1
```

## Configuration
No ticket-specific env vars. Uses `DATABASE_URL`; page size limits live in `ticket-service/app/utils/pagination.py`.

## Files (in `backend/ticket-service/`)
- `app/api/routes/tickets.py`: endpoints
- `app/services/ticket_service.py`: create, list, get, delete; sort allowlist and ranks
- `app/schemas/ticket.py`: `TicketCreate`, `TicketListQuery`, `TicketSort`, `TicketListItemOut`, `TicketOut`
- `app/models/ticket.py`, `app/models/enums.py`, `app/db/types.py`: table, enums, column helpers
- `alembic/versions/20261214_1441_075231f692b1_*.py`: creates the table and its indexes
- `data/sample_tickets.json`: 20 labelled sample tickets (used by tests now, by the AI accuracy check later)
- `tests/api/test_tickets.py`: API tests

## Security
- Request bodies use `extra="forbid"`: clients cannot set `status` or AI fields.
- `sort` is an allowlist enum, never a raw column name.
- `q` uses `icontains(..., autoescape=True)` (`ILIKE ... ESCAPE '/'` on PostgreSQL): `%` and `_` match
  literally, and the value is a bound parameter (no SQL injection).
- Customer name and email are PII: never log them.
- TODO: no authentication yet (POC); every endpoint is public on the local stack.

## Testing
`pytest tests/api/test_tickets.py` (SQLite in memory with foreign keys on, so cascades are tested). Covers create +
DB state, every sample ticket, 422 `field_errors`, rejected extra fields, filters, search with `%`, `_` and
`' OR 1=1 --`, priority rank sort, default order, paging limits, 404, bad ids and cascade delete.

## Limitations
- Creating a ticket does not start the AI yet (BE-009).
- No update endpoint; status changes come with the review actions (BE-011).
- Search is a simple `ILIKE` on subject and body (no full-text index).

## Changelog
- 2026-12-14: Ticket model and CRUD endpoints added (BE-004, commits `0d5efbf`, `5f6700e`).
