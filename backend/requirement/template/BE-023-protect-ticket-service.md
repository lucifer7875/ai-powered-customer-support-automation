# BE-023: Protect the ticket service with tokens and permissions

| Field | Value |
| --- | --- |
| Ticket ID | BE-023 |
| Area | Backend |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase | Auth extension |
| Milestone | M1b: Auth ready |
| Priority | High |
| Estimate | 3 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-020 |
| Blocks | FE-016 |

## Source

- **Task:** Protect the ticket service with tokens and permissions
- **Details:** Scope change requested by Hardik on 14-Dec-2026: separate auth microservice (login, change / forgot /
  reset password), users with predefined modules and rights, editable roles, Super Admin with all access.
- **Deliverable:** Every ticket service endpoint (except `/health`) requires a valid token and the right permission

## Goal

The ticket + CrewAI service trusts the auth service's tokens without sharing its database or private key.

## Requirements

1. Read the `access_token` cookie, verify it with the public key (RS256, expiry); 401 `UNAUTHENTICATED` when
   missing, invalid or expired.
2. `require_permission` on every endpoint:

   | Endpoint | Right |
   | --- | --- |
   | `POST /api/tickets` | `tickets.create` |
   | `GET /api/tickets`, `GET /api/tickets/{id}`, `GET /api/tickets/{id}/status` | `tickets.view` |
   | `DELETE /api/tickets/{id}` | `tickets.delete` |
   | `POST /api/tickets/{id}/approve`, `/reject`, `/resolve` | `tickets.review` |
   | `POST /api/tickets/{id}/rerun` | `tickets.edit` |
   | `/api/kb/articles` GET / POST / PUT / DELETE, `POST /api/kb/search` | `kb.view` / `kb.create` / `kb.edit` / `kb.delete` / `kb.view` |
   | `GET /api/analytics/summary` | `dashboard.view` |

3. `/health` stays public. Endpoints added in later phases get their row from this table.

## Technical notes

- Settings: `JWT_PUBLIC_KEY_PATH`. No call to the auth service per request (the token carries the permissions).
- Tests sign tokens with a test key pair in a fixture.

## Out of scope

- Per-ticket ownership rules (every user with the right sees every ticket).

## Acceptance criteria

- [ ] Ticket endpoints return 401 without a token and 403 without the right; existing tests pass with a token.
- [ ] A token signed with another key is rejected.

## Test plan

- pytest: 401 / 403 / 200 for each existing endpoint.

## Changed during build

- Besides each route's right, the whole `/api` router needs a login, so a new endpoint is never public by mistake;
  `tests/api/test_permissions.py` fails when an `/api` route has no row in its permission table.
- Missing or unreadable public key file -> 503 `SERVICE_UNAVAILABLE` (a setup problem, not the user's): not 401.
- Extra setting `JWT_ISSUER` (default `support-auth`, must match the auth service).
- Docker: the ticket service mounts the `jwt_keys` volume read-only and starts after the auth service is healthy.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added / updated and passing
- [ ] No secrets committed; `.env.example` updated if new env vars
- [ ] Status and actual hours updated in the POC plan sheet
