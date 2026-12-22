# Backend: Support Automation microservices

Two FastAPI microservices for the AI customer support ticket automation POC. Each one is a self-contained
folder with its own code, migrations, tests, dependencies, Dockerfile and virtualenv.

| Service | Folder | Port | Database | Owns |
| --- | --- | --- | --- | --- |
| Ticket service | [ticket-service/](ticket-service/README.md) | 8000 | `support_automation` (Postgres + pgvector) | tickets, knowledge base, CrewAI runs, replies, analytics |
| Auth service | [auth-service/](auth-service/README.md) | 8001 | `auth_db` (same Postgres server) | login, sessions, passwords, users, roles, rights |

The services never read each other's database. The auth service signs RS256 access tokens (role and permission
keys inside); the ticket service only verifies them with the public key (BE-023). Both return errors as
`{code, message, field_errors, request_id}`.

## Folder structure

```
backend/
├── README.md               # this overview
├── CLAUDE.md, .claude/     # shared rules, skills and commands for both services
├── requirement/            # backend requirements and tickets (BE-0xx)
├── docs/                   # feature docs (docs/features/) and code reviews
├── .secrets.baseline       # detect-secrets baseline for all of backend/
├── ticket-service/
│   ├── app/  alembic/  tests/  data/
│   └── pyproject.toml  Dockerfile  .env.example  README.md
└── auth-service/
    ├── app/  alembic/  tests/
    └── pyproject.toml  Dockerfile  .env.example  README.md  CLAUDE.md
```

Every service uses the same inner layout: `app/api/routes` (thin routers), `app/services` (business logic),
`app/models`, `app/schemas`, `app/core` (settings, errors, middleware), `app/db`, `app/utils`.

## Run

Everything, from the repo root (Postgres, both services, Mailpit, frontend):

```bash
cp .env.example .env     # Compose DB settings + first Super Admin (SUPERADMIN_*)
docker compose up --build
```

On start the ticket service runs `alembic upgrade head`, then `python -m app.scripts.seed_kb --if-empty`: the
knowledge base is seeded from `ticket-service/data/kb_articles.json` only while it is empty (so UI edits and
deletes are kept) and only when `VOYAGE_API_KEY` is set. A seed failure is logged and the API starts anyway.

One service locally: see its README (`cd backend/<service>`, create `.venv`, `pip install -e ".[dev]"`).

## Checks (per service)

```bash
cd backend/ticket-service   # or backend/auth-service
.venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pyright && .venv/bin/pytest
```

Git hooks (root `.pre-commit-config.yaml`, run by Husky) check every staged file under `backend/` and run pyright,
pytest and pip-audit only for the service whose files changed. The `pre-commit` tool is installed in
`ticket-service/.venv`.

## Adding a third service

Copy the layout of an existing service, give it its own port and database, add it to `docker-compose.yml`, and add
its pyright / pytest / pip-audit pre-push hooks to `.pre-commit-config.yaml`.
