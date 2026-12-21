# CLAUDE.md — Support Automation backend

## Project
- `support-automation-backend`: FastAPI backend for the AI customer support ticket automation POC (CrewAI agents classify tickets, search the KB, draft replies; humans approve).
- Backend only, two FastAPI microservices: `ticket-service/` (tickets, KB, CrewAI; port 8000) and `auth-service/` (login, users, roles; port 8001, own rules in `auth-service/CLAUDE.md`). Both follow this file. Git root is the parent folder (shared with `frontend/`). Requirements: `requirement/requirement.md`, tickets `requirement/template/BE-0xx-*.md`. Overview: `README.md`.
- Shared at this level: `.claude/` toolkit, `docs/`, `requirement/`, `.secrets.baseline`. Each service has its own `app/`, `alembic/`, `tests/`, `pyproject.toml`, `Dockerfile` and `.venv`.

## Tech stack
| Area | Value |
| --- | --- |
| Language | Python 3.12 |
| Framework | FastAPI (Pydantic v2, pydantic-settings) |
| DB / ORM | PostgreSQL + pgvector via psycopg 3 · SQLAlchemy 2.1 · Alembic |
| AI | CrewAI agents + Flow (`ticket-service/app/agents/`, BE-005…BE-008) · Voyage AI embeddings · LLM via `LLM_MODEL` |
| Tests | pytest (in-memory SQLite) |
| Lint / format / types | Ruff · pyright |
| Hooks | pre-commit framework (`../.pre-commit-config.yaml`) |

## Experience
- Team: `1-2 years` → **Junior**.
- simple, explicit code · small single-purpose functions · no clever one-liners, metaprogramming or patterns the project does not already use · a short "why" comment on non-obvious lines · explain each change step by step

## Commands (from the service folder, `backend/ticket-service/` or `backend/auth-service/`, after `source .venv/bin/activate`)
| Purpose | Command |
| --- | --- |
| Install | `python3.12 -m venv .venv && .venv/bin/pip install -e ".[dev]"` (the ticket-service venv also holds `pre-commit`, used by Husky) |
| Dev server | `uvicorn app.main:app --reload` (ticket, :8000) · `uvicorn app.main:app --reload --port 8001` (auth) |
| Lint / fix | `ruff check .` · `ruff check --fix .` |
| Format | `ruff format .` |
| Type-check | `pyright` |
| Test | `pytest` |
| Audit | `pip-audit --skip-editable` |
| Migrations | `alembic revision --autogenerate -m "<what>"` · `alembic upgrade head` · `alembic downgrade -1` |
| Docker | from the repo root: `docker compose up --build` |

## Folder map (inside each service)
- `app/main.py` app factory · `app/core/` settings, exceptions, error handlers, middleware, logging · `app/db/` Base + session
- `app/api/routes/<feature>.py` routers (include in `app/api/router.py`) · `app/api/deps.py` `DbSession`, `Pagination`
- `app/models/` · `app/schemas/` · `app/services/<feature>_service.py` · `app/agents/` · `app/utils/` shared helpers
- `alembic/versions/` migrations · `tests/` mirrors `app/`
- Full table: `.claude/skills/code-guidelines/core-skills/templates/project-rules.md`.

## Conventions
- Routes thin → logic in `app/services/`; `db: DbSession`, `pagination: Pagination` from `app.api.deps`.
- Errors: raise `AppError` subclasses (`app/core/exceptions.py`); body is always `{code, message, field_errors, request_id}`.
- Config only via `settings` (`app/core/config.py`); never `os.getenv`.
- Lists return `Page[...]` via `paginate()`; max `page_size` 100.
- SQLAlchemy 2 style (`select()`, `db.scalars`); models in `app/models/__init__.py`; every model change has a migration.
- Logging: `logging.getLogger(__name__)`, `%s` args, never log secrets / customer PII.
- Imports absolute (`from app.… import …`), Ruff `I` order.

## Env & secrets
- `.env` (git-ignored) read by pydantic-settings; `.env.example` documents keys without real values. Never commit `.env*` (except `.env.example`), `*.pem`, `*.key`.
- New env var → `app/core/config.py` + `.env.example` + `README.md › Environment variables`.

## Database
- PostgreSQL (`DATABASE_URL`, `postgresql+psycopg://…`); tests use SQLite. Checklist sections C1 + C5.

## Testing
- `pytest`; layout `tests/api/test_<feature>.py`, `tests/services/…`, `tests/utils/…` (each sub-folder has `__init__.py`); LLM always mocked. Rules: `templates/testing.md`.

## Git
- Base branch `main` (change in `.claude/review-config.json` or pass `--base`). Branches `{type}/{slug}` (feat, fix, chore, docs, refactor, test); no ticket key required. Conventional Commits.
- Hooks (pre-commit framework): pre-commit (`.env` block, branch name, core-skills lock, detect-secrets, private keys, debug statements, ruff, ruff-format) · commit-msg (conventional-pre-commit) · pre-push (block main/master, pyright, pytest, pip-audit).

## Skills
| Skill | Use |
| --- | --- |
| `code-guidelines/core-skills` | when writing code; incl. `api-design.md` + `error-handling.md` + `git-hooks.md` (generated, locked) |
| `code-guidelines/project-specific` | project lead's rules; win on conflict |
| `project-code-review` | when reviewing |
| `ponytail` | reuse before writing new code |

## Commands
- `/review-code` — review vs base; focus `/review-code <area> [target]`; PR description flow `/review-code <n>`; fix mode `--fix-all` / `--fix <IDs>`.
- `/feature-docs <feature>` — create / update `docs/features/<feature>.md`.
- `/setup-project-context` — regenerate this toolkit (rewrites `core-skills/` only).

## Docs
- `docs/README.md` = index of all docs · feature docs `docs/features/` · review reports + register `docs/code-review/`.
- Docs first: read `docs/README.md` + the feature doc before changing code → after new / enhanced functionality ask to run `/feature-docs <feature>` → skip for refactor / style / test-only changes.

## Rules for Claude
- **Read `docs/README.md` + the feature doc before changing code.**
- Before coding read `.claude/skills/code-guidelines/core-skills/SKILL.md`, then `.claude/skills/code-guidelines/project-specific/SKILL.md`.
- Header comment on new / updated functionality: author from `git config user.name` (`project-rules.md › Header comment`).
- Write code for the Experience level above; it never relaxes security, validation, tests, lint, header comments or project rules.
- Never edit `core-skills/` (generated + locked) — project rules go in `project-specific/`.
- Run `ruff check` + `ruff format` + `pyright` on changed files and `pytest` after changes.
- Never commit, never use `--no-verify`.
- Run `security-checklist.md` (B + C1/C5) on every change.
- Ponytail decides HOW MUCH code. It never removes: input validation, authz, security-checklist items, loading/empty/error states, accessibility, required tests (§5b), lint/type-check. Conflict → project rules win.
