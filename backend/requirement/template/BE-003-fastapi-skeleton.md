# BE-003: FastAPI skeleton

| Field | Value |
| --- | --- |
| Ticket ID | BE-003 |
| Area | Backend |
| Plan day / date | Day 3 / 16-Dec-2026 |
| Phase | Week 1: Setup & Foundation |
| Milestone | M1: Foundation ready |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-002 |
| Blocks | BE-004 |

## Source (POC plan)

- **Task:** FastAPI skeleton
- **Details:** FastAPI project layout (routers, services, models, schemas); SQLAlchemy engine/session; Alembic migrations; /health endpoint; CORS for Vite dev server.
- **Deliverable:** Backend running, Swagger at /docs

## Goal

A runnable FastAPI app with the layout, DB session and migrations every later ticket plugs into.

## Requirements

1. Layout: `app/main.py`, `app/core/` (config, db, errors, logging), `app/routers/`, `app/services/`, `app/models/`, `app/schemas/`, `app/agents/`, `alembic/`.
2. Settings via `pydantic-settings` reading `.env`.
3. SQLAlchemy 2.x engine + session dependency (`get_db`).
4. Alembic configured against `DATABASE_URL`; first empty migration runs.
5. `GET /health` returns `{ "status": "ok", "db": "ok" }` (runs `SELECT 1`).
6. CORS allows `CORS_ORIGINS` (Vite dev server `http://localhost:5173`).
7. Global error handler returning `{ code, message, field_errors, request_id }`; validation errors mapped to `field_errors`.
8. Request id middleware (`X-Request-ID`) and structured logging.

## Technical notes

- Dependencies: `fastapi`, `uvicorn[standard]`, `sqlalchemy`, `psycopg[binary]`, `alembic`, `pydantic-settings`, `pgvector`.
- Swagger at `/docs`, OpenAPI at `/openapi.json`.

## Out of scope

- Domain tables and endpoints (BE-004).

## Acceptance criteria

- [ ] `GET /health` returns 200 with DB ok when Postgres is up, 503 when it is down.
- [ ] Swagger UI loads at `/docs`.
- [ ] `alembic upgrade head` runs inside the container.
- [ ] A 422 validation error comes back in the standard error shape.
- [ ] Browser request from `localhost:5173` passes CORS.

## Test plan

- Pytest: `test_health_ok`, `test_error_shape`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
