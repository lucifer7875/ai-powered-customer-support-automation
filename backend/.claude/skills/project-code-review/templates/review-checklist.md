# Review checklist — Support Automation backend

Every check has a fixed rule ID + severity. IDs never change or get reused; new checks take the next free number.
Rules live in `../../code-guidelines/core-skills/templates/` — this file only points to them.

## Security — `security-checklist.md` (+ `security.md`)
- Section A (`SEC-A1…A17`): frontend — not applicable (backend has no UI); never reported here.
| ID | Check (section B, in order) | Sev |
| --- | --- | --- |
| SEC-B1 | Every input validated by a Pydantic schema; unknown fields rejected | P2 |
| SEC-B2 | Max lengths, ranges, enums, body size limit | P2 |
| SEC-B3 | Authentication on non-public endpoints (POC: none by design, `requirement.md §8`) | P2 |
| SEC-B4 | Resource access checks ownership (IDOR) | P2 |
| SEC-B5 | Role checks server-side, not client flags | P2 |
| SEC-B6 | Token verification (signature, expiry, issuer, audience) | P1 |
| SEC-B7 | No hard-coded / committed secrets | P1 |
| SEC-B8 | `.env` ignored, `.env.example` documents keys without values | P1 |
| SEC-B9 | Error responses expose no stack trace / SQL / paths | P2 |
| SEC-B10 | Rate limiting on expensive endpoints (LLM-triggering `POST /api/tickets`, `/rerun`) | P3 |
| SEC-B11 | CORS only known origins, never `*` with credentials | P2 |
| SEC-B12 | SSRF protection on outbound requests built from input | P2 |
| SEC-B13 | No user input in shell commands | P1 |
| SEC-B14 | Uploads checked by content, size, renamed, outside web root | P2 |
| SEC-B15 | Security-relevant actions (deletes, approve / reject) in an audit log without sensitive values | P3 |
| ID | Check (section C, DB in use: PostgreSQL) | Sev |
| --- | --- | --- |
| C1-1 | No values concatenated / interpolated into SQL | P1 |
| C1-2 | Raw-query escape hatches (`text()` with f-strings) use bound parameters | P1 |
| C1-3 | Dynamic identifiers (`sort`, column names) through a hard-coded allowlist | P2 |
| C1-4 | `LIKE` / `ilike` input escapes `%` and `_` | P3 |
| C1-5 | App DB user least privilege | P3 |
| C1-6 | Migrations contain no real data or credentials | P2 |
| C5-1 | Connection strings in env vars | P2 |
| C5-2 | Passwords hashed with bcrypt / argon2 / scrypt | P1 |
| C5-3 | Sensitive columns (tokens, PII) protected | P2 |
| C5-4 | Queries tenant-scoped (single-tenant POC: n/a unless tenants are added) | P2 |
| C5-5 | Pagination has a max page size (`MAX_PAGE_SIZE`) | P2 |

## Correctness — `python-fastapi-standards.md`, `requirement/requirement.md`, `security.md › LLM`
| ID | Check | Sev |
| --- | --- | --- |
| COR-1 | Behaviour matches the requirement / ticket (status lifecycle, routing rule, enums) | P2 |
| COR-2 | No crash path (None access, unhandled enum value, wrong type) in changed code | P2 |
| COR-3 | Session / transaction handled: commit after writes, background job closes its `SessionLocal()` | P2 |
| COR-4 | Model change has an Alembic migration with a working `downgrade()` | P2 |
| COR-5 | New model imported in `app/models/__init__.py` | P2 |
| COR-6 | Ticket / KB text passed as data, not concatenated into agent instructions (prompt injection) | P2 |
| COR-7 | Uncited / ungrounded or unparsable AI output escalated, never stored as `AI_DRAFTED` | P2 |
| COR-8 | LLM call bounded by `LLM_TIMEOUT_SECONDS` + `LLM_MAX_RETRIES` | P3 |

