# Project rules — Support Automation backend

## Folder map (where new code goes)
| Path | Holds |
| --- | --- |
| `app/main.py` | `create_app()`: middleware, error handlers, routers — no feature code |
| `app/core/` | `config.py` settings · `exceptions.py` · `error_handlers.py` · `middleware.py` · `logging.py` |
| `app/db/` | `base.py` (`Base`, `TimestampMixin`) · `session.py` (`engine`, `SessionLocal`, `get_db`) |
| `app/api/deps.py` | shared dependency aliases (`DbSession`, `Pagination`) |
| `app/api/router.py` | `api_router` (`/api` prefix) — include every feature router here |
| `app/api/routes/<feature>.py` | one router per feature |
| `app/models/<feature>.py` | SQLAlchemy models, imported in `app/models/__init__.py` |
| `app/schemas/<feature>.py` | Pydantic request / response models |
| `app/services/<feature>_service.py` | business logic |
| `app/agents/` | CrewAI agents, tasks, tools, Flow |
| `app/utils/` | shared helpers (`db.py`, `pagination.py`, `errors.py`, `request.py`) |
| `alembic/versions/` | migrations |
| `tests/` | mirrors `app/` — see `testing.md` |

## Naming
| Thing | Rule | ✅ Example |
| --- | --- | --- |
| Module / file | `snake_case.py` | `error_handlers.py` |
| Route file | plural feature name | `app/api/routes/tickets.py` |
| Service file | `<feature>_service.py` | `ticket_service.py` |
| Schemas | `<Model>Create` / `<Model>Update` / `<Model>Out` | `TicketOut(BaseSchema)` |
| Exception class | `<Reason>Error(AppError)` | `ConflictError` |
| Error code | `UPPER_SNAKE` string | `"DUPLICATE_TITLE"` |
| Module constant | `UPPER_SNAKE`; private → `_` prefix | `MAX_PAGE_SIZE`, `_LOCATION_PREFIXES` |
| Table name | plural `snake_case` | `kb_articles`, `agent_steps` |
| Env var | `UPPER_SNAKE` ↔ lower-case `Settings` field | `CORS_ORIGINS` ↔ `cors_origins` |

## Imports
- Order = Ruff `I`: stdlib → third-party → first-party `app.*`, one blank line between groups; absolute imports only.
  ✅ `import logging` ⏎⏎ `from fastapi import FastAPI` ⏎⏎ `from app.core.config import settings`
  ❌ `from ..core.config import settings`

## Shared helpers — use them, do not rewrite them (`README.md › Shared helpers`)
| ❌ Banned | ✅ Use |
| --- | --- |
| `os.getenv("DATABASE_URL")` | `settings.database_url` (`app/core/config.py`) |
| `raise HTTPException(status_code=404, ...)` | `raise NotFoundError(f"Ticket {ticket_id} not found")` |
| `db.get(Ticket, id)` + `if not ...: raise ...` | `get_or_404(db, Ticket, ticket_id)` (`app/utils/db.py`) |
| own `page` / `limit` query params | `pagination: Pagination` + `paginate(db, stmt, pagination)` |
| `return {"error": "..."}` / `JSONResponse` with an error dict | `raise AppError(...)` subclass |
| `uuid.uuid4().hex` for request ids | `get_request_id(request)` (`app/utils/request.py`) |
| `print(...)` | `logger = logging.getLogger(__name__)` + `logger.info(...)` |
| `db.query(Model)` | `select(Model)` (`python-fastapi-standards.md › SQLAlchemy 2`) |
| business logic in `app/api/routes/*` | `app/services/<feature>_service.py` |

## Adding a feature (order from `README.md › Adding a feature`)
1. Model `app/models/<feature>.py` → import in `app/models/__init__.py`.
2. `alembic revision --autogenerate -m "create <table> table"` → review → `alembic upgrade head`.
3. Schemas `app/schemas/<feature>.py` → service `app/services/<feature>_service.py` → routes `app/api/routes/<feature>.py` → include in `app/api/router.py`.
4. Tests (`testing.md`) → new env var → add it to `.env.example` and `README.md › Environment variables`.

## Header comment
- **When:** you create, enhance or update functionality (incl. bug fixes). Not for pure refactor / formatting / typo / lint-only / comment-only changes, tests, config, generated files, migrations.
- **Where:** in the docstring of each public unit — route function, service function, class, exported helper. No header on private (`_name`) helpers. Existing docstring → add the tags inside it, never a second docstring.
- **Author:** before every code change run `git config user.name`. Empty → stop and ask; never guess.
- **Tags, in this order:** `@author` · `@maintainer` · `@since` · `@updated` · `@description` (dates `YYYY-MM-DD`).

| Case | @author | @maintainer | @since | @updated | @description |
| --- | --- | --- | --- | --- | --- |
| New functionality | git user | git user | today | today | what it does |
| Update, header exists | keep (never overwrite) | git user | keep | today | update only if behaviour changed |
| Update, @author blank | keep blank (never fill) | git user | keep | today | update only if behaviour changed |
| Update, no header yet | blank | git user | blank | today | what it does now |

✅ (new function)
```python
def get_or_404[ModelT](db: Session, model: type[ModelT], object_id: int) -> ModelT:
    """Load a row by primary key or raise NotFoundError (404).

    @author <git user.name>
    @maintainer <git user.name>
    @since 2026-12-14
    @updated 2026-12-14
    @description Returns the row or raises NotFoundError.
    """
```
❌ a second `"""..."""` block under an existing docstring · `@author` changed on an update · a real name typed from memory
