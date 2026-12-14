# Lint, format, type-check

All commands run from `backend/` with the venv active (`source .venv/bin/activate`), or prefix `.venv/bin/`.

## Tools
| Tool | Config | Command |
| --- | --- | --- |
| Ruff lint | `pyproject.toml [tool.ruff]`, `[tool.ruff.lint]` | `ruff check .` · changed files: `ruff check <files> --output-format concise` |
| Ruff fix | same | `ruff check --fix <files>` |
| Ruff format | same (line-length 100) | `ruff format <files>` · check only: `ruff format --check <files>` |
| pyright | `pyproject.toml [tool.pyright]` (include `app`, venv `.venv`) | `pyright` · changed files: `pyright <files>` |

## Rules
- Zero Ruff errors in changed files; Ruff has no warnings level — every finding fails.
  ✅ `ruff check app/utils/db.py` → `All checks passed!`
  ❌ committing with `F401 'sqlalchemy.select' imported but unused`
- Run `ruff format` on changed files before committing; never hand-format against it.
- Zero new pyright errors; the baseline below is the only allowed set.
- Rule selection: `E`, `F` (errors, unused code), `I` (import order), `B` (bugbear), `UP` (modern syntax), `C901`, `PLR0912`, `PLR0913`, `PLR0915` (limits).
- A `# noqa` / `# pyright: ignore` names the exact code and has a reason on the line above or in the module docstring.
  ✅ docstring "Import every model here so Alembic can find it" + `from app.db.base import Base  # noqa: F401`
  ❌ `import app.models  # noqa`
- `fastapi.Depends` / `fastapi.Query` in defaults are allowed (`extend-immutable-calls`); never add other calls there.
  ✅ `page: int = Query(1, ge=1, description="Page number, starts at 1")`
  ❌ `created: datetime = datetime.now()`

## Limits (violations in changed lines → `LINT-1`)
| Limit | Value | Ruff rule | Source |
| --- | --- | --- | --- |
| Cyclomatic complexity | 10 | `C901` (`[tool.ruff.lint.mccabe] max-complexity`) | user, `pyproject.toml` |
| Branches per function | 12 | `PLR0912` (`max-branches`) | user, `pyproject.toml` |
| Arguments per function | 6 (FastAPI dependencies count) | `PLR0913` (`max-args`) | user, `pyproject.toml` |
| Statements per function | 50 | `PLR0915` (`max-statements`) | user, `pyproject.toml` |
| Nesting depth | not enforced (Ruff `PLR1702` is preview-only) | – | `TODO: confirm` |
| File size | not enforced (no Ruff rule) | – | user |
| Unused imports / variables | 0 | `F401`, `F841` | `pyproject.toml` `select` |
| Line length | 100 | `E501` | `pyproject.toml` `line-length` |

✅ split a route that needs 7 values into a request schema: `def create_ticket(payload: TicketCreate, db: DbSession):`
❌ `def list_tickets(db, pagination, status, category, priority, q, sort, order):` → `PLR0913` — group filters in a dependency class.

## Baseline (2026-12-14, ruff 0.17.7, pyright 1.1.414)
| Check | Result |
| --- | --- |
| `ruff check .` | 0 errors |
| `ruff format --check .` | 35 files formatted |
| `pyright` | **3 errors** — `app/core/error_handlers.py:57`, `:58`, `:59` (`reportArgumentType`: typed handlers passed to `add_exception_handler`) |
| `pytest` | 18 passed |
| `pip-audit --skip-editable` | no known vulnerabilities |

Baseline items are not findings unless a change touches those lines. The pre-push hook runs `pyright` on the whole of `app/`, so these 3 errors block pushes until fixed.