## API — `api-design.md`: `API-1…API-9` with the severities in that file.
## Errors — `error-handling.md`: `ERR-1…ERR-7` with the severities in that file (no `ERR-8`: no UI).

## Performance — `project-performance.md`
| ID | Check | Sev |
| --- | --- | --- |
| PERF-1 | No N+1 (relations loaded in the statement) | P3 |
| PERF-2 | List endpoint paginated with `paginate()` + stable `order_by` (large-list rule) | P3 |
| PERF-3 | No crew / LLM / blocking call inside the request or an `async def` route | P2 |
| PERF-4 | Aggregates computed in SQL, not in Python loops | P3 |
| PERF-5 | No `create_engine` / new engine per request | P2 |
| PERF-6 | Filter / sort columns indexed | P4 |

## Tests — `testing.md`
| ID | Check | Sev |
| --- | --- | --- |
| TST-1 | New / changed backend code has tests in the recorded location | P3 |
| TST-2 | Test file outside the recorded layout (or sub-folder without `__init__.py`) | P3 |
| TST-3 | External service (LLM, embeddings) not mocked | P3 |
| TST-4 | Required case missing (422 validation, 404, 409, empty list, `page_size` max) | P3 |
| TST-5 | Existing assertion weakened / deleted to make a test pass | P2 |

## Standards — `python-fastapi-standards.md`, `project-rules.md`
| ID | Check | Sev |
| --- | --- | --- |
| STD-1 | Business logic in a route instead of `app/services/` | P3 |
| STD-2 | `Depends(get_db)` / own paging params instead of `DbSession` / `Pagination` | P3 |
| STD-3 | `os.getenv` / `os.environ` instead of `settings` | P3 |
| STD-4 | Route without `response_model` | P3 |
| STD-5 | Legacy `db.query()` instead of `select()` | P3 |
| STD-6 | Missing type hints on a function signature | P3 |
| STD-7 | Shared helper re-implemented (`get_or_404`, `paginate`, `error_response`, `get_request_id`) | P3 |
| STD-8 | File / class / code naming or folder breaks `project-rules.md` | P4 |
| STD-9 | New module without a docstring | P4 |
| STD-10 | Response schema not based on `BaseSchema` | P4 |

## Lint — `lint.md`
| ID | Check | Sev |
| --- | --- | --- |
| LINT-1 | `ruff check` / `ruff format --check` fails on changed files (incl. C901, PLR0912/0913/0915, F401/F841) | P2 |
| LINT-2 | `pyright` error in changed lines (beyond the 3-error baseline) | P1 |
| LINT-3 | not used — no dead-code / duplication tool agreed | – |
| LINT-4 | `# noqa` / `# pyright: ignore` without exact code or reason | P3 |

## Docs — `CLAUDE.md › Docs`
| ID | Check | Sev |
| --- | --- | --- |
| DOC-1 | Behaviour change not reflected in `docs/features/<feature>.md` (when the doc exists) | P4 |
| DOC-2 | New env var missing from `.env.example` + `README.md › Environment variables` | P3 |
| DOC-3 | Changed command / folder / helper not updated in `README.md` | P4 |

## Release — `git-release.md`
| ID | Check | Sev |
| --- | --- | --- |
| REL-1 | Commit header not Conventional Commits | P3 |
| REL-2 | Commit header without `ticketPattern` match — off while `ticketPattern` is `null` | P3 |
| REL-3 | Branch name does not match `branchPattern` (`{type}/{slug}`) | P4 |

## Header comment — `project-rules.md › Header comment`
| ID | Check | Sev |
| --- | --- | --- |
| CMT-1 | Header or tag missing | P4 |
| CMT-2 | `@author` or `@since` overwritten / filled | P3 |
| CMT-3 | `@maintainer` / `@updated` not updated | P4 |

## Project lead rules — `../../code-guidelines/project-specific/`: `PRJ-<n>` with the severity set there.
