# BE-018: Auth service skeleton, database and Docker

| Field | Value |
| --- | --- |
| Ticket ID | BE-018 |
| Area | Backend |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase | Auth extension |
| Milestone | M1b: Auth ready |
| Priority | High |
| Estimate | 5 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-002, BE-003 |
| Blocks | BE-019, BE-020, BE-021, BE-022, BE-023, FE-016 |

## Source

- **Task:** Auth service skeleton, database and Docker
- **Details:** Scope change requested by Hardik on 14-Dec-2026: separate auth microservice (login, change / forgot /
  reset password), users with predefined modules and rights, editable roles, Super Admin with all access.
- **Deliverable:** `backend/auth-service/` runs in Docker Compose next to the ticket service, with its own database and email catcher

## Goal

A second FastAPI microservice, `backend/auth-service/`, that owns users, roles and sessions. The ticket service stays
the ticket + CrewAI service.

## Requirements

1. New folder `backend/auth-service/` with the same structure, tooling and rules as `backend/ticket-service/`: settings via
   pydantic-settings, standard error body `{code, message, field_errors, request_id}`, `X-Request-ID`, `/health`,
   Alembic, pytest (SQLite), Ruff, pyright, header comments.
2. Own database `auth_db` in the existing Postgres container (created by an init script), own Alembic history.
   The ticket service never reads `auth_db`.
3. Docker Compose services:
   - `auth-service` on `127.0.0.1:8001`: waits for a healthy DB, runs `alembic upgrade head` and the seed, then uvicorn;
     healthcheck on `/health`.
   - `mailpit` (local email catcher): SMTP `1025`, web UI `127.0.0.1:8025`.
4. RS256 key pair for tokens: the auth service creates `jwt_private.pem` (mode 600) and `jwt_public.pem` on its
   first start when they are missing (`JWT_AUTO_GENERATE_KEYS=true`, local / Docker only). In Compose they live in
   the named volume `jwt_keys` (`/keys`); the ticket service mounts it read-only and reads only the public key
   (BE-023). Outside Docker the default folder `secrets/` is git-ignored.
   - Changed during build (2026-12-14): replaces the planned `scripts/generate-jwt-keys.sh`, so a fresh clone
     needs no manual step and no key file ever sits in the repo folder.
   - Changed during build (2026-12-14): microservice layout. Both services live inside `backend/`
     (`backend/ticket-service/`, `backend/auth-service/`); shared toolkit, docs and requirements stay at `backend/`.
5. Git hooks run ruff, ruff-format, pyright, pytest and pip-audit for `backend/auth-service/` too.

## Technical notes

- Env vars (`backend/auth-service/.env.example`, README table): `DATABASE_URL`, `JWT_PRIVATE_KEY_PATH`,
  `JWT_PUBLIC_KEY_PATH`, `ACCESS_TOKEN_MINUTES=15`, `REFRESH_TOKEN_DAYS=7`, `RESET_TOKEN_MINUTES=30`,
  `SUPERADMIN_NAME`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASSWORD`, `SMTP_FROM`, `FRONTEND_URL`, `COOKIE_SECURE` (false locally).
- Libraries: `pyjwt[crypto]` (RS256), `pwdlib[argon2]` (password hashing), standard `smtplib` for email.
- Browser traffic reaches both services through the Vite dev proxy (FE-016), so cookies stay on one origin.

## Out of scope

- Login, users and roles logic (BE-019 to BE-022). Production email provider.

## Acceptance criteria

- [ ] `docker compose up` starts postgres, ticket-service, auth-service, frontend and mailpit, all healthy.
- [ ] `curl localhost:8001/health` returns `{"status":"ok","db":"ok"}`; Mailpit UI opens on port 8025.
- [ ] `secrets/*.pem` and `.env` files are git-ignored; `git status` never shows them.
- [ ] ruff, pyright and pytest clean in `backend/auth-service/`.

## Test plan

- pytest for health and error shape; `docker compose ps`; `git check-ignore secrets/jwt_private.pem`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added / updated and passing
- [ ] No secrets committed; `.env.example` updated if new env vars
- [ ] Status and actual hours updated in the POC plan sheet
