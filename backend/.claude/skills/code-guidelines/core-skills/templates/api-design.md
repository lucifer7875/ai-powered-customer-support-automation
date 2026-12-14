# API design — Support Automation backend

Contract source: `requirement/requirement.md §6` (consumed by `frontend/`). Security rules (validation, max page size) live in `security.md` / `security-checklist.md`.

## Paths and methods
- Business endpoints live under `settings.api_prefix` (`/api`); only `/health` sits at the root.
  ✅ `api_router = APIRouter(prefix=settings.api_prefix)` · `GET /api/tickets`
  ❌ `@router.get("/tickets")` included directly on `app`
- Resource paths are plural nouns, lower-case; a sub-area is a path segment; actions on one resource are `POST /<resource>/{id}/<verb>`.
  ✅ `GET /api/kb/articles` · `POST /api/tickets/{id}/approve`
  ❌ `GET /api/getTickets` · `POST /api/approveTicket?id=5`
- Path ids are typed in the signature: `ticket_id: int`.

## Status codes (RFC 9110 baseline — proposed — confirm, except rows marked detected)
| Case | Code |
| --- | --- |
| Read / update / action OK | 200 |
| Create | 201 (`status_code=status.HTTP_201_CREATED`) |
| Delete | 204, no body |
| Validation failed | 422 `VALIDATION_ERROR` (detected: `app/core/error_handlers.py`) |
| Not found | 404 `NOT_FOUND` (detected: `NotFoundError`) |
| Conflict / wrong state (e.g. rerun when run not `FAILED`) | 409 `CONFLICT` or a specific code (detected: `ConflictError`, BE-014) |
| Dependency down (DB, LLM) | 503 `SERVICE_UNAVAILABLE` (detected: `ServiceUnavailableError`, `/health`) |
| Unexpected | 500 `INTERNAL_ERROR` (detected) |

## Response shape
- Every route has a `response_model`; single resources return the `<Model>Out` schema directly (no envelope).
  ✅ `@router.get("/{ticket_id}", response_model=TicketOut)`
  ❌ `return {"data": ticket, "success": True}`
- Field names are `snake_case` (frontend reads `page_size`, `field_errors`).
- Dates are UTC ISO 8601 (`DateTime(timezone=True)` in `TimestampMixin`).
- Every response carries `X-Request-ID` (`app/core/middleware.py`).

## Errors (this file owns the HTTP error body)
- Body is always `{code, message, field_errors, request_id}` built by `error_response()` (detected: `app/utils/errors.py`, `ErrorResponse`).
  ✅ `raise ConflictError("Title already used", code="DUPLICATE_TITLE", field_errors={"title": "Taken"})`
  ❌ `raise HTTPException(409, detail={"error": "dup"})`
- `code` is a stable `UPPER_SNAKE` string the frontend can switch on; `message` is safe to show to a user.

## Pagination / filter / sort
- Lists take `page` (≥1, default 1) and `page_size` (1–100, default 20) via `Pagination` and return `Page[ItemOut]` = `{items, total, page, page_size}` (detected: `app/utils/pagination.py`).
  ✅ `def list_tickets(db: DbSession, pagination: Pagination): return paginate(db, stmt, pagination)`
  ❌ returning a bare `list[TicketOut]`
- Filters are optional query params named after the field (`status`, `category`, `priority`); free text is `q`; sorting is `sort` (allowlisted column) + `order` (`asc` | `desc`) (`requirement.md §6`).
- Every list statement has an explicit `order_by` so pages are stable.

## Versioning and deprecation — proposed — confirm
- No version prefix in this POC (`/api/...`).
- A breaking change (list below) ships with the matching `frontend/` change in the same PR, or keeps the old shape and sends `Deprecation` + `Sunset` headers (RFC 8594) until the frontend moves.
- Deprecated endpoints: `response.headers["Deprecation"] = "true"` + `Sunset: <HTTP date>`.

## Breaking vs non-breaking
- Breaking: remove / rename an endpoint, field or enum value · change a field's type, format or meaning · make an optional input required or reject values that were accepted · change a status code, error body, pagination default or default sort.
- Non-breaking: new endpoint · new optional request field · new response field · new optional header · looser validation.

## Contract (OpenAPI)
- FastAPI builds the OpenAPI document from the code (`/docs`, `/openapi.json`); keep `response_model`, `responses=` and `tags` accurate — there is no separate contract file.
  ✅ `responses={503: {"model": HealthResponse, "description": "Database is not reachable"}}`

## Rule IDs
| ID | Check | Sev |
| --- | --- | --- |
| API-1 | Path naming follows the recorded style | P4 |
| API-2 | Method semantics + status codes match the recorded table | P3 |
| API-3 | Response shape + date format match the recorded shape | P3 |
| API-4 | Error body uses the recorded error format | P3 |
| API-5 | List endpoints use the recorded pagination / filter / sort parameters | P3 |
| API-6 | New / changed route sits in the recorded versioning scheme | P3 |
| API-7 | **Breaking change without a new version or deprecation** | P2 |
| API-8 | Deprecated endpoint sends `Deprecation` + `Sunset` headers | P4 |
| API-9 | Contract file (OpenAPI) updated with the change — here: `response_model` / `responses=` match the real responses | P3 |
