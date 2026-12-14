# Ticket service: Support Automation API

FastAPI service for tickets, the knowledge base and the CrewAI pipeline (port 8000). One of the two backend
microservices, see [../README.md](../README.md). Requirements and tickets:
[../requirement/requirement.md](../requirement/requirement.md).

This is the boilerplate (ticket BE-003): app layout, settings, database session, migrations, error format,
request id, health check and shared helpers. Feature code (tickets, KB, agents) is added by later tickets.

## Stack

Python 3.12 · FastAPI · Pydantic v2 + pydantic-settings · SQLAlchemy 2 · psycopg 3 · Alembic · PostgreSQL + pgvector · pytest · Ruff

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
- Health check: http://localhost:8000/health

Full stack with Docker (Postgres + pgvector, backend, frontend), from the repo root:

```bash
cp .env.example .env            # optional: Compose DB user, password, port
docker compose up --build       # API http://localhost:8000 · app http://localhost:5173
docker compose down             # stop (add -v to also delete the database volume)
```

- The ticket-service container runs `alembic upgrade head` before starting, and reloads when `app/` changes.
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
│   │   └── routes/          # one file per feature (health.py today)
│   ├── models/              # SQLAlchemy models (import each one in models/__init__.py)
│   ├── schemas/             # Pydantic request / response models (common.py: Page, ErrorResponse)
│   ├── services/            # business logic, one module per feature
│   ├── agents/              # CrewAI agents and Flow (later tickets)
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

LLM, embedding and AI settings are added with the agent tickets (BE-005 onwards).
The embedding size (1024) is a code constant, `EMBEDDING_DIM` in `app/models/kb_article.py`, not an env var:
changing it needs a migration and re-embedding every article.
