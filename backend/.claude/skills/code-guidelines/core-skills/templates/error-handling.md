# Error handling and logging

Baseline: OWASP Error Handling + Logging cheat sheets · one central handler · expected (4xx) vs unexpected (5xx).
HTTP error body: `api-design.md › Errors` (API-4). Stack trace / SQL leaks: `security-checklist.md` section B.

## Error types (`app/core/exceptions.py`, detected)
| Class | Status | Default code |
| --- | --- | --- |
| `AppError` | 400 | `BAD_REQUEST` |
| `NotFoundError` | 404 | `NOT_FOUND` |
| `ConflictError` | 409 | `CONFLICT` |
| `ValidationError` | 422 | `VALIDATION_ERROR` |
| `ServiceUnavailableError` | 503 | `SERVICE_UNAVAILABLE` |
- A new error reason → subclass `AppError` with `status_code` + `code` in `app/core/exceptions.py`, or pass `code=` for a one-off.

## Throwing
- Routes and services raise `AppError` subclasses with a user-safe `message`; never return error dicts, never raise bare `Exception` / strings.
  ✅ `raise NotFoundError(f"{label} {object_id} not found")`
  ❌ `raise Exception("not found")` · `return {"error": "not found"}`
- Wrap a library error into an `AppError` only when the client can act on it; keep the cause: `raise ServiceUnavailableError("...") from exc`.

## Central handler (`app/core/error_handlers.py`, detected)
- `register_exception_handlers(app)` maps `AppError`, `RequestValidationError`, Starlette `HTTPException` and `Exception` to `error_response()`. Never map errors to responses inside a route.
  ✅ route raises `ConflictError(...)` → handler builds the 409
  ❌ `try: ... except IntegrityError: return JSONResponse(status_code=409, ...)` in a route

## Catching
- Catch only specific exceptions, and either handle them (fallback value + log) or re-raise.
  ✅ `except SQLAlchemyError: logger.exception("Database check failed"); return False` (`app/utils/db.py`)
  ❌ `except Exception: pass`
- Background crew runs (BE-009/BE-014) — proposed — confirm: the job function catches `Exception` at its top level, logs with `run_id`, sets the run to `FAILED` with a short `error_message`, and commits; nothing escapes unlogged.
  ✅ `except Exception: logger.exception("Run failed run_id=%s", run_id); mark_run_failed(db, run_id, "Timed out")`
  ❌ a `BackgroundTasks` function with no `try` (the error disappears after the response is sent)

## Async rule
- `async def` code awaits every coroutine; no blocking calls (sync DB, sync LLM client) inside `async def` routes.
- A task started with `asyncio.create_task` keeps a reference and adds a done-callback that logs exceptions.

## Safe user messages
- 4xx: specific, actionable `message` + `field_errors` for fields.
- 5xx: always `"Something went wrong. Please try again."` with `INTERNAL_ERROR`; details go only to the log.

## Logging
- Logger per module: `logger = logging.getLogger(__name__)`; request log name `app.request` (`app/core/middleware.py`). Never `print`.
- Format comes from `setup_logging()`: `%(asctime)s %(levelname)s [%(name)s] %(message)s`; use `%s` arguments, not f-strings.
  ✅ `logger.info("Starting %s (%s)", settings.app_name, settings.environment)`
  ❌ `logger.info(f"Starting {settings.app_name}")`
- Levels: `exception` (unexpected error, with traceback) · `warning` (handled fault: retry, fallback, escalation) · `info` (lifecycle, request log, run start / finish) · `debug` (development detail).
- Structured fields: append `request_id=%s` and, inside the pipeline, `run_id=%s` / `ticket_id=%s` as `key=value` pairs.
  ✅ `"%s %s -> %s (%.1f ms) request_id=%s"`

## Never-log list
`LLM_API_KEY` · `DATABASE_URL` (contains the DB password) · `customer_email` · `customer_name` · ticket `body` · full LLM prompts / responses containing customer text · `Authorization` / `Cookie` headers.
✅ `logger.warning("LLM retry %s/%s run_id=%s", attempt, settings.llm_max_retries, run_id)`
❌ `logger.info("Prompt: %s", prompt)`

## Rule IDs
| ID | Check | Sev |
| --- | --- | --- |
| ERR-1 | **Swallowed error** (empty catch, or logged and dropped without handling / rethrow) | P2 |
| ERR-2 | **Unhandled async** (un-awaited coroutine, task without done-callback, background job without top-level catch) | P2 |
| ERR-3 | **Secrets / PII in logs** (anything on the never-log list) | P2 |
| ERR-4 | Throws the project's error type, not a bare string / generic error | P3 |
| ERR-5 | Errors reach the central handler; no ad-hoc error → response mapping in a route | P3 |
| ERR-6 | Expected errors → 4xx with the recorded message / code; unexpected → generic 5xx message | P3 |
| ERR-7 | Project logger with the recorded level + structured fields | P4 |
