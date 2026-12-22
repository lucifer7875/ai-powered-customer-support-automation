# Tickets

Updated: 2026-12-21

## Overview
Customer support tickets under `/api/tickets`: create (which starts the AI pipeline in the background), list
(filters, search, sort, paging), get with the AI run, draft reply and sources, live run status for polling, the
human review actions (approve, reject, resolve) and delete. Every endpoint needs a login and a right (BE-023).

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

**AI run (BE-009)**: `POST /api/tickets` saves the ticket, creates an `ai_runs` row (`QUEUED`) with three
`agent_steps` (`PENDING`), schedules `runner.run_pipeline(run_id)` as a FastAPI background task and returns 201
at once. The job opens its own DB session and runs `TicketFlow` (see `features/ai-pipeline.md`):

```mermaid
stateDiagram-v2
  [*] --> QUEUED: POST /api/tickets
  QUEUED --> RUNNING: job starts
  RUNNING --> DONE: drafted (ticket AI_DRAFTED + reply) or escalated (ticket ESCALATED)
  RUNNING --> FAILED: step failed or crash (ticket stays NEW, error_message)
  QUEUED --> FAILED: server restart
  RUNNING --> FAILED: server restart
```
- Each step change from the Flow's `on_step` is committed at once (state, timestamps, output JSON on DONE /
  FAILED), so the status endpoint shows live progress.
- The classification is saved whenever the classifier finished, even if a later step failed.
- At startup, runs still `QUEUED` or `RUNNING` are marked `FAILED` ("Stopped by a server restart"): background
  tasks live in memory and are lost on restart.
- `error_message` holds the failing agent and the error type only, never the exception text (it could quote the
  ticket).

**Review (BE-011)**: the transition table lives only in `app/services/ticket_status.py`:

| Action | Allowed from | Ticket after | Reply |
| --- | --- | --- | --- |
| approve `{body?}` | `AI_DRAFTED` | `APPROVED` | `final_body` = body or draft; `edited` = body differs from the draft (spaces ignored) |
| reject `{reason}` | `AI_DRAFTED` | `REJECTED` | `reject_reason` stored |
| resolve | `APPROVED`, `REJECTED`, `ESCALATED` | `RESOLVED` | - |

Anything else is 409 `INVALID_STATUS_TRANSITION`. Actions lock the ticket row (`SELECT ... FOR UPDATE`), so two
reviewers cannot act on the same ticket at once.
- Login: `app/core/auth.py` checks the `access_token` cookie with the auth service's public key (RS256, issuer,
  expiry). The whole `/api` router needs a login; each route adds `require_permission("tickets.<right>")`.
  Permissions come from the token, so there is no call to the auth service per request.

## API
| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| POST | `/api/tickets` (`tickets.create`) | 201 `TicketDetailOut` (run `QUEUED`) | 422 `VALIDATION_ERROR` |
| GET | `/api/tickets` (`tickets.view`) | 200 `Page[TicketListItemOut]` | 422 `VALIDATION_ERROR` |
| GET | `/api/tickets/{ticket_id}` (`tickets.view`) | 200 `TicketDetailOut` | 404 `NOT_FOUND`, 422 |
| GET | `/api/tickets/{ticket_id}/status` (`tickets.view`) | 200 `TicketStatusOut` | 404, 422 |
| POST | `/api/tickets/{ticket_id}/approve` (`tickets.review`) | 200 `TicketDetailOut` | 404, 409, 422 |
| POST | `/api/tickets/{ticket_id}/reject` (`tickets.review`) | 200 `TicketDetailOut` | 404, 409, 422 (`field_errors.reason`) |
| POST | `/api/tickets/{ticket_id}/resolve` (`tickets.review`) | 200 `TicketDetailOut` | 404, 409 |
| POST | `/api/tickets/{ticket_id}/rerun` (`tickets.review`) | 202 `TicketDetailOut` (new run `QUEUED`) | 404, 409 `RERUN_NOT_ALLOWED` |
| DELETE | `/api/tickets/{ticket_id}` (`tickets.delete`) | 204, no body | 404 `NOT_FOUND`, 422 |

All also: 401 `UNAUTHENTICATED` (no / bad cookie), 403 `FORBIDDEN` (no right), 503 (public key unreadable),
413 `PAYLOAD_TOO_LARGE` (body above `MAX_REQUEST_BODY_BYTES`, checked from `Content-Length` before reading) and
411 `LENGTH_REQUIRED` (streamed body without `Content-Length`).

**Rerun** (BE-014): only when the latest run is `FAILED` (the ticket row is locked, so two clicks start one run);
otherwise 409 `RERUN_NOT_ALLOWED`. The new run is processed exactly like the one started by create. List items
and the detail carry `latest_run_status` (null when the AI never ran), so the list can flag failed runs.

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
- `TicketDetailOut`: `TicketOut` + `latest_run {id, status, escalated, duration_ms, error_message}`,
  `reply {id, draft_body, final_body, edited, review_action, reject_reason, reviewed_at}` (latest, or null) and
  `sources [{id, title, score, deleted}]` (the cited articles; `score` from the searcher step; a deleted article
  keeps its id with `title: null, deleted: true`).
