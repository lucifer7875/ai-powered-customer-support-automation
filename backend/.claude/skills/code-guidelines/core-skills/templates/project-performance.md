# Performance — Support Automation backend

Targets from `requirement/requirement.md §9`: average AI processing < 60 s per ticket; status polled every 2–3 s.

## Large lists
- Threshold: **every** list endpoint is paginated (`requirement.md §6`: "Lists return `{ items, total, page, page_size }`").
  ✅ `return paginate(db, select(Ticket).order_by(Ticket.created_at.desc()), pagination)`
  ❌ `return db.scalars(select(Ticket)).all()`
- Page-size limit (100, `MAX_PAGE_SIZE`) is owned by `security-checklist.md` C5 — do not restate or raise it here.
- `paginate()` runs one `count` + one page query; do not add a second count.

## Queries (SQLAlchemy 2)
- No N+1: load relations a response needs with `selectinload` / `joinedload` in the statement.
  ✅ `select(Ticket).options(selectinload(Ticket.replies))`
  ❌ looping tickets and reading `ticket.replies` lazily per row
- Select by primary key with `db.get()` / `get_or_404()`, not `select(...).where(id == ...)` + `.first()`.
- Columns used in filters / sort (`status`, `category`, `priority`, `created_at`, `ticket_id`, `run_id`) get an index in the model — proposed — confirm.
  ✅ `status: Mapped[str] = mapped_column(String(20), index=True)`
- Status polling (`GET /api/tickets/{id}/status`) reads the latest run + its steps in one statement; no LLM or embedding calls on that path.
- Analytics aggregates (BE-013) are computed in SQL (`func.count`, `func.avg`, `group_by`), not by loading rows into Python.
  ✅ `select(Ticket.category, func.count()).group_by(Ticket.category)`
  ❌ `Counter(t.category for t in db.scalars(select(Ticket)))`

## Async I/O and background work
- A request never waits for the crew: `POST /api/tickets` stores the ticket, starts the run in the background, returns 201 (BE-009).
  ✅ `background_tasks.add_task(run_ticket_flow, ticket.id)`
  ❌ calling the Flow inside the route before returning
- Background jobs open their own `SessionLocal()` (`app/db/session.py`) and keep transactions short (commit after each step update).
- Routes doing sync DB work are `def` (FastAPI runs them in the thread pool); never call blocking code from `async def`.

## LLM and embeddings (BE-005…BE-007, BE-012)
- Every LLM call has a timeout (`LLM_TIMEOUT_SECONDS`) and bounded retries with backoff (`LLM_MAX_RETRIES`).
- Embeddings are generated on KB create / update only, never on read; batch them when seeding.
- KB search returns `KB_TOP_K` articles (default 3); vector search uses a pgvector index — `TODO: confirm` index type (HNSW / IVFFlat) in BE-006.

## Connections
- One engine per process (`engine` in `app/db/session.py`, `pool_pre_ping=True`); never call `create_engine` per request.
  ✅ `from app.db.session import SessionLocal`
  ❌ `create_engine(settings.database_url)` inside a service
