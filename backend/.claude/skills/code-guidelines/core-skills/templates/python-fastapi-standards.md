# Python / FastAPI standards

Python 3.12 (`pyproject.toml` `requires-python`), FastAPI, Pydantic v2, SQLAlchemy 2.1. Naming + folders: `project-rules.md`.

## Typing
- Type every function parameter and return value.
  ✅ `def get_or_404[ModelT](db: Session, model: type[ModelT], object_id: int, name: str | None = None) -> ModelT:`
  ❌ `def get_or_404(db, model, object_id, name=None):`
- Use PEP 604 unions and PEP 695 generics (Ruff `UP` enforces).
  ✅ `field_errors: dict[str, str] | None = None` · `class Page[T](BaseSchema):`
  ❌ `Optional[Dict[str, str]]` · `TypeVar("T")` + `Generic[T]`
- Mapped columns use `Mapped[...]` + `mapped_column(...)`.
  ✅ `created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())`
  ❌ `created_at = Column(DateTime)`

## Functions and defaults
- No mutable default arguments (Ruff `B006`); default to `None` and build inside.
  ✅ `self.field_errors = field_errors or {}`
  ❌ `def __init__(self, message: str, field_errors: dict = {}):`
- Keyword-only arguments (`*`) after the first positional one when a function takes 2+ optional values.
  ✅ `def error_response(request: Request, *, status_code: int, code: str, message: str, ...)`
  ❌ `error_response(request, 404, "NOT_FOUND", "...")`
- Every new module starts with a one-line docstring saying what it holds.
  ✅ `"""Small database helpers used by many features."""` (`app/utils/db.py`)
  ❌ module with no docstring

## FastAPI routes (`app/api/routes/<feature>.py`)
- One `router = APIRouter()` per feature file; include it in `app/api/router.py` with `prefix` + `tags`.
  ✅ `api_router.include_router(tickets.router, prefix="/tickets", tags=["tickets"])`
  ❌ `@app.get("/api/tickets")` in `app/main.py`
- Every route declares `response_model=` (and extra `responses=` for non-default codes).
  ✅ `@router.get("/health", response_model=HealthResponse, responses={503: {...}})`
  ❌ `@router.get("/health")` returning a plain `dict`
- Dependencies come from `app.api.deps` type aliases.
  ✅ `def health(db: DbSession):`
  ❌ `def health(db: Session = Depends(get_db)):`
- Routes hold no business logic and no queries beyond `get_or_404` / `paginate`; logic lives in `app/services/<feature>_service.py`.
  ✅ `return ticket_service.create_ticket(db, payload)`
  ❌ 30 lines of status rules inside the route function
- Use `def` routes for DB work (sync SQLAlchemy session); use `async def` only when every call inside is awaited.
  ✅ `def health(db: DbSession):`
  ❌ `async def list_tickets(db: DbSession):` calling the sync session

## Pydantic schemas (`app/schemas/<feature>.py`)
- Response schemas inherit `BaseSchema` (`from_attributes=True`) so they build from ORM objects.
  ✅ `class NoteOut(BaseSchema):` (`tests/utils/test_pagination.py`)
  ❌ `class NoteOut(BaseModel):` + manual `dict` conversion
- Request schemas put limits in `Field(...)` (lengths, ranges, enums) — see `security.md › Input validation`.
  ✅ `name: str = Field(min_length=3)` (`tests/test_errors.py`)
  ❌ `name: str` then `if len(name) < 3:` in the route
- Enum fields use `StrEnum` with the values in `requirement/requirement.md §4` — proposed — confirm.

## SQLAlchemy 2 (`app/models/<feature>.py`)
- Models inherit `Base, TimestampMixin` and are imported in `app/models/__init__.py` (Alembic autogenerate needs it).
  ✅ `from app.models.ticket import Ticket  # noqa: F401`
  ❌ model file not imported in `app/models/__init__.py`
- Queries use 2.0 style: `select()`, `db.scalars()`, `db.scalar()`, `db.get()`.
  ✅ `items = db.scalars(stmt.offset(params.offset).limit(params.page_size)).all()`
  ❌ `db.query(Ticket).filter(...).all()`
- Routes use `DbSession`; background jobs open `SessionLocal()` and close it in `finally` (`app/db/session.py`).
  ✅ `db = SessionLocal()` → `try: ... finally: db.close()`
  ❌ passing the request's `db` into a background task
- Constraint / index names come from `NAMING_CONVENTION` in `app/db/base.py` — never pass `name=` by hand.

## Alembic (`alembic/versions/`)
- New table / column → `alembic revision --autogenerate -m "<what>"`, read the generated file, then `alembic upgrade head`.
  ✅ `alembic revision --autogenerate -m "create tickets table"`
  ❌ editing a migration that is already applied on another machine
- Every migration has a working `downgrade()`.

## CrewAI agents (`app/agents/`) — proposed — confirm (BE-005…BE-008)
- Agent output is a Pydantic model (`category`, `priority`, `sentiment`, `confidence`, `reasoning`), never free text parsed by regex.
- LLM settings (`LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`) come from `settings`.
- Agent runs execute in a background job, never inside the request (`project-performance.md › Async I/O`).
