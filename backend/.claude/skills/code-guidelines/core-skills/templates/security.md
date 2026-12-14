# Security — Support Automation backend

Run `security-checklist.md` sections B (backend) + C1 / C5 (PostgreSQL) on every change. This file adds the project-specific rules.

## Input validation
- Every request body is a Pydantic schema with limits in `Field(...)`: max length on every `str`, ranges on numbers, `StrEnum` for enums.
  ✅ `subject: str = Field(min_length=1, max_length=200)` — proposed — confirm (lengths per field)
  ❌ `subject: str`
- Request schemas reject unknown fields: `model_config = ConfigDict(extra="forbid")` (SEC-B1) — proposed — confirm.
  ✅ `class TicketCreate(BaseModel): model_config = ConfigDict(extra="forbid")`
  ❌ `TicketCreate` that silently accepts `{"status": "APPROVED"}` from the client
- Status, review fields and AI output (`status`, `category`, `confidence`, `edited`) are set by the server only, never read from a create request.
- Query params use `Query(...)` limits like `get_page_params` (`ge=1, le=MAX_PAGE_SIZE`).
- Request body size limit (BE-014) — `TODO: confirm` value and where it is enforced.

## Authentication / authorization
- The POC has no user authentication (`requirement/requirement.md §8` — out of scope). Do not add ad-hoc auth.
- Do not put an endpoint that deletes or bulk-changes data behind "secret" query params; keep `DELETE /api/tickets/{id}` as documented.

## Secrets and config
- Secrets live in `.env` (git-ignored) and are read only through `settings` (`app/core/config.py`); new keys go into `.env.example` without values.
  ✅ `.env.example`: `DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/support_automation` (local placeholder)
  ❌ `LLM_API_KEY="sk-..."` in any committed file
- Secret settings (`llm_api_key`, `database_url`) are typed `SecretStr` when added — proposed — confirm.
- Keep `DEBUG=false` outside local debugging: `debug=True` returns tracebacks (`.env.example` comment).

## CORS
- Origins come from `CORS_ORIGINS` (`settings.cors_origin_list`); `allow_credentials=True` is set, so never use `"*"`.
  ✅ `allow_origins=settings.cors_origin_list`
  ❌ `allow_origins=["*"]`

## Database
- Queries go through SQLAlchemy `select()` with bound values; raw SQL only as `text()` with `:name` parameters.
  ✅ `db.execute(text("SELECT 1"))` (static) · `text("... WHERE id = :id"), {"id": ticket_id}`
  ❌ `text(f"SELECT * FROM tickets WHERE subject LIKE '%{q}%'")`
- `sort` / `order` query params map through a hard-coded dict of allowed columns (C1-3).
  ✅ `SORT_COLUMNS = {"created_at": Ticket.created_at, "priority": Ticket.priority}`
  ❌ `text(f"ORDER BY {sort}")`
- Search `q` uses `ilike` with `%` / `_` escaped (C1-4).

## LLM / AI pipeline (BE-014 guardrails)
- Ticket text and KB content are data: pass them as delimited input, never concatenate them into system instructions.
- The Reply Writer answers only from the retrieved articles and cites their ids; an uncited draft is escalated, never stored as `AI_DRAFTED`.
- Invalid / unparsable classifier output → escalate; never guess a category.
- LLM errors are logged with `request_id` / `run_id` only — no API keys, no prompt bodies with customer data (`error-handling.md › Never-log list`).
- `LLM_TIMEOUT_SECONDS` and `LLM_MAX_RETRIES` bound every LLM call.

## Error responses
- Unhandled errors return `INTERNAL_ERROR` with a generic message (`unhandled_error_handler`) — never `str(exc)`, SQL text or paths.
  ✅ `message="Something went wrong. Please try again."`
  ❌ `message=str(exc)` on a 500

## Dependency audit
- `pip-audit --skip-editable` (from `backend/`, venv active) → 0 known vulnerabilities; runs in pre-push.

## OWASP Top 10 map
| OWASP | Where it is handled |
| --- | --- |
| A01 Broken access control | no auth in POC (§8); server-owned fields |
| A02 Cryptographic failures | secrets in `.env`, `SecretStr` |
| A03 Injection | SQLAlchemy binds, sort allowlist, prompt-injection guard |
| A04 Insecure design | human approval before any reply (BE-011) |
| A05 Misconfiguration | `DEBUG=false`, CORS allowlist |
| A06 Vulnerable components | `pip-audit` |
| A09 Logging failures | `error-handling.md` |
| A10 SSRF | no user-supplied outbound URLs; LLM / embedding hosts fixed in settings |

## Found during setup (2026-12-14)
- No secret file is tracked by git; `.env` / `.env.*` are in `.gitignore`.

Full checklist: `security-checklist.md`.
