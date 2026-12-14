# CLAUDE.md

Auth service (FastAPI): login, sessions, passwords, users, roles and rights. Port 8001, database `auth_db`.

- Same stack, rules, conventions, security checklist and skills as the ticket service: read
  [../CLAUDE.md](../CLAUDE.md) first and follow it here too (header comments, no em dash, config only
  via `settings`, `extra="forbid"` requests, never commit, never `--no-verify`).
- README.md explains the auth rules (tokens, cookies, lockout, password policy, Super Admin safety).
- Commands run from `backend/auth-service/` with `.venv/bin/` (ruff, pyright, pytest, alembic).
- Never log passwords, tokens, reset links or emails. Never return `password_hash` or token data.
- Modules and rights are fixed in `app/core/permissions.py`; add a right there and the seed adds it on next start.
- The private key never leaves this service; other services only get the public key.
