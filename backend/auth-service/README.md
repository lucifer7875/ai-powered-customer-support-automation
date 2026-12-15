# Auth service: Support Automation Auth API

FastAPI service for staff login, sessions, passwords, users, roles and rights. It runs next to the ticket
service (`backend/ticket-service/`), with its own database `auth_db`. Requirements: BE-018 to BE-022 in
[../requirement/requirement.md](../requirement/requirement.md).

## Stack

Python 3.12 · FastAPI · Pydantic v2 + pydantic-settings · SQLAlchemy 2 · psycopg 3 · Alembic · PyJWT (RS256) ·
pwdlib (argon2) · smtplib · pytest · Ruff · pyright

## Run with Docker (recommended)

From the repo root, set the first Super Admin in the root `.env` (see `.env.example`), then:

```bash
docker compose up --build
```

| What | URL |
| --- | --- |
| Swagger UI | http://localhost:8001/docs |
| Health | http://localhost:8001/health |
| Mailpit (all emails, when the root `.env` sets no `SMTP_*`) | http://localhost:8025 |

On start the container runs `alembic upgrade head`, then the seed (`python -m app.services.seed`), then uvicorn.
`postgres-init` creates `auth_db` once. The RS256 key pair is created on the first start in the named volume
`jwt_keys`.

Real email (e.g. Gmail): set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USE_SSL`, `SMTP_USER`, `SMTP_PASSWORD` and
`SMTP_FROM` in the root `.env` (see the root `.env.example`). Gmail needs port 465 with `SMTP_USE_SSL=true` and a
Google app password, not the account password.

## Run locally (without Docker for the API)

```bash
cd backend/auth-service
python3.12 -m venv .venv
.venv/bin/pip install -e ".[dev]"
cp .env.example .env               # set DATABASE_URL and the SUPERADMIN_* values
.venv/bin/alembic upgrade head     # needs Postgres with auth_db (docker compose up postgres postgres-init)
.venv/bin/python -m app.services.seed
.venv/bin/uvicorn app.main:app --reload --port 8001
```

Keys go to the git-ignored `secrets/` folder. `docker compose up mailpit` catches emails on port 1025.

## Checks

```bash
.venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pyright && .venv/bin/pytest
```

Tests use in-memory SQLite, a throwaway key pair and cheap argon2 settings (`tests/conftest.py`).

## How it works

| Topic | Rule |
| --- | --- |
| Tokens | Access token: RS256 JWT, 15 min, claims `sub`, `role`, `permissions`, `iss`, `iat`, `exp`. Refresh token: random, stored as a SHA-256 hash, 7 days, rotated on every refresh; replaying a used one revokes all of that user's sessions. |
| Cookies | `access_token` (path `/`) and `refresh_token` (path `/api/auth`), both `HttpOnly`, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true`. Tokens never appear in a response body. |
| Login | Wrong email and wrong password give the same 401 `INVALID_CREDENTIALS` (unknown emails still run a hash check, so timing is the same). 5 wrong passwords in a row lock the account for 15 min (423 `ACCOUNT_LOCKED`). Inactive user: 403 `ACCOUNT_DISABLED`. |
| Password policy | 8-15 characters, an uppercase letter, a lowercase letter, a number and a special character (`app/core/password_policy.py`), on create user, change, reset and the seed. |
| First password | Add user takes a typed password or `generate_password: true` (12 random characters that pass the policy, `generate_password()`). Either way the user gets an email with the login details and `must_change_password` is set. |
| Forced change | While `must_change_password` is true the user's rights are empty: `/me` and the access token carry `permissions: []`, so every rights-checked endpoint in both services answers 403. `POST /api/auth/change-password` clears it; the very first change of a new account sends the welcome email. A reset link also clears it. |
| Admin reset | `POST /api/users/{id}/reset-password` (Super Admin only, 403 otherwise): typed or generated password, emailed to the user; ends their sessions, clears the lockout, cancels open reset links and sets `must_change_password`. Not for your own account (409 `CANNOT_CHANGE_SELF`) or an inactive user (409 `USER_INACTIVE`). |
| Emails | `app/services/email_templates.py`: one branded HTML layout (inline styles, tables) with a plain-text version and a copyright footer. Account created, password reset by admin, welcome, reset link. Sent as background tasks; SMTP failures are logged without the address. `SMTP_USE_SSL` for port 465, `SMTP_USE_TLS` for STARTTLS on 587. |
| Forgot / reset | Always 202. Reset link valid 30 min, single use, only the newest works, at most 3 emails per user per hour. A reset ends every session and clears the lockout. |
| Rights | Fixed modules x rights in `app/core/permissions.py`. Roles are editable sets of them. Super Admin (`is_system`) always has every right and can't be edited or deleted. |
| Safety | At least one active Super Admin must remain (409 `LAST_SUPER_ADMIN`). Users can't delete or deactivate themselves (409 `CANNOT_CHANGE_SELF`). Only a Super Admin can assign the Super Admin role or change a Super Admin user (403). |
| Rights changes | Reach a user at their next refresh (at most 15 min). Deactivating a user revokes their sessions at once. |

## Endpoints

| Method | Path | Right |
| --- | --- | --- |
| POST | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | public |
| POST | `/api/auth/forgot-password`, `/api/auth/reset-password` | public |
| GET | `/api/auth/me` | logged in |
| POST | `/api/auth/change-password` | logged in |
| GET | `/api/permissions` | logged in |
| GET / POST / PUT / DELETE | `/api/users`, `/api/users/{id}` | `users.view` / `create` / `edit` / `delete` |
| POST | `/api/users/{id}/reset-password` | `users.edit` and Super Admin |
| GET / PUT | `/api/roles`, `/api/roles/{id}` | `roles.view` / `roles.edit` (roles are a fixed set: no add or delete); the list (`GET /api/roles`) also with `users.view` / `users.create` / `users.edit` |

## Environment variables

See [.env.example](.env.example). Production: `COOKIE_SECURE=true`, `JWT_AUTO_GENERATE_KEYS=false` (provide the
key files), real SMTP settings.

## Layout

```
app/core/      settings, errors, security (hashing, JWT, keys), permissions, password_policy
app/models/    Role, Permission, role_permissions, User, RefreshToken, PasswordResetToken
app/schemas/   request / response models (auth, user, role, shared fields)
app/services/  auth, password, email (+ email_templates), user, role, session_tokens, access, seed
app/api/       routes (auth, users, roles), deps (CurrentUser, require_permission), cookies
alembic/       migrations for auth_db
tests/         core, services and API tests
```
