# Auth: login, sessions and passwords

Updated: 2026-12-14

## Overview
The auth service (`backend/auth-service/`, port 8001, database `auth_db`) logs staff in and out, keeps the session in
httpOnly cookies, and handles change / forgot / reset password. Users, roles and rights are in
[auth-users-roles.md](auth-users-roles.md).

## Why
The admin app needs staff accounts with rights per module (BE-018 to BE-022). Auth is a separate microservice, so
the ticket service never stores passwords: it only verifies the signed access token with the public key (BE-023).

## How it works
```mermaid
flowchart LR
  B[Browser] -- cookies --> R[routes/auth.py] --> S[auth_service / password_service] --> D[(auth_db)]
  S --> T[session_tokens: JWT + refresh]
  S -- background task --> E[email_service] --> M[SMTP / Mailpit]
  K[ticket-service] -. verifies JWT with public key .-> T
```
- **Access token**: RS256 JWT, `ACCESS_TOKEN_MINUTES` (15). Claims `sub` (user id), `role`, `permissions`, `iss`,
  `iat`, `exp`. The private key signs it and never leaves this service.
- **Refresh token**: 32 random bytes, only its SHA-256 hash is stored (`refresh_tokens`), `REFRESH_TOKEN_DAYS` (7).
  Each refresh revokes it and issues a new pair (rotation). Using a revoked token again revokes **all** of that
  user's sessions (reuse detection).
- **Cookies**: `access_token` (path `/`) and `refresh_token` (path `/api/auth`), both `HttpOnly`, `SameSite=Lax`,
  `Secure` when `COOKIE_SECURE=true`. Tokens are never in a response body.
- **Login**: unknown email runs a dummy hash check, so it takes as long as a wrong password and returns the same
  401. The 5th wrong password in a row locks the account for 15 min; success resets the counter.
- **Key pair**: created on first start when missing (`JWT_AUTO_GENERATE_KEYS`): Docker volume `jwt_keys`, locally
  the git-ignored `secrets/`.
- Every request re-loads the user, so a deactivated user is rejected at once. New rights reach a user at the next
  refresh (at most 15 min).

## API
| Method | Path | Auth | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/login` | public | 200 `MeResponse` + cookies | 401 `INVALID_CREDENTIALS`, 423 `ACCOUNT_LOCKED`, 403 `ACCOUNT_DISABLED`, 422 |
| POST | `/api/auth/refresh` | refresh cookie | 200 `MeResponse` + new cookies | 401 `UNAUTHENTICATED` |
| POST | `/api/auth/logout` | none | 204, cookies cleared | - |
| GET | `/api/auth/me` | access cookie | 200 `MeResponse` | 401 `UNAUTHENTICATED` |
| POST | `/api/auth/change-password` | access cookie | 204 | 400 `INVALID_CURRENT_PASSWORD`, 401, 422 |
| POST | `/api/auth/forgot-password` | public | 202 `{message}` (always the same) | 422 |
| POST | `/api/auth/reset-password` | public | 204, cookies cleared | 400 `INVALID_RESET_TOKEN`, 422 |

- Bodies (`extra="forbid"`, emails lowercased): login `{email, password}` · change `{current_password,
  new_password}` · forgot `{email}` · reset `{token, new_password}`.
- `MeResponse`: `{id, name, email, role: {id, name, is_system}, permissions: string[]}`; keys in grid order.

**Password policy** (`app/core/password_policy.py`, also on user create and the seed): 8-15 characters, an
uppercase letter, a lowercase letter, a number, a special character. A failure is 422 with one message naming every
missing rule in `field_errors.new_password`, for example: Password needs an uppercase letter, a number.

**Password flows**
- Change: new password must differ from the current one (422); other sessions are revoked, this one stays.
- Forgot: for an active user, older unused links stop working and a new link
  `${FRONTEND_URL}/reset-password?token=...` is emailed (valid `RESET_TOKEN_MINUTES`, 30). Max 3 emails per user
  per hour. Unknown or inactive emails get the same 202.
- Reset: single use; sets the password, revokes every session and clears the lockout.

## Usage
```bash
curl -c jar -H 'content-type: application/json' -d '{"email":"admin@example.com","password":"..."}' \
  localhost:8001/api/auth/login
curl -b jar localhost:8001/api/auth/me
curl -b jar -c jar -X POST localhost:8001/api/auth/refresh
```
Reset emails: http://localhost:8025 (Mailpit).

## Configuration
`DATABASE_URL`, `JWT_PRIVATE_KEY_PATH`, `JWT_PUBLIC_KEY_PATH`, `JWT_AUTO_GENERATE_KEYS`, `JWT_ISSUER`,
`ACCESS_TOKEN_MINUTES`, `REFRESH_TOKEN_DAYS`, `RESET_TOKEN_MINUTES`, `COOKIE_SECURE`, `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_USE_TLS`, `SMTP_FROM`, `FRONTEND_URL`. See `auth-service/.env.example`.

## Files (in `backend/auth-service/`)
- `app/api/routes/auth.py`, `app/api/cookies.py`, `app/api/deps.py` (`CurrentUser`, `require_permission`)
- `app/services/auth_service.py` (login, lockout, refresh, logout), `session_tokens.py`, `password_service.py`,
  `email_service.py`
- `app/core/security.py` (argon2 via pwdlib, JWT, key pair, token hashing), `app/core/password_policy.py`
- `app/schemas/auth.py`, `app/schemas/fields.py` (`Email`, `NewPassword`, `TypedPassword`)
- `app/models/token.py` (`RefreshToken`, `PasswordResetToken`), `app/models/user.py`

## Security
- Passwords: argon2id. Refresh and reset tokens: stored as SHA-256 hashes only.
- Same 401 body and timing for unknown email and wrong password; forgot password always 202.
- Logs hold user ids only: never emails, passwords, tokens or reset links.
- Production: `COOKIE_SECURE=true`, `JWT_AUTO_GENERATE_KEYS=false` with provided keys, real SMTP.

## Testing
`pytest` in `backend/auth-service` (SQLite in memory, throwaway key pair, cheap argon2 in `tests/conftest.py`):
`tests/core/` (policy table, JWT, keys), `tests/api/test_auth.py` (cookies, same 401, lockout, refresh rotation +
reuse, logout), `tests/api/test_passwords.py` (change, forgot limits, reset once / expired / newest only).

## Limitations
- The ticket service does not check the token yet (BE-023). No UI yet (FE-014 to FE-016).
- No multi-factor auth, no password history or expiry, no self sign-up.
- Lockout and email limits are per user, not per IP.

## Changelog
- 2026-12-14: Auth service added: login, sessions, password flows (BE-018, BE-020, BE-021; uncommitted, Phase 3).
