# Backend Requirements: AI Customer Support Ticket Automation (POC)

Source: `Customer Support Ticket Automation POC Plan.xlsx` (sheets Overview, Plan, Milestones, Settings).
Frontend counterpart: [../../frontend/requirement/requirement.md](../../frontend/requirement/requirement.md)

| Item | Value |
| --- | --- |
| Project | POC: AI Customer Support Ticket Automation |
| Developer | Hardik Rajput (sole developer) |
| Duration | 20 working days, 14-Dec-2026 to 12-Jan-2027 |
| Holidays skipped | 25-Dec-2026 (Christmas Day), 01-Jan-2027 (New Year's Day) |
| Backend stack | FastAPI (Python) · CrewAI (agents + Flow) · PostgreSQL + pgvector · SQLAlchemy + Alembic · Docker Compose · two services: ticket service + auth service |
| Backend effort | 101 of 160 planned hours (17 tickets) + 27 h auth extension (6 tickets, BE-018 to BE-023, added 14-Dec-2026) |

---

## 1. Problem statement

Support teams receive a large volume of tickets every day. Each one is read, categorised, prioritised,
matched to a help article and answered by hand. This causes:

1. Slow first response times, because tickets wait in a queue.
2. Urgent issues buried under simple ones, because priority is set by hand or not at all.
3. Inconsistent answers, because each agent writes replies differently and may miss the right FAQ.
4. Agents spending most of their time on repetitive questions (password reset, billing, refunds).
5. No clear data on which issue types are most common.

## 2. Backend responsibility in the solution

A team of AI agents (CrewAI) processes every new ticket automatically, then a human approves, edits or
rejects the draft. The backend owns:

- Ticket storage and REST API (FastAPI).
- The AI pipeline: Classifier, KB Searcher, Reply Writer, routed by a CrewAI Flow.
- Knowledge base storage with vector embeddings (pgvector) and a custom KB Search Tool.
- Background execution of the crew, run status and per-agent step tracking.
- Human-in-the-loop review API (approve / edit / reject / resolve).
- Analytics aggregates (all business calculations live on the server, never in the UI).
- Guardrails, tests, seed data, Docker setup and docs.
- Staff authentication and authorization (auth extension, BE-018 to BE-023).

**Services (auth extension, 14-Dec-2026)**

| Service | Folder | Port | Owns |
| --- | --- | --- | --- |
| Ticket service | `backend/ticket-service/` | 8000 | tickets, KB, AI runs, replies, analytics, CrewAI (`support_automation` database) |
| Auth service | `backend/auth-service/` | 8001 | users, roles, permissions, sessions, password flows (`auth_db` database) |

- The auth service signs access tokens (JWT RS256) with its private key; the ticket service verifies them with
  the public key and checks the permission keys in the token. The services share no tables.
- Tokens live in httpOnly cookies. The browser reaches both services through the frontend dev proxy (one origin).
- Reset emails go through SMTP; locally Mailpit catches them (`http://localhost:8025`).

## 3. AI agents

| Agent | Input | Output |
| --- | --- | --- |
| Ticket Classifier | Ticket subject + body | `category`, `priority`, `sentiment`, `confidence` (0-1), `reasoning` (Pydantic) |
| Knowledge Base Searcher | Ticket + classification | Top-k relevant KB articles (via custom pgvector KB Search Tool) |
| Reply Writer | Ticket + selected articles | Polite draft reply grounded only in those articles, with cited article ids |

**Routing (CrewAI Flow):** classify, then if `priority = URGENT` or `confidence < CONFIDENCE_THRESHOLD`
escalate to a human (ticket status `ESCALATED`, no draft); otherwise search the KB and write the reply.

## 4. Domain model (shared with frontend)

| Enum | Values |
| --- | --- |
| `TicketCategory` | `BILLING`, `TECHNICAL`, `ACCOUNT`, `GENERAL` |
| `TicketPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `Sentiment` | `POSITIVE`, `NEUTRAL`, `NEGATIVE` |
| `TicketStatus` | `NEW`, `AI_DRAFTED`, `ESCALATED`, `APPROVED`, `REJECTED`, `RESOLVED` |
| `RunStatus` | `QUEUED`, `RUNNING`, `DONE`, `FAILED` |
| `AgentName` | `CLASSIFIER`, `KB_SEARCHER`, `REPLY_WRITER` |
| `StepState` | `PENDING`, `RUNNING`, `DONE`, `FAILED`, `SKIPPED` |

**Ticket status lifecycle**

```
NEW --(AI run done, draft created)--> AI_DRAFTED --approve / edit+approve--> APPROVED --> RESOLVED
 |                                         \--reject (reason)--> REJECTED --> RESOLVED
 \--(urgent or low confidence)--> ESCALATED --> RESOLVED
```

`ESCALATED` is the status the routing rule produces; confirm it in BE-001 together with the rest of the lifecycle.

**Modules, rights and roles (auth service, BE-019)**

Modules and rights are predefined in code; roles are editable sets of rights. Permission key = `<module>.<right>`.

| Module | Rights |
| --- | --- |
| `tickets` | `view`, `create`, `edit`, `delete`, `review` (approve / reject / resolve) |
| `kb` | `view`, `create`, `edit`, `delete` |
| `dashboard` | `view` |
| `users` | `view`, `create`, `edit`, `delete` |
| `roles` | `view`, `edit` (fixed set of roles, no add / delete; changed in Phase 6) |

| Role | Rights | Editable |
| --- | --- | --- |
| Super Admin (system) | every right, including rights added later | No (cannot be edited or deleted; at least one active Super Admin user always exists) |
| Support Manager | all of tickets, kb, dashboard | Yes |
| Support Agent | `tickets.view`, `tickets.create`, `tickets.review`, `kb.view`, `dashboard.view` | Yes |
| Viewer | every `.view` right except users and roles | Yes |

**Password policy (every flow that sets a password):** 8-15 characters, at least one uppercase letter, one
lowercase letter, one number and one special character.

## 5. Database tables

| Table | Key columns |
| --- | --- |
| `tickets` | id, customer_name, customer_email, subject, body, status, category, priority, sentiment, confidence, classification_reasoning, created_at, updated_at |
| `kb_articles` | id, title, content, category, embedding `vector(EMBEDDING_DIM)`, created_at, updated_at |
| `ai_runs` | id, ticket_id, status, error_message, started_at, finished_at, duration_ms, escalated (bool) |
| `agent_steps` | id, run_id, agent, state, output (JSONB), started_at, finished_at |
| `replies` | id, ticket_id, run_id, draft_body, final_body, source_article_ids, edited (bool), review_action, reject_reason, reviewed_at |

**Auth service tables (`auth_db`, BE-019)**

| Table | Key columns |
| --- | --- |
| `users` | id, name, email (unique, lowercase), password_hash, role_id, is_active, failed_login_count, locked_until, last_login_at, password_changed_at, created_at, updated_at |
| `roles` | id, name (unique), description, is_system, created_at, updated_at |
| `permissions` | id, module, right, key (unique), label |
| `role_permissions` | role_id, permission_id |
| `refresh_tokens` | id, user_id, token_hash, expires_at, revoked_at, created_at |
| `password_reset_tokens` | id, user_id, token_hash, expires_at, used_at, created_at |

## 6. API contract (consumed by the frontend)

Base path `/api`. Errors always return `{ "code": str, "message": str, "field_errors": {field: msg}, "request_id": str }`
(matches the frontend `ApiError`). Dates are UTC ISO 8601 strings. Lists return `{ items, total, page, page_size }`.

| Method | Path | Purpose | Ticket |
| --- | --- | --- | --- |
| GET | `/health` | Liveness + DB check | BE-003 |
| POST | `/api/tickets` | Create ticket, start AI run in background | BE-004, BE-009 |
| GET | `/api/tickets` | List with filters `status`, `category`, `priority`, `q`, `sort`, `order`, `page`, `page_size` | BE-004 |
| GET | `/api/tickets/{id}` | Ticket + classification + latest run + reply draft + KB sources | BE-004, BE-009 |
| DELETE | `/api/tickets/{id}` | Delete ticket (POC housekeeping) | BE-004 |
| GET | `/api/tickets/{id}/status` | Run status + per-agent steps (polled every 2-3 s) | BE-010 |
| GET | `/api/tickets/{id}/status/stream` | Optional SSE stream of the same payload | BE-010 |
| POST | `/api/tickets/{id}/approve` | Approve draft; optional `body` = edited text (sets `edited`) | BE-011 |
| POST | `/api/tickets/{id}/reject` | Reject draft with required `reason` | BE-011 |
| POST | `/api/tickets/{id}/resolve` | Mark resolved | BE-011 |
| POST | `/api/tickets/{id}/rerun` | Re-run AI pipeline after a failed run | BE-014 |
| GET | `/api/kb/articles` | List KB articles (`q`, `category`, paging) | BE-012 |
| POST | `/api/kb/articles` | Create article, generate embedding | BE-012 |
| GET | `/api/kb/articles/{id}` | Article detail | BE-012 |
| PUT | `/api/kb/articles/{id}` | Update article, re-generate embedding | BE-012 |
| DELETE | `/api/kb/articles/{id}` | Delete article | BE-012 |
| POST | `/api/kb/search` | Debug semantic search `{ query, top_k }` | BE-006 |
| GET | `/api/analytics/summary` | Dashboard metrics | BE-013 |

Every ticket service endpoint except `/health` needs a valid token and the right in BE-023's table (401
`UNAUTHENTICATED`, 403 `FORBIDDEN`).

**Auth service (`backend/auth-service/`, same error body)**

| Method | Path | Purpose | Ticket |
| --- | --- | --- | --- |
| GET | `/health` | Liveness + DB check | BE-018 |
| POST | `/api/auth/login` | Email + password; sets httpOnly cookies; 401 `INVALID_CREDENTIALS`, 423 `ACCOUNT_LOCKED`, 403 `ACCOUNT_DISABLED` | BE-020 |
| POST | `/api/auth/refresh` | Rotate refresh token, new access token | BE-020 |
| POST | `/api/auth/logout` | Revoke session, clear cookies | BE-020 |
| GET | `/api/auth/me` | Current user, role and permission keys | BE-020 |
| POST | `/api/auth/change-password` | `{ current_password, new_password }`; 400 `INVALID_CURRENT_PASSWORD` | BE-021 |
| POST | `/api/auth/forgot-password` | `{ email }`; always 202; emails a 30 min single-use link | BE-021 |
| POST | `/api/auth/reset-password` | `{ token, new_password }`; 400 `INVALID_RESET_TOKEN` | BE-021 |
| GET / POST | `/api/users` | List (`q`, `role_id`, `is_active`, paging) / create; 409 `DUPLICATE_EMAIL` | BE-022 |
| GET / PUT / DELETE | `/api/users/{id}` | Detail / update / delete; 409 `LAST_SUPER_ADMIN`, `CANNOT_CHANGE_SELF` | BE-022 |
| GET | `/api/roles` | List (with user count; also readable with `users.view` / `create` / `edit`) | BE-022 |
| GET / PUT | `/api/roles/{id}` | Detail / update; 409 `SYSTEM_ROLE_LOCKED`, `DUPLICATE_ROLE_NAME` (roles are never added or deleted) | BE-022 |
| GET | `/api/permissions` | Predefined modules and rights | BE-022 |

## 7. Configuration (`.env`, never committed)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `LLM_API_KEY`, `LLM_MODEL` | LLM provider key and a small, cheap model |
| `EMBEDDING_MODEL`, `EMBEDDING_DIM` | Embedding model and vector size |
| `CONFIDENCE_THRESHOLD` | Escalation threshold, default `0.6` |
| `KB_TOP_K` | Articles returned by the KB Search Tool, default `3` |
| `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES` | Guardrails |
| `CORS_ORIGINS` | Vite dev server origin(s) |
| `JWT_PUBLIC_KEY_PATH` | Public key to verify access tokens (ticket service, BE-023) |
| `JWT_ISSUER` | Expected token issuer, default `support-auth` (must match the auth service) |

Auth service (`backend/auth-service/.env`, BE-018): `DATABASE_URL`, `JWT_PRIVATE_KEY_PATH`, `JWT_PUBLIC_KEY_PATH`,
`ACCESS_TOKEN_MINUTES` (15), `REFRESH_TOKEN_DAYS` (7), `RESET_TOKEN_MINUTES` (30), `SUPERADMIN_NAME`,
`SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`,
`FRONTEND_URL`, `COOKIE_SECURE`, `JWT_AUTO_GENERATE_KEYS`. The key pair is created on first start (Docker: named
volume `jwt_keys`; outside Docker: the git-ignored `secrets/` folder).

## 8. Scope

**In scope (backend):** ticket API, AI classification, KB semantic search, AI draft reply, approve / edit /
reject API, KB management API, live status API, analytics API, Docker setup, seed data, tests, demo.
Auth extension (added 14-Dec-2026): auth microservice, staff login, change / forgot / reset password (reset email),
users, editable roles over predefined modules and rights, Super Admin, permission checks in the ticket service.

**Out of scope:** email or Slack ticket intake, customer accounts (only staff log in), self sign-up, SSO / MFA,
sending ticket replies to customers by email, multi-language support, production deployment, scaling and
monitoring.

## 9. Success metrics

| Metric | Target | Verified in |
| --- | --- | --- |
| Classification accuracy on 20 labelled sample tickets | >= 80% | BE-015 |
| AI drafts approved without edits | >= 60% | BE-013 (metric), BE-017 (demo) |
| Average AI processing time per ticket | < 60 s | BE-013, BE-015 |
| Whole stack starts with one command | `docker compose up` | BE-002, BE-016 |

## 10. Key risks

| Risk | Mitigation | Ticket |
| --- | --- | --- |
| LLM cost or rate limits | Small model, test data, retries with backoff | BE-005, BE-014 |
| Hallucinated answers | Reply only from KB sources, cite sources, human approval required | BE-007, BE-011, BE-014 |
| Long crew runtime | Background jobs plus live status | BE-009, BE-010 |

## 11. Milestones

| # | Milestone | Target | Exit criteria | Backend tickets |
| --- | --- | --- | --- | --- |
| M1 | Foundation ready | 18-Dec-2026 | Docker stack running; DB schema migrated; ticket CRUD API | BE-001 to BE-004 |
| M1b | Auth ready | TBD (auth extension) | Auth service running; login, password flows, users / roles API; ticket service protected | BE-018 to BE-023 |
| M2 | AI pipeline working | 28-Dec-2026 | Flow classifies, searches KB, drafts reply; triggered from POST /tickets; results stored | BE-005 to BE-009 |
| M3 | End-to-end with human review | 05-Jan-2027 | Status, approve/edit/reject and KB APIs ready for the UI | BE-010 to BE-012 |
| M4 | POC demo delivered | 12-Jan-2027 | Analytics, guardrails, tests (accuracy >= 80%), README and demo | BE-013 to BE-017 |

## 12. Ticket list

Each ticket has its own file in [template/](template/). Blank ticket format: [template/_TICKET_TEMPLATE.md](template/_TICKET_TEMPLATE.md).

| Ticket | Title | Day | Date | Phase | Priority | Est. h | Depends on | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [BE-001](template/BE-001-requirements-architecture.md) | Requirements, architecture and labelled sample tickets | 1 | 14-Dec-2026 | Week 1 | High | 6 | - | Done |
| [BE-002](template/BE-002-docker-compose-setup.md) | Docker Compose setup (backend + Postgres/pgvector) | 2 | 15-Dec-2026 | Week 1 | High | 6 | BE-001 | Done |
| [BE-003](template/BE-003-fastapi-skeleton.md) | FastAPI skeleton | 3 | 16-Dec-2026 | Week 1 | High | 8 | BE-002 | Done |
| [BE-004](template/BE-004-database-and-ticket-apis.md) | Database design and ticket CRUD APIs | 4 | 17-Dec-2026 | Week 1 | High | 8 | BE-003 | Done |
| [BE-005](template/BE-005-classifier-agent.md) | Ticket Classifier agent | 6 | 21-Dec-2026 | Week 2 | High | 8 | BE-001, BE-004 | Not Started |
| [BE-006](template/BE-006-knowledge-base-vector-search.md) | Knowledge base seed + pgvector search tool | 7 | 22-Dec-2026 | Week 2 | High | 8 | BE-004 | Not Started |
| [BE-007](template/BE-007-kb-searcher-reply-writer-agents.md) | KB Searcher + Reply Writer agents | 8 | 23-Dec-2026 | Week 2 | High | 8 | BE-006 | Not Started |
| [BE-008](template/BE-008-crewai-flow.md) | Assemble CrewAI Flow with routing | 9 | 24-Dec-2026 | Week 2 | High | 8 | BE-005, BE-007 | Not Started |
| [BE-009](template/BE-009-integrate-crew-with-fastapi.md) | Integrate crew with FastAPI (background job) | 10 | 28-Dec-2026 | Week 2 | High | 8 | BE-008 | Not Started |
| [BE-010](template/BE-010-ticket-status-api.md) | Ticket run status API (polling + optional SSE) | 13 | 31-Dec-2026 | Week 3 | Medium | 3 | BE-009 | Not Started |
| [BE-011](template/BE-011-review-workflow-api.md) | Approve / Edit / Reject / Resolve API | 14 | 04-Jan-2027 | Week 3 | High | 4 | BE-009 | Not Started |
| [BE-012](template/BE-012-kb-management-api.md) | KB articles CRUD API with re-embedding | 15 | 05-Jan-2027 | Week 3 | Medium | 3 | BE-006 | Not Started |
| [BE-013](template/BE-013-analytics-api.md) | Analytics summary API | 16 | 06-Jan-2027 | Week 4 | Medium | 3 | BE-011 | Done |
| [BE-014](template/BE-014-error-handling-guardrails.md) | Error handling and guardrails | 17 | 07-Jan-2027 | Week 4 | High | 6 | BE-009 | Not Started |
| [BE-015](template/BE-015-backend-testing-accuracy.md) | Pytest suite + classification accuracy run | 18 | 08-Jan-2027 | Week 4 | High | 5 | BE-014 | Not Started |
| [BE-016](template/BE-016-documentation-seed-docker.md) | README, seed script, final Docker build | 19 | 11-Jan-2027 | Week 4 | Medium | 5 | BE-015 | Not Started |
| [BE-017](template/BE-017-buffer-final-demo.md) | Buffer + final demo (backend) | 20 | 12-Jan-2027 | Week 4 | High | 4 | BE-016 | Not Started |
| | **Total (POC plan)** | | | | | **101** | | |
| [BE-018](template/BE-018-auth-service-skeleton-docker.md) | Auth service skeleton, database and Docker | - | - | Auth ext. | High | 5 | BE-002, BE-003 | Done |
| [BE-019](template/BE-019-users-roles-permissions-model.md) | Users, roles and predefined permissions: model and seed | - | - | Auth ext. | High | 5 | BE-018 | Done |
| [BE-020](template/BE-020-login-session-tokens.md) | Login, session tokens, logout and current user | - | - | Auth ext. | High | 5 | BE-019 | Done |
| [BE-021](template/BE-021-password-flows.md) | Password policy, change, forgot and reset password | - | - | Auth ext. | High | 4 | BE-020 | Done |
| [BE-022](template/BE-022-users-roles-api.md) | Users and roles management API | - | - | Auth ext. | High | 5 | BE-019, BE-020 | Done |
| [BE-023](template/BE-023-protect-ticket-service.md) | Protect the ticket service with tokens and permissions | - | - | Auth ext. | High | 3 | BE-020 | Done |
| | **Total (auth extension)** | | | | | **27** | | |

Shared plan days: Day 1, 2, 13-20 are split between backend and frontend tickets. Day 5, 11, 12 are frontend only.
