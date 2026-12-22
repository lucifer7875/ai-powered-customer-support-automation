# Ticket service: Support Automation API

FastAPI service for tickets, the knowledge base and the CrewAI pipeline (port 8000). One of the two backend
microservices, see [../README.md](../README.md). Requirements and tickets:
[../requirement/requirement.md](../requirement/requirement.md).

This is the boilerplate (ticket BE-003): app layout, settings, database session, migrations, error format,
request id, health check and shared helpers. Feature code (tickets, KB, agents) is added by later tickets.

## Stack

Python 3.12 · FastAPI · Pydantic v2 + pydantic-settings · SQLAlchemy 2 · psycopg 3 · Alembic · PostgreSQL + pgvector · CrewAI · Voyage AI · pytest · Ruff

## Run locally

```bash
cd backend/ticket-service
python3.12 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

cp .env.example .env            # then edit DATABASE_URL if needed
alembic upgrade head            # apply migrations (needs PostgreSQL running)
uvicorn app.main:app --reload   # http://localhost:8000
```

- Swagger UI: http://localhost:8000/docs
- Health check: http://localhost:8000/health (public)

### Login (BE-023)

Every `/api` endpoint needs the `access_token` cookie from the auth service (`../auth-service`):
401 `UNAUTHENTICATED` without a valid one, 403 `FORBIDDEN` when the role lacks the endpoint's right.
The token is checked here with the auth service's public key (no call to the auth service per request).

- Locally: start the auth service once, so it creates `../auth-service/secrets/jwt_public.pem`
  (the default `JWT_PUBLIC_KEY_PATH`).
- Try it in the browser: log in through http://localhost:8001/docs (`POST /api/auth/login`), then use
  http://localhost:8000/docs. Cookies belong to the host, not the port, so both share the login.
- curl: `curl -c jar -H 'content-type: application/json' -d '{"email":"...","password":"..."}' localhost:8001/api/auth/login`,
  then `curl -b jar localhost:8000/api/tickets`.

| Endpoint | Right |
| --- | --- |
| `POST /api/tickets` | `tickets.create` |
| `GET /api/tickets`, `GET /api/tickets/{id}` | `tickets.view` |
| `DELETE /api/tickets/{id}` | `tickets.delete` |
| `GET /api/analytics/summary` | `dashboard.view` |

New endpoints take their right from the BE-023 table; `tests/api/test_permissions.py` fails until the
new route has a row there.

Full stack with Docker (Postgres + pgvector, backend, frontend), from the repo root:

```bash
cp .env.example .env            # optional: Compose DB user, password, port
docker compose up --build       # API http://localhost:8000 · app http://localhost:5173
docker compose down             # stop (add -v to also delete the database volume)
```

- The ticket-service container runs `alembic upgrade head` before starting, and reloads when `app/` changes.
- It starts after the auth service is healthy and reads the public key from the shared `jwt_keys` volume
  (read-only).
- Compose Postgres is published on `127.0.0.1:5433` (not 5432, so it does not clash with a local Postgres).
  To run the backend outside Docker against it, use
  `DATABASE_URL=postgresql+psycopg://<POSTGRES_USER>:<POSTGRES_PASSWORD>@localhost:5433/<POSTGRES_DB>` in `.env`.
- `backend/ticket-service/.env` is optional for Compose until the AI tickets (BE-005 onwards) need API keys. Compose sets `DATABASE_URL` itself.

## Commands

| Purpose | Command |
| --- | --- |
| Run tests | `pytest` |
| Lint | `ruff check .` |
| Format | `ruff format .` |
| New migration | `alembic revision --autogenerate -m "create tickets table"` |
| Apply migrations | `alembic upgrade head` |
| Undo last migration | `alembic downgrade -1` |
| Seed knowledge base | `python -m app.scripts.seed_kb` (needs `VOYAGE_API_KEY`; upserts by title) · `--if-empty` seeds only an empty KB (Docker runs this on start) |
| Demo tickets | `python -m app.scripts.seed_demo_tickets` (15 varied tickets from `data/demo_tickets.json`, each run through the real AI; `--no-ai` only creates them; no customer email is sent; existing ones are skipped) |
| Accuracy report | `python -m app.scripts.accuracy_report` (needs `LLM_API_KEY`, `VOYAGE_API_KEY` and a seeded KB; writes the results into `docs/test-report.md`) |
| Agents on samples | `python -m app.scripts.classify_samples` · `draft_samples` · `run_flow_samples` (need `LLM_API_KEY`) |

