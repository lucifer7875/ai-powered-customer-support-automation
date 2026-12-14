# BE-021: Password policy, change, forgot and reset password

| Field | Value |
| --- | --- |
| Ticket ID | BE-021 |
| Area | Backend |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase | Auth extension |
| Milestone | M1b: Auth ready |
| Priority | High |
| Estimate | 4 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Not Started |
| Depends on | BE-020 |
| Blocks | FE-015 |

## Source

- **Task:** Password policy, change, forgot and reset password
- **Details:** Scope change requested by Hardik on 14-Dec-2026: separate auth microservice (login, change / forgot /
  reset password), users with predefined modules and rights, editable roles, Super Admin with all access.
- **Deliverable:** Users can change their password, and request and use a single-use reset link sent by email

## Goal

Self-service password management with one password policy shared by every flow.

## Requirements

1. Password policy, one function used by every endpoint that sets a password: 8-15 characters, at least one
   uppercase letter, one lowercase letter, one number and one special character. A failure returns 422
   `VALIDATION_ERROR` with `field_errors.<field>` naming the missing rules.
2. `POST /api/auth/change-password` (logged in) `{ current_password, new_password }`:
   - wrong current password: 400 `INVALID_CURRENT_PASSWORD` with `field_errors.current_password`;
   - new password must differ from the current one;
   - success: hash updated, `password_changed_at` set, the user's other refresh tokens revoked; 204.
3. `POST /api/auth/forgot-password` `{ email }`: always 202 with the same message, whether or not the email exists.
   For an active user: create a reset token (random 32 bytes, stored as a SHA-256 hash, valid 30 min, single
   use; older unused tokens of that user are invalidated) and email the link
   `${FRONTEND_URL}/reset-password?token=<token>`. At most 3 reset emails per user per hour.
4. `POST /api/auth/reset-password` `{ token, new_password }`: unknown, expired or used token -> 400
   `INVALID_RESET_TOKEN`; success sets the password, marks the token used, revokes all refresh tokens and clears
   the lockout; 204.

## Technical notes

- Email via SMTP settings (`SMTP_*`); locally Mailpit catches it. Plain text + simple HTML body, no tracking.
- The reset token appears only in the email link, never in logs or API responses.

## Out of scope

- Password history, password expiry, admin "set password for user" (admins use the forgot flow).

## Acceptance criteria

- [ ] Each policy rule is enforced on change, reset, user create and the seed.
- [ ] Forgot password gives the same response for known and unknown emails; the email shows in Mailpit.
- [ ] A reset link works once, fails after use or after 30 min; old sessions are logged out after a reset.

## Test plan

- pytest: policy table test, change password branches, forgot / reset with a fake SMTP sender and a frozen clock.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added / updated and passing
- [ ] No secrets committed; `.env.example` updated if new env vars
- [ ] Status and actual hours updated in the POC plan sheet
