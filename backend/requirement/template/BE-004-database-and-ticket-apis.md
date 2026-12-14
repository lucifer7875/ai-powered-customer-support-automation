# BE-004: Database design and ticket CRUD APIs

| Field | Value |
| --- | --- |
| Ticket ID | BE-004 |
| Area | Backend |
| Plan day / date | Day 4 / 17-Dec-2026 |
| Phase | Week 1: Setup & Foundation |
| Milestone | M1: Foundation ready |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-003 |
| Blocks | BE-005, BE-006, BE-009, FE-004 |

## Source (POC plan)

- **Task:** Database design & ticket APIs
- **Details:** Tables: tickets, kb_articles (with vector column), ai_runs, agent_steps, replies. Enable pgvector extension. CRUD endpoints for tickets.
- **Deliverable:** Migrations applied; ticket CRUD works in Swagger

## Goal

All five tables migrated and ticket CRUD available for the frontend.

## Requirements

1. Alembic migration: `CREATE EXTENSION IF NOT EXISTS vector`.
2. Tables `tickets`, `kb_articles`, `ai_runs`, `agent_steps`, `replies` as in [requirement.md §5](../requirement.md), with enums as Postgres enums or checked strings.
3. Indexes: `tickets(status)`, `tickets(category)`, `tickets(priority)`, `tickets(created_at)`, `ai_runs(ticket_id)`, `agent_steps(run_id)`; vector index (HNSW or IVFFlat, cosine) on `kb_articles.embedding`.
4. `POST /api/tickets`: validate `customer_name` (1-120), `customer_email` (email), `subject` (3-200), `body` (10-5000); create with status `NEW`; return 201.
5. `GET /api/tickets`: filters `status`, `category`, `priority`, `q` (subject/body search); `sort` in `created_at|priority|status`; `order` `asc|desc`; `page`, `page_size` (max 100); returns `{ items, total, page, page_size }`.
6. `GET /api/tickets/{id}`: ticket with classification fields (nulls until AI runs); 404 in standard error shape.
7. `DELETE /api/tickets/{id}`: cascade delete runs, steps, replies; 204.
8. Pydantic schemas for request and response; enum values exported in OpenAPI.

## Technical notes

- Embedding column `vector(EMBEDDING_DIM)`; dimension from settings.
- Use parameterised queries / ORM only (no string-built SQL).

## Out of scope

- Starting the AI run on create (BE-009).

## Acceptance criteria

- [ ] `alembic upgrade head` creates all tables and the vector extension.
- [ ] Ticket create / list / get / delete work in Swagger.
- [ ] Invalid input returns 422 with `field_errors` per field.
- [ ] Filters, sort and paging return correct results and `total`.

## Test plan

- Pytest with a test database: create, list with each filter, sort, paging, get 404, delete cascade.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