Tests use an in-memory SQLite database, so they run without PostgreSQL.

## Folder structure

```
backend/ticket-service/
├── app/
│   ├── main.py              # create_app(): middleware, error handlers, routers
│   ├── core/
│   │   ├── config.py        # Settings from .env (use `settings`)
│   │   ├── logging.py       # setup_logging()
│   │   ├── exceptions.py    # AppError, NotFoundError, ConflictError, ...
│   │   ├── error_handlers.py# every error -> {code, message, field_errors, request_id}
│   │   └── middleware.py    # X-Request-ID + access log
│   ├── db/
│   │   ├── base.py          # Base model + TimestampMixin
│   │   └── session.py       # engine, SessionLocal, get_db
│   ├── api/
│   │   ├── deps.py          # DbSession, Pagination (shared dependencies)
│   │   ├── router.py        # api_router (/api prefix): include feature routers here
│   │   └── routes/          # one file per feature (tickets, analytics, kb, health)
│   ├── models/              # SQLAlchemy models (import each one in models/__init__.py)
│   ├── schemas/             # Pydantic request / response models (common.py: Page, ErrorResponse)
│   ├── services/            # business logic, one module per feature
│   ├── agents/              # CrewAI agents, prompts (config/*.yaml), tool and TicketFlow
│   ├── scripts/             # seed_kb, seed_demo_tickets, accuracy_report and sample runners (python -m app.scripts.<name>)
│   └── utils/               # shared helpers (see below)
├── alembic/                 # migrations (versions/)
├── tests/                   # pytest, mirrors app/ structure
├── pyproject.toml           # dependencies, pytest and Ruff config
├── Dockerfile
└── .env.example
```

## Shared helpers (use these, do not rewrite them)

| Need | Use |
| --- | --- |
| DB session in a route | `db: DbSession` from `app.api.deps` |
| Page / page_size query params | `pagination: Pagination` from `app.api.deps` |
| Paged list response | `paginate(db, stmt, pagination)` + `response_model=Page[ItemOut]` |
| Load by id or 404 | `get_or_404(db, Model, id)` from `app.utils.db` |
| Return an error | `raise NotFoundError(...)`, `ConflictError(..., code="DUPLICATE_TITLE", field_errors={...})` |
| Current request id | `get_request_id(request)` from `app.utils.request` |
| Response schema from a model | inherit `BaseSchema` from `app.schemas.common` |

## Adding a feature (example: tickets)

1. Model `app/models/ticket.py` (inherit `Base, TimestampMixin`), import it in `app/models/__init__.py`.
2. Migration: `alembic revision --autogenerate -m "create tickets table"`, review it, `alembic upgrade head`.
3. Schemas `app/schemas/ticket.py` (`TicketCreate`, `TicketOut(BaseSchema)`).
4. Service `app/services/ticket_service.py` with the logic.
5. Routes `app/api/routes/tickets.py`, then include it in `app/api/router.py`.
6. Tests in `tests/api/test_tickets.py`.

```python
# app/api/routes/tickets.py (shape only)
router = APIRouter()


@router.get("", response_model=Page[TicketOut])
def list_tickets(db: DbSession, pagination: Pagination):
    return paginate(db, select(Ticket).order_by(Ticket.created_at.desc()), pagination)


@router.get("/{ticket_id}", response_model=TicketOut)
def get_ticket(ticket_id: int, db: DbSession):
    return get_or_404(db, Ticket, ticket_id)
```

## Error format

Every error (including 404 for unknown routes, 422 validation, 500) returns:

