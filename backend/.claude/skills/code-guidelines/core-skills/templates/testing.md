# Testing — pytest

## Commands (from `backend/`, venv active)
| Purpose | Command |
| --- | --- |
| All tests | `pytest` (config: `pyproject.toml [tool.pytest.ini_options]`, `testpaths = ["tests"]`, `-q`) |
| One file / folder | `pytest tests/utils/test_db.py` · `pytest tests/api` |
| One test | `pytest tests/test_health.py::test_health_ok` |
| Stop at first failure | `pytest -x` |
| Coverage | `TODO: confirm` — no coverage tool or target configured |

Tests use in-memory SQLite (`tests/conftest.py`); no PostgreSQL needed. PostgreSQL-only features (pgvector, JSONB operators) → mock the query function or mark the test `TODO: confirm` (needs a Postgres test DB).

## Layout — `tests/` mirrors `app/` (detected: `README.md › Folder structure`, `tests/utils/`)
```
tests/
├── conftest.py                       # fixtures: db (SQLite, tables created/dropped per test), client (TestClient)
├── api/
│   ├── __init__.py
│   └── test_<feature>.py             # routes via `client`: status codes + response shape + DB state
├── services/
│   ├── __init__.py
│   └── test_<feature>_service.py     # business logic against the `db` fixture
├── agents/
│   ├── __init__.py
│   └── test_<agent>.py               # agent / Flow logic, LLM mocked
├── core/
│   ├── __init__.py
│   └── test_<module>.py              # app/core/* (error handlers, middleware)
└── utils/
    ├── __init__.py
    └── test_<helper>.py              # app/utils/* (test_db.py, test_pagination.py, test_errors.py)
```
- Every test sub-folder has an `__init__.py` — two files share a basename (`tests/test_errors.py`, `tests/utils/test_errors.py`).
  ✅ `tests/utils/__init__.py` · ❌ new `tests/api/` without `__init__.py`
- Feature route tests → `tests/api/test_<feature>.py` (`README.md`: "Tests in `tests/api/test_tickets.py`").
- A cross-module flow goes in the module that owns the main behaviour (approve flow → `tests/api/test_tickets.py` or `tests/services/test_review_service.py`).
- Shared fixtures only in `tests/conftest.py` (or a `conftest.py` in the sub-folder); no fixtures copied between files.
- Existing tests outside this layout (not moved): `tests/test_health.py` (→ `tests/api/`), `tests/test_errors.py` (→ `tests/core/`).

## Naming
- File `test_<module>.py`; function `test_<subject>_<result>_when_<condition>` (or `test_<subject>_<result>`); Arrange-Act-Assert with a blank line between blocks.
  ✅ `def test_health_returns_503_when_database_is_down(client):`
  ❌ `def test_1():` · `def test_health2():`
- Test-only models / routers are defined in the test file with a docstring `"""Test-only model."""` and a `test_` table name (`tests/utils/test_db.py`).

## Every test file must cover (skip only what doesn't apply)
- Happy path: status code + response body shape + DB state after writes (query the `db` fixture).
- Validation: missing / wrong type / too long / unknown fields → 422 with `code == "VALIDATION_ERROR"` and the field in `field_errors`.
  ✅ `assert set(body["field_errors"]) == {"name", "quantity"}`
- Auth: not applicable — the POC has no authentication (`requirement.md §8`).
- Not found → 404 `NOT_FOUND` · duplicates / wrong state → 409 · empty list · `page_size=101` → 422.
- Security: `q=' OR 1=1 --` returns a normal (filtered / empty) result, not all rows · extra fields such as `{"status": "APPROVED"}` on create are rejected or ignored.
- External services (LLM, embeddings) mocked — never called for real.
  ✅ `with patch("app.api.routes.health.is_database_up", return_value=False):`
  ❌ a test that needs `LLM_API_KEY`
- Isolated: own test data, cleanup through fixtures (`db` drops all tables), no dependence on test order.
- Unhandled-error paths use `TestClient(app, raise_server_exceptions=False)` and assert no internal detail leaks (`tests/test_errors.py`).

## Must-test list (current code)
| File | Covered by |
| --- | --- |
| `app/core/error_handlers.py`, `app/core/exceptions.py` | `tests/test_errors.py` |
| `app/core/middleware.py` (request id) | `tests/test_health.py` |
| `app/api/routes/health.py` | `tests/test_health.py` |
| `app/utils/db.py`, `pagination.py`, `errors.py` | `tests/utils/` |
| every new route / service / agent | its file in the layout above, same change |

## Accuracy run (BE-015)
- Classification accuracy on the 20 labelled sample tickets ≥ 80% (`requirement.md §9`); this test calls the real LLM, so keep it out of the default `pytest` run (marker) — `TODO: confirm` marker name.

## Review rules
- Backend change with no test in the location above → `TST-1` (P3) · new test file outside the layout → `TST-2` (P3).