- `TicketStatusOut`: `{ticket_status, run {id, status, started_at, finished_at, duration_ms, error_message} | null,
  steps [{agent, state, started_at, finished_at}]}`; steps always `CLASSIFIER`, `KB_SEARCHER`, `REPLY_WRITER`, no
  outputs (cheap enough to poll every 2-3 s).
- Review bodies: approve `{body?: 1-5000 chars, not blank}`, reject `{reason: 5-500 chars}`; extra fields 422.
- `Page`: `{items, total, page, page_size}`. Errors: `{code, message, field_errors, request_id}`.
- `ticket_id` must be 1 to 2147483647 (PostgreSQL `INTEGER`), else 422.

## Usage
Log in first (`curl -c jar ... localhost:8001/api/auth/login`, see `features/auth.md`), then send the cookie:
```bash
curl -b jar -X POST localhost:8000/api/tickets -H 'content-type: application/json' \
  -d '{"customer_name":"Asha Rao","customer_email":"asha@example.com","subject":"Cannot log in","body":"Reset did not help."}'
curl -b jar 'localhost:8000/api/tickets?priority=HIGH&sort=priority&order=desc&page_size=10'
curl -b jar localhost:8000/api/tickets/1/status          # poll until run.status is DONE or FAILED
curl -b jar localhost:8000/api/tickets/1                 # classification, draft, sources
curl -b jar -X POST localhost:8000/api/tickets/1/approve -H 'content-type: application/json' -d '{"body":"Edited reply"}'
curl -b jar -X POST localhost:8000/api/tickets/1/reject -H 'content-type: application/json' -d '{"reason":"Wrong policy"}'
curl -b jar -X POST localhost:8000/api/tickets/1/resolve
curl -b jar -X DELETE localhost:8000/api/tickets/1
```

## Configuration
Uses `DATABASE_URL`; page size limits live in `ticket-service/app/utils/pagination.py`. Login check:
`JWT_PUBLIC_KEY_PATH` (default `../auth-service/secrets/jwt_public.pem`, Compose `/keys/jwt_public.pem` from the
read-only `jwt_keys` volume) and `JWT_ISSUER` (default `support-auth`).

## Files (in `backend/ticket-service/`)
- `app/api/routes/tickets.py`: endpoints and their rights
- `app/core/auth.py`, `app/api/deps.py` (`CurrentUser`, `require_permission`), `app/api/router.py`: login check
- `app/services/ticket_service.py`: create, list, get, delete; detail (`build_detail`), status, approve / reject /
  resolve; sort allowlist and ranks
- `app/services/runner.py`: `start_run`, `run_pipeline` (background job), `fail_stale_runs` (startup)
- `app/services/ticket_status.py`: review transition table
- `app/schemas/ticket.py`: `TicketCreate`, `TicketListQuery`, `TicketSort`, `TicketListItemOut`, `TicketOut`,
  `TicketDetailOut`, `TicketStatusOut`, `ApproveRequest`, `RejectRequest`
- `app/models/ticket.py`, `app/models/enums.py`, `app/db/types.py`: table, enums, column helpers
- `alembic/versions/20261214_1441_075231f692b1_*.py`: creates the table and its indexes
- `data/sample_tickets.json`: 20 labelled sample tickets (used by tests now, by the AI accuracy check later)
- `tests/api/test_tickets.py`: API tests; `tests/api/test_permissions.py`, `tests/core/test_auth.py`: login
- `tests/api/test_ticket_pipeline.py`, `tests/services/test_runner.py`, `tests/services/test_ticket_status.py`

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
The background runner uses the test DB and a fake Flow (conftest), so no test calls an LLM; `TestClient` finishes
background tasks before `post()` returns. Pipeline tests cover drafted, escalated, failed and crashed runs, step
rows, restart cleanup, sources (with a deleted article), status order, every review rule and each status x action
pair.

## Limitations
- Background tasks run in the API process (thread pool): a restart loses queued runs (they are marked FAILED at
  startup) and can be started again with `/rerun`. No SSE stream: the UI polls `/status`.
- No update endpoint for the customer fields; status changes only through the review actions.
- No reviewer id is stored on the reply.
- Search is a simple `ILIKE` on subject and body (no full-text index).
- A deactivated user or changed role counts here only when the token expires (max 15 min); no per-ticket owner.

## Changelog
- 2026-12-14: Ticket model and CRUD endpoints added (BE-004, commits `0d5efbf`, `5f6700e`).
- 2026-12-14: Login and rights required on every endpoint (BE-023, Phase 4).
- 2026-12-21: AI run on create, detail with run / reply / sources, status endpoint, review actions (BE-009, BE-010, BE-011, Phase 8).
- 2026-12-22: Rerun after a failed run, `latest_run_status` on list and detail, request body limits (BE-014, Phase 11).