```json
{ "code": "VALIDATION_ERROR", "message": "Some fields are invalid.", "field_errors": { "email": "..." }, "request_id": "..." }
```

The frontend `ApiError` reads this shape. Keep `DEBUG=false`, otherwise unhandled errors return a Python traceback.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_NAME` | `Support Automation API` | Title in Swagger and logs |
| `ENVIRONMENT` | `local` | `local`, `dev` or `prod` |
| `DEBUG` | `false` | FastAPI debug mode |
| `LOG_LEVEL` | `INFO` | Python log level |
| `DATABASE_URL` | local PostgreSQL | `postgresql+psycopg://user:pass@host:5432/db` (needs the `vector` extension, created by the first migration) |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma separated allowed origins |
| `JWT_PUBLIC_KEY_PATH` | `../auth-service/secrets/jwt_public.pem` | Auth service public key (PEM) used to check access tokens; Compose: `/keys/jwt_public.pem` |
| `JWT_ISSUER` | `support-auth` | Must match the auth service's `JWT_ISSUER` |

| `VOYAGE_API_KEY` | empty | Voyage AI key for knowledge base embeddings (secret) |
| `EMBEDDING_MODEL` | `voyage-3.5-lite` | Voyage model (1024 dimensions) |
| `VOYAGE_API_URL` | Voyage embeddings URL | Only change for a proxy |
| `EMBEDDING_TIMEOUT_SECONDS` | `20` | Timeout of one embeddings call |
| `EMBEDDING_MAX_RETRIES` | `2` | Retries after a 429 rate limit (waits for `Retry-After`, max 60 s) |
| `LLM_MODEL` | `gemini/gemini-3.5-flash` | `<provider>/<model>`: `gemini/...`, `deepseek/...` or `openrouter/...` |
| `LLM_API_KEY` | empty | Key of the provider in `LLM_MODEL` (secret) |
| `LLM_BASE_URL` | empty | Only for a custom OpenAI-compatible endpoint |
| `LLM_TEMPERATURE` | `0.1` | Low: labels and grounded replies should not be creative |
| `LLM_TIMEOUT_SECONDS` | `60` | Timeout of one LLM call (OpenAI-compatible providers; CrewAI's Gemini client ignores it, `RUN_TIMEOUT_SECONDS` still applies) |
| `LLM_MAX_RETRIES` | `2` | Retries of one agent step after a timeout, 429 or 5xx (exponential backoff) |
| `LLM_RETRY_BASE_SECONDS` | `2` | First wait between retries; doubles each time |
| `RUN_TIMEOUT_SECONDS` | `120` | A whole AI run longer than this ends as FAILED "Timed out" |
| `MAX_REQUEST_BODY_BYTES` | `1000000` | Larger request bodies get 413 `PAYLOAD_TOO_LARGE` |
| `SMTP_HOST`, `SMTP_PORT` | `localhost`, `1025` | Email server for customer emails (ticket received, approved reply, resolved); Docker passes the root `.env` values, else Mailpit |
| `SMTP_USER`, `SMTP_PASSWORD` | empty | SMTP login (empty = no login, as Mailpit needs) |
| `SMTP_USE_SSL`, `SMTP_USE_TLS` | `false` | SSL (port 465, e.g. Gmail) or STARTTLS (port 587) |
| `SMTP_FROM` | `SupportDesk <no-reply@supportdesk.local>` | Sender of customer emails |
| `EMAIL_BRAND_NAME` | `SupportDesk` | Name in the email signature |
| `CONFIDENCE_THRESHOLD` | `0.6` | Below this classifier confidence a ticket is escalated |
| `KB_TOP_K` | `3` | Articles returned by the knowledge base search |

CrewAI telemetry and tracing are switched off in `app/agents/__init__.py`, so no ticket data goes to
CrewAI. After a dependency change rebuild the image: `docker compose up -d --build ticket-service`.
The embedding size (1024) is a code constant, `EMBEDDING_DIM` in `app/models/kb_article.py`, not an env var:
changing it needs a migration and re-embedding every article.
