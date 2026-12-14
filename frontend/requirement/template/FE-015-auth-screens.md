# FE-015: Login, forgot, reset and change password screens with animation

| Field           | Value                                                     |
| --------------- | --------------------------------------------------------- |
| Ticket ID       | FE-015                                                    |
| Area            | Frontend                                                  |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase           | Auth extension                                            |
| Milestone       | M1b: Auth ready                                           |
| Priority        | High                                                      |
| Estimate        | 8 h                                                       |
| Actual          | -                                                         |
| Owner           | Hardik Rajput                                             |
| Status          | Done                                                      |
| Depends on      | FE-014, BE-020, BE-021                                    |
| Blocks          | FE-016                                                    |

## Source

- **Task:** Login, forgot, reset and change password screens with animation
- **Details:** Scope change requested by Hardik on 14-Dec-2026: login, change / forgot / reset password with
  animated screens, users and roles with predefined rights, a richer look with its own colours and logo.
- **Deliverable:** Animated login, forgot password, reset password and change password screens with a live password checklist

## Goal

Polished, accessible auth screens that use the auth service and show the password rules while typing.

## Requirements

1. Routes outside the sidebar shell: `/login`, `/forgot-password`, `/reset-password?token=...`; inside the shell:
   `/account/password` (change password).
2. Auth layout: split screen. Brand panel (logo, tagline, animated gradient, floating shapes) + form card. Below
   `md` the panel becomes a short top band.
3. Login: email, password (show / hide), submit with loading state.
   - `INVALID_CREDENTIALS`: inline alert + short shake of the card; `ACCOUNT_LOCKED`: message to try again later;
     `ACCOUNT_DISABLED`: message to contact an admin.
   - success: go to `redirectTo` (internal paths only, never an external URL) or `/tickets`.
4. Forgot password: email -> always the same success state ("If an account exists, we sent a reset link"), link
   back to login.
5. Reset password: new + confirm password; the live checklist is always visible while typing:
   8-15 characters, 1 uppercase, 1 lowercase, 1 number, 1 special character. `INVALID_RESET_TOKEN`: message + link
   to request a new one. Success: animated check mark, then to login.
6. Change password: current, new, confirm + the same checklist; `INVALID_CURRENT_PASSWORD` on the current field;
   success toast.
7. Animations: staggered fade / slide-in of the card and fields, slow gradient drift, floating shapes, error
   shake, success check pop. CSS keyframes + `tw-animate-css` only; all off under `prefers-reduced-motion`.

## Technical notes

- Reuse `PasswordInput`, `PasswordChecklist`, `TextField`, `FormAlert`, `rules`, `applyFieldErrors`.
- `PASSWORD_RULES` length rule becomes 8-15 (shared with FE-017); keep it identical to BE-021.
- Field keys match the API: `email`, `password`, `current_password`, `new_password`, `token`.

## Out of scope

- Session handling and route guard (FE-016). Sign-up.

## Acceptance criteria

- [ ] All four screens work against the auth service; errors branch on `code`.
- [ ] The checklist updates live on reset and change password and blocks submit until every rule is met.
- [ ] Keyboard only works; focus moves to the first error; animations stop with reduced motion.

## Test plan

- Vitest + MSW: each screen's success, field errors, error codes, checklist states, `redirectTo` safety.

## Changed during build

- After login the default target is `/dashboard` (the new home page), not `/tickets`.
- `ACCOUNT_LOCKED` shows the server's own message ("Too many failed logins. Try again in 15 minutes."); only
  `ACCOUNT_DISABLED` has its own wording in the UI.
- Forgot password shows the server's neutral message, so the wording lives in one place.
- Signed-in users who open `/login` go straight to `redirectTo` (or `/dashboard`).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] Status and actual hours updated in the POC plan sheet
