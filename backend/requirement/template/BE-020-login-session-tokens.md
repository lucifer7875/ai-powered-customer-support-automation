# BE-020: Login, session tokens, logout and current user

| Field | Value |
| --- | --- |
| Ticket ID | BE-020 |
| Area | Backend |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase | Auth extension |
| Milestone | M1b: Auth ready |
| Priority | High |
| Estimate | 5 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-019 |
| Blocks | BE-021, BE-022, BE-023, FE-015, FE-016 |

## Source

- **Task:** Login, session tokens, logout and current user
- **Details:** Scope change requested by Hardik on 14-Dec-2026: separate auth microservice (login, change / forgot /
  reset password), users with predefined modules and rights, editable roles, Super Admin with all access.
- **Deliverable:** Users log in and stay logged in with httpOnly cookie tokens; other endpoints can require a permission

## Goal

Secure login with short-lived access tokens and rotating refresh tokens, both in httpOnly cookies.

## Requirements

1. `POST /api/auth/login` `{ email, password }`:
   - success: sets cookie `access_token` (JWT RS256, 15 min, claims `sub`, `role`, `permissions`, `exp`) and cookie
     `refresh_token` (random, stored hashed, 7 days); both `HttpOnly`, `SameSite=Lax`, `Secure` when
     `COOKIE_SECURE=true`; returns the `me` payload.
   - wrong email or password: 401 `INVALID_CREDENTIALS` (same message for both, no hint which one).
   - 5 failed tries in a row: account locked 15 min, 423 `ACCOUNT_LOCKED`; counter resets on success.
   - inactive user (correct password): 403 `ACCOUNT_DISABLED`.
2. `POST /api/auth/refresh`: rotates the refresh token (old one revoked) and issues a new access token with the
   role's current permissions. Reuse of a revoked refresh token revokes all of that user's tokens (401).
3. `POST /api/auth/logout`: revokes the refresh token, clears both cookies, 204.
4. `GET /api/auth/me`: `{ id, name, email, role: { id, name, is_system }, permissions: string[] }`.
5. Dependencies `CurrentUser` and `require_permission("<module>.<right>")`: 401 `UNAUTHENTICATED` without a valid
   token, 403 `FORBIDDEN` without the right. Super Admin passes every check.

## Technical notes

- Role or permission changes reach a user at the next refresh (at most 15 min); deactivating a user revokes their
  refresh tokens at once.
- Never log passwords, tokens or emails.

## Out of scope

- Password change / reset (BE-021). Multi-factor auth, social login, self sign-up.

## Acceptance criteria

- [ ] Login sets both cookies as httpOnly; `me` returns the user, role and permission keys.
- [ ] Wrong password and unknown email give the same 401 body; the 6th try after 5 failures gives 423.
- [ ] Refresh rotates the token; replaying the old refresh token is rejected and revokes the session.
- [ ] Logout clears the cookies; the old refresh token no longer works.

## Test plan

- pytest API tests for every branch above, with a test RS256 key pair.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added / updated and passing
- [ ] No secrets committed; `.env.example` updated if new env vars
- [ ] Status and actual hours updated in the POC plan sheet
