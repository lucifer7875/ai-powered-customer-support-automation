# BE-002: Docker Compose setup (backend + Postgres/pgvector)

| Field | Value |
| --- | --- |
| Ticket ID | BE-002 |
| Area | Backend / DevOps |
| Plan day / date | Day 2 / 15-Dec-2026 |
| Phase | Week 1: Setup & Foundation |
| Milestone | M1: Foundation ready |
| Priority | High |
| Estimate | 6 h (Day 2 shared with FE-002, 2 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-001 |
| Blocks | BE-003, FE-002 |

## Source (POC plan)

- **Task:** Docker Compose setup
- **Details:** Create repo structure (frontend/, backend/); Dockerfiles; docker-compose.yml with frontend, backend, postgres (pgvector/pgvector image); .env for LLM API key and DB URL; volumes.
- **Deliverable:** All 3 containers start with 'docker compose up'

## Goal

One command (`docker compose up`) starts frontend, backend and database.

## Requirements

1. Repo structure: `frontend/`, `backend/`, `docker-compose.yml` at the root.
2. `backend/Dockerfile` (now `backend/ticket-service/Dockerfile`) (Python 3.12 slim, non-root user, `uvicorn` entrypoint, dev reload via volume).
3. `postgres` service using `pgvector/pgvector` image with a named volume for data and a healthcheck.
4. `backend` waits for a healthy `postgres` (`depends_on: condition: service_healthy`).
5. `frontend` service wired in by FE-002.
6. Root `.env.example` with `DATABASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `EMBEDDING_MODEL`, `EMBEDDING_DIM`, `CONFIDENCE_THRESHOLD`, `CORS_ORIGINS`; `.env` gitignored.

## Technical notes

- Ports: frontend 5173, backend 8000, postgres 5432 (DB port only exposed for local dev).
- Volumes: `pgdata` (DB), bind mount `./backend:/app` for dev.

## Out of scope

- Production images, TLS, scaling (out of POC scope).

## Acceptance criteria

- [ ] `docker compose up` starts all 3 containers without errors.
- [ ] `postgres` healthcheck passes; data survives `docker compose down` / `up`.
- [ ] No secrets in the repo; `.env.example` documents every variable.

## Test plan

- Run `docker compose up -d`, then `docker compose ps` shows all services healthy / running.

## Definition of done

- [ ] Acceptance criteria met
- [ ] `.env.example` committed, `.env` ignored
- [ ] Status and actual hours updated in the POC plan sheet
