# Development plan: AI Customer Support Ticket Automation POC

This file is the single source of truth for building the POC **phase by phase**.
Claude builds one phase, hands it over as a PR, Hardik reviews and tests it, and only after Hardik's
explicit approval does the next phase start.

> **To resume after a break or a lost context:** say "continue from development.md".
> Claude reads this file, finds the phase marked **In progress** or **Ready for review** in the tracker,
> and continues from there. A phase marked **Not started** begins only after Hardik says "go".

Requirements and tickets: [backend/requirement/requirement.md](backend/requirement/requirement.md) ·
[frontend/requirement/requirement.md](frontend/requirement/requirement.md)

---

## Phase tracker

Status values: `Not started` · `Waiting for go` · `In progress` · `Ready for review` · `Changes requested` · `Done`

| Phase | Name | Tickets | Plan days | Milestone | Branch | PR | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | Project setup | BE-003 + starter, toolkits, requirements | - | - | `chore/project-setup` | #1 | Done |
| 1 | Foundation | BE-001, BE-002, FE-002, BE-004 | 1-4 | M1 (backend) | `feat/phase-1-foundation` | #2 | Done |
| 2 | Frontend shell | FE-001, FE-003 | 5 | M1 | `feat/phase-2-frontend-shell` | #3 | Done |
| 3 | Auth service | BE-018, BE-019, BE-020, BE-021, BE-022 | auth ext. | M1b (backend) | `feat/phase-3-auth-service` | #4 | Done |
| 4 | Protect ticket service + analytics API | BE-023, BE-013 (moved from Phase 10) | auth ext. | M1b (backend) | `feat/phase-4-protect-tickets` | #4 | Done |
| 5 | Theme + auth screens + dashboard | FE-014, FE-015, FE-016, FE-009 (moved from Phase 10) | auth ext. | M1b (UI) | `feat/phase-5-auth-ui` | #5 | Done |
| 6 | Users + roles UI | FE-017, FE-018 | auth ext. | M1b | `feat/phase-6-users-roles-ui` | #6 | Done |
| 7 | AI agents | BE-005, BE-006, BE-007, BE-008 | 6-9 | - | `feat/phase-7-ai-agents` | #7 | Done |
| 8 | Pipeline + review APIs | BE-009, BE-010, BE-011, BE-012 | 10, 13-15 | M2 | `feat/phase-8-pipeline-apis` | #8 | Done |
| 9 | Ticket UI | FE-004, FE-005, FE-006, FE-007 | 11-14 | M3 (UI) | `feat/phase-9-ticket-ui` | #9 | Done |
| 10 | KB UI | FE-008 (BE-013 done in Phase 4, FE-009 in Phase 5) | 15-16 | M3 | `feat/phase-10-kb-ui` | #10 | Done |
| 11 | Hardening + testing | BE-014, FE-010, BE-015, FE-011 | 17-18 | - | `feat/phase-11-hardening` | #11 | Done |
| 12 | Docs + demo | BE-016, FE-012, BE-017, FE-013 | 19-20 | M4 | `feat/phase-12-docs-demo` | - | Ready for review |

**Current phase:** Phase 12 (docs + demo) ready for review on `feat/phase-12-docs-demo` (from `main` after
PR #11; uncommitted, waiting for Hardik's OK to commit). Phases 0 to 11 are done (PR #1 to #11; Phase 2 and the
auth requirements were merged together in PR #3, Phases 3 and 4 together in PR #4 because the Phase 4 branch was
stacked on the Phase 3 commit). Live checks (Phase 7 LLM sample runs, Phase 8 manual checks, Phase 9 to 12 browser
runs, the BE-015 accuracy run, the FE-011 manual pass, the clean Docker build and the demo rehearsal) wait for
Docker and `LLM_API_KEY`; their results go into `docs/test-report.md`.

**Scope change (14-Dec-2026):** auth extension added as phases 3-6 (auth microservice, login and password flows,
users, editable roles over predefined rights, Super Admin, theme + logo, animated auth screens). The AI phases moved
from 3-8 to 7-12 without other changes. Doc changes live on branch `docs/auth-requirements` (stacked on Phase 2).

---

## Decisions

| Decision | Value | Decided |
| --- | --- | --- |
| Embeddings | Voyage AI `voyage-3.5-lite`, 1024 dimensions (`input_type="document"` for articles, `"query"` for search) | 2026-12-14 |
| LLM provider / model | Configurable: `LLM_MODEL=<provider>/<model>` + `LLM_API_KEY`; default `gemini/gemini-3.5-flash` (native client), `deepseek/...` and `openrouter/...` via CrewAI's OpenAI-compatible client; no LiteLLM | 2026-12-15 |
| Hand-over | One branch + PR per phase; next phase branches from `main` after the merge | 2026-12-14 |
| Local stack | Docker (Postgres + pgvector, backend, frontend) used to verify every phase | 2026-12-14 |
| Ticket statuses | `NEW`, `AI_DRAFTED`, `ESCALATED`, `APPROVED`, `REJECTED`, `RESOLVED` | 2026-12-14 |
| Escalation rule | `priority = URGENT` or `confidence < 0.6` -> escalate to a human | 2026-12-14 |
| KB search size | top 3 articles (`KB_TOP_K=3`) | 2026-12-14 |
| Postgres image | `pgvector/pgvector:pg17`, published on `127.0.0.1:5433` (5432 is taken by a local Postgres) | 2026-12-14 |
| CrewAI telemetry | Off (`app/agents/__init__.py`), so no ticket data goes to CrewAI | 2026-12-15 |
| Background runs | FastAPI `BackgroundTasks` behind `services/runner.py`; unfinished runs failed at startup; UI polls `/status` (no SSE) | 2026-12-21 |
| Embedding size | `EMBEDDING_DIM = 1024` is a code constant in `app/models/kb_article.py`, not an env var (changing it needs a migration) | 2026-12-14 |
| Build order | Backend API for a screen is always built before the screen (no invented endpoints) | 2026-12-14 |
| Services | Two FastAPI microservices: `backend/ticket-service/` = ticket + CrewAI service (8000), `backend/auth-service/` (8001) with its own `auth_db` | 2026-12-14 |
| Backend layout | Microservice folders inside `backend/` (like the Darvin backend): shared `CLAUDE.md`, `.claude/`, `requirement/`, `docs/` at `backend/`; same inner `app/` layout per service; one root `docker-compose.yml` | 2026-12-14 |
| Session tokens | JWT RS256 access token (15 min) + rotating refresh token (7 days), both httpOnly cookies; ticket service verifies with the public key | 2026-12-14 |
| Browser to services | One origin through the Vite dev proxy (`/api/auth`, `/api/users`, `/api/roles`, `/api/permissions` -> auth, rest -> tickets) | 2026-12-14 |
| Reset email | SMTP; Mailpit catches emails locally (UI on 8025) | 2026-12-14 |
| Real email | Gmail SMTP (port 465, SSL) from the git-ignored root `.env`; Mailpit stays the default when `SMTP_*` is unset | 2026-12-14 |
| Admin-set passwords | Add user / Super Admin reset: typed or auto-generated, emailed; user has no rights until they choose their own at `/set-password`, then logs in again; welcome email after the first change | 2026-12-14 |
| Rights | Predefined modules x rights (tickets, kb, dashboard, users, roles); roles editable; Super Admin system role has every right | 2026-12-14 |
| Default roles | Super Admin, Support Manager, Support Agent, Viewer (see backend requirement.md §4) | 2026-12-14 |
| Password policy | 8-15 characters, 1 uppercase, 1 lowercase, 1 number, 1 special; live checklist on reset / change / user create | 2026-12-14 |
| Brand | Name "SupportDesk"; Claude shows 2 colour options in FE-014, Hardik picks one | 2026-12-14 |
| Brand pick | "Teal Harbor" (brand `#0F766E`, slate neutrals); logo = mark + "SupportDesk" wordmark | 2026-12-14 |
| Page rights in the UI | Each route declares `handle.permission`; the `_admin` layout shows "No access" without it; nav items and buttons hidden by right (UX only, the services enforce) | 2026-12-14 |
| Phase order | Auth phases (3-6) before the AI phases (7-12) | 2026-12-14 |
| Roles are fixed | The roles are a predefined set: only edited (name, description, rights), never added or deleted; `roles.create` / `roles.delete` removed; no user count on the list; the name is plain text and Edit opens the editor | 2026-12-14 |
| Admin menu | Users and Roles under one parent menu "Roles & permissions" below Knowledge base | 2026-12-14 |
| Role list for user admins | `GET /api/roles` also passes with `users.view` / `users.create` / `users.edit` so the user form always has its role picker; opening or changing a role stays `roles.*` | 2026-12-14 |
| Landing page | After login the app opens `/dashboard` (KPI cards + charts on real numbers from `GET /api/analytics/summary`); logged out -> `/login` | 2026-12-14 |
| Analytics API timing | BE-013 built in Phase 4 (before the AI pipeline) so the dashboard uses real data from Phase 5; numbers stay near zero until Phases 7-8 create runs and replies | 2026-12-14 |
| Login status codes | 401 `UNAUTHENTICATED` without a valid login (the UI refreshes the session or goes to login), 403 `FORBIDDEN` without the right; 400 / 422 only for bad input | 2026-12-14 |
| Commits and pushes | Claude never commits or pushes until Hardik says so, and asks before any push. Claude leaves the work uncommitted with suggested commit messages and a PR description | 2026-12-14 |

---

## Review gate (every phase)

1. **Kick-off**: Claude posts the phase scope, tickets and open questions. No code before Hardik says "go".
2. **Build** on the phase branch from the latest `main`, following both `CLAUDE.md` files:
   - docs first, core-skills + project-specific rules, header comments (`git config user.name`);
   - simple junior-level code, security checklist, `ponytail` for scope;
   - never `--no-verify`, never bypass hooks.
3. **Checks** (all must pass):
   - Ticket service: `cd backend/ticket-service && .venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pyright && .venv/bin/pytest`
   - Auth service (from Phase 3): `cd backend/auth-service && .venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pyright && .venv/bin/pytest`
   - Frontend: `cd frontend && npm run lint && npm run typecheck && npm test`
   - Stack: `docker compose up -d`, `docker compose ps` healthy, `curl localhost:8000/health`, open `http://localhost:5173`
4. **Hand-over**: work is left **uncommitted**; Claude gives Conventional Commit messages and a PR description
   (tickets covered, what changed, how to test, known gaps, the phase's "Hardik checks" list).
   Claude commits or pushes only when Hardik says so, and always asks before a push.
   Ticket `Status` set to `Done` in the ticket files. Tracker above set to `Ready for review`.
5. **Hardik reviews and tests.** Feedback is fixed on the same branch (`Changes requested` -> `Ready for review`).
6. **Hardik merges** and says to move on. Tracker set to `Done`, log entry added, next phase set to `Waiting for go`.
7. After new functionality Claude asks whether to run `/feature-docs <feature>`.

---

## Phase 0: Project setup (Done)

- React Router starter + Claude toolkit (frontend), Claude toolkit + pre-commit hooks (backend).
- POC plan Excel split into 30 tickets (`backend/requirement/`, `frontend/requirement/`).
- FastAPI boilerplate (BE-003): settings, DB session, Alembic, request id, standard error shape, `/health`,
  shared helpers (`paginate`, `get_or_404`, `is_database_up`, `error_response`).
- UI/UX Pro Max skill, PRJ-1 to PRJ-3, `api-contract.md`, `live-updates.md` (frontend project-specific).
- Merged as PR #1.

## Phase 1: Foundation (Done)

**Tickets:** BE-001, BE-002, FE-002, BE-004

**Build**
- BE-001: `docs/architecture.md` (Mermaid: SPA -> FastAPI -> background Flow -> Postgres/pgvector, LLM, Voyage);
  confirm enums + lifecycle; `backend/data/sample_tickets.json` (20 labelled tickets, every category and priority
  at least twice, 2+ urgent, 2+ ambiguous).
- BE-002 + FE-002: root `docker-compose.yml` (Postgres with healthcheck + volume, backend waits for a healthy DB and
  runs `alembic upgrade head`, frontend dev server on 5173), `frontend/Dockerfile`, `.dockerignore`, root `.env.example`.
- BE-004: `app/models/enums.py` (`StrEnum`, stored as strings); models `Ticket`, `KbArticle` (`Vector(1024)`, JSON
  variant for SQLite tests), `AiRun`, `AgentStep`, `Reply` (all `Base, TimestampMixin`); first migration with
  `CREATE EXTENSION vector` + HNSW cosine index; ticket CRUD in `app/api/routes/tickets.py`,
  `app/services/ticket_service.py`, `app/schemas/ticket.py`.
- Reuse: `DbSession`, `Pagination` (`app/api/deps.py`), `paginate()` (`app/utils/pagination.py`),
  `get_or_404()` (`app/utils/db.py`), `NotFoundError`, `Page` / `BaseSchema` (`app/schemas/common.py`).

**Hardik checks**
- [ ] `docker compose up` starts 3 healthy containers
- [ ] `http://localhost:8000/docs` shows ticket CRUD
- [ ] create / list (filters, sort, paging) / get / delete work
- [ ] invalid input returns 422 with `field_errors`
- [ ] tables and the `vector` extension exist in Postgres
  (`docker compose exec postgres psql -U postgres -d support_automation -c "\dx" -c "\dt"`)
- [ ] deleting a ticket also deletes its runs, steps and replies (covered by tests)

## Phase 2: Frontend shell (Done)

**Tickets:** FE-001, FE-003

**Build**
- FE-001: `frontend/docs/features/screen-map.md` (screens, fields, actions, API per screen, enum labels / tones).
- FE-003: app name + `homePath` `/tickets` in `app/shared/constants/app.ts`; routes `_admin._index.tsx` (redirect),
  `_admin.tickets._index.tsx`, `_admin.tickets.new.tsx`, `_admin.tickets.$id.tsx`, `_admin.kb.tsx`,
  `_admin.dashboard.tsx` (sample dashboard moves here until Phase 10); modules `tickets/`, `kb/`;
  sidebar in `app/shared/constants/nav.ts`; `app/shared/lib/api.ts` (`apiGet/Post/Put/Delete`, error body ->
  `ApiError`, `API_URL` moved from `upload.ts`); `app/shared/lib/api-types.ts`; labels / tones in
  `app/shared/constants/status.ts`.
- Reuse: `PageHeader`, `EmptyState`, `StatusScreen`, `ApiError` / `parseError`; rules in
  `frontend/.claude/skills/code-guidelines/project-specific/templates/api-contract.md`.

**Hardik checks**
- [ ] all 5 routes reachable from the sidebar; `/` redirects to `/tickets`
- [ ] breadcrumbs and tab titles correct
- [ ] api client test maps a server error to `ApiError`
- [ ] a failing page shows the error inside the shell with "Try again" (covered by `_admin.test.tsx`)
- [ ] screen map `frontend/docs/features/screen-map.md` agreed, including its 3 contract points for Phase 8

## Phase 3: Auth service (Done)

**Tickets:** BE-018, BE-019, BE-020, BE-021, BE-022

**Kick-off check:** the auth decisions above were confirmed by Hardik's "go" on 2026-12-14.

**Build**
- BE-018: `backend/auth-service/` with the ticket-service boilerplate; `auth_db` created by a Postgres init script; Compose
  services `auth-service` (8001) and `mailpit` (8025); RS256 key pair auto-created on first start into the named
  volume `jwt_keys` (replaces `scripts/generate-jwt-keys.sh`, see BE-018); hooks cover `backend/auth-service/`.
- BE-019: models `User`, `Role`, `Permission`, `role_permissions`, `RefreshToken`, `PasswordResetToken`;
  `app/core/permissions.py` (fixed modules x rights); idempotent seed (permissions, Super Admin role, default
  roles, first Super Admin user from `.env`).
- BE-020: login (lockout 5 tries / 15 min), refresh (rotation + reuse detection), logout, me;
  `CurrentUser` + `require_permission`.
- BE-021: password policy function; change / forgot / reset password; reset email via SMTP.
- BE-022: users CRUD, roles CRUD, `GET /api/permissions`; last-Super-Admin and system-role protections.

**Hardik checks**
- [ ] `docker compose up`: postgres, ticket-service, auth-service, frontend, mailpit all healthy
- [ ] Swagger `http://localhost:8001/docs`: log in as the seeded Super Admin, `me` shows every permission
- [ ] 5 wrong passwords lock the account; forgot password email arrives in Mailpit; the link works once
- [ ] passwords breaking any rule (8-15, upper, lower, number, special) are rejected
- [ ] Super Admin role cannot be edited / deleted; the last Super Admin cannot be removed
- [ ] `secrets/` and `.env` never show in `git status`

## Phase 4: Protect ticket service (Done)

**Tickets:** BE-023, BE-013 (moved here from Phase 10)

**Build**
- `backend/ticket-service/app/core/auth.py` (verify the cookie token with the public key), `require_permission` dependency,
  rights on every ticket endpoint per BE-023's table; test key pair fixture; 401 / 403 tests.
- Login required on the whole `/api` router; a test fails when an `/api` route has no permission row.
- BE-013: `GET /api/analytics/summary` (`dashboard.view`), all rates on the server, zeros on an empty DB.
- Compose: ticket service mounts `jwt_keys` read-only and starts after the auth service is healthy.

**Hardik checks**
- [ ] ticket endpoints return 401 without login and 403 without the right
- [ ] with a Super Admin token everything still works (Swagger / curl with the cookie)
- [ ] a Viewer can list and open tickets and read the summary, but gets 403 on create and delete
- [ ] `GET /api/analytics/summary` returns every enum key and zeros on an empty DB

## Phase 5: Theme + auth screens (Done)

**Tickets:** FE-014, FE-015, FE-016, FE-009 (moved here from Phase 10)

**Kick-off:** Claude shows 2 colour options (UI/UX Pro Max) and the logo; Hardik picks.

**Build**
- FE-014: tokens in `app/styles/app.css` (light + dark), `public/logo.svg`, favicon, `BrandLogo`.
- FE-015: `modules/auth/pages/` for login, forgot, reset and change password screens; split auth layout
  with animations (CSS / `tw-animate-css`, reduced motion respected); `PASSWORD_RULES` length 8-15 with the live
  `PasswordChecklist`.
- FE-009: `/dashboard` is the landing page after login (`APP.homePath`); KPI cards + charts read
  `GET /api/analytics/summary` (reuse `kpi-cards.tsx`, `dashboard-card.tsx`, Recharts); remove `sample-data.ts`.
- FE-016: Vite proxy + Compose wiring; `_admin.tsx` loader with `/api/auth/me` and login redirect; refresh-and-retry
  in `api.ts`; `can()` permission helper; nav / pages / buttons by right; header user menu (change password, log out).

**Hardik checks**
- [ ] colours and logo approved; light and dark both readable
- [ ] login, forgot, reset and change password work end to end (reset email from Mailpit); animations smooth
- [ ] the checklist shows every rule live while typing on reset / change password
- [ ] logged out -> any page goes to login and back after login; a Viewer sees no create / delete buttons
- [ ] after login the dashboard opens; its numbers match `GET /api/analytics/summary`

## Phase 6: Users + roles UI

**Tickets:** FE-017, FE-018

**Build**
- FE-017: `/users` list (search, role, active, paging in URL), `EntitySheet` create / edit, delete confirm.
- FE-018: `/roles` list (fixed roles, Edit only), role editor with the modules x rights grid, Super Admin read-only;
  Users and Roles under the "Roles & permissions" menu below Knowledge base.
- Review add-on: generated or typed first password, login-details email, forced change at first login
  (`/set-password`), welcome email, Super Admin password reset with email, branded HTML emails, Gmail SMTP.

**Hardik checks**
- [ ] create a user with a role, log in as them, see only what the role allows
- [ ] change a role's rights; the user sees the change within 15 minutes (or after logging in again)
- [ ] error cases: duplicate email, last Super Admin, Super Admin locked; roles can only be edited (no add / delete)
- [ ] add a user with "Generate a password": the email arrives with the login details; the first login goes to
      `/set-password`; after saving, log in with the new password and the welcome email arrives
- [ ] as Super Admin, reset a user's password: the new one is emailed and their old sessions end

## Phase 7: AI agents

**Tickets:** BE-005, BE-006, BE-007, BE-008

**Kick-off decision:** LLM provider + model. Hardik puts the keys in `backend/ticket-service/.env` (Claude never reads `.env`).

**Build**
- Settings + `.env.example` + README: `LLM_MODEL`, LLM key, `VOYAGE_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIM`,
  `CONFIDENCE_THRESHOLD`, `KB_TOP_K`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`.
- BE-006: `app/services/embeddings.py` (Voyage), `backend/ticket-service/data/kb_articles.json` (20-30 FAQ),
  `python -m app.scripts.seed_kb` (idempotent), `search_kb()` (cosine), CrewAI `KBSearchTool`, `POST /api/kb/search`.
- BE-005 / BE-007: agents + tasks in `app/agents/config/{agents,tasks}.yaml`; Pydantic outputs
  `ClassificationResult`, `KBSearchResult`, `DraftReply`; cited ids must be a subset of searched ids.
- BE-008: `TicketFlow` with router (URGENT or low confidence -> escalate, else search + write), `on_step` callback,
  sample runner script.
- Tests mock LLM + embedder; pgvector ranking tests run only when `TEST_DATABASE_URL` is set.

**Hardik checks**
- [ ] seed loads the KB articles; rerun creates no duplicates
- [ ] "I forgot my password" returns the password reset article first
- [ ] Flow over 20 samples: urgent / ambiguous escalated, others drafted with sources
- [ ] first accuracy reading and timing printed

## Phase 8: Pipeline + review APIs

**Tickets:** BE-009, BE-010, BE-011, BE-012

**Build**
- BE-009: `app/services/runner.py` (background job with its own `SessionLocal()`); `POST /api/tickets` starts the
  run; steps persisted; ticket -> `AI_DRAFTED` / `ESCALATED`; errors -> run `FAILED`; stale `RUNNING` runs failed at
  startup; ticket detail returns classification, latest run, reply, sources.
- BE-010: `GET /api/tickets/{id}/status` (light payload for polling; SSE optional).
- BE-011: `approve` (optional edited body -> `edited`), `reject` (reason), `resolve`; transition table in
  `app/services/ticket_status.py`; 409 `INVALID_STATUS_TRANSITION`.
- BE-012: KB articles CRUD with re-embedding, `DUPLICATE_TITLE`, `EMBEDDING_FAILED`.

**Hardik checks**
- [ ] create ticket -> status moves QUEUED -> RUNNING -> DONE (Swagger / curl)
- [ ] approve, edit + approve, reject, resolve follow the status rules; invalid transition -> 409
- [ ] editing a KB article changes search results

## Phase 9: Ticket UI

**Tickets:** FE-004, FE-005, FE-006, FE-007

**Build**
- List (`DataTable` + `use-column`, filters / sort / paging in URL), create form (`TextField`, `TextareaField`,
  `applyFieldErrors`), detail page (classification card, sources, draft, escalation banner), live tracker
  (`useRunStatus` per `project-specific/templates/live-updates.md`), review actions (`ConfirmDialog`, reject dialog,
  edit mode, resolve).
- Reuse: `DataTable`, `ListToolbar`, `FilterSelect`, `ListShell`, `useTableState`, `StatusBadge`, `ConfirmDialog`,
  `toastError`; UI/UX Pro Max workflow; PRJ-1 to PRJ-3.

**Hardik checks**
- [ ] create -> steps update live -> draft appears -> approve / edit / reject -> resolve
- [ ] loading, empty and error states on every screen
- [ ] keyboard only works; layout fine at 360px width

## Phase 10: KB UI

**Tickets:** FE-008 (BE-013 moved to Phase 4, FE-009 to Phase 5)

**Build**
- BE-013: done in Phase 4; FE-009 (dashboard on real data): done in Phase 5.
- FE-008: `/kb` list + `EntitySheet` form + delete confirm; deep link `/kb?article=<id>`.

**Hardik checks**
- [ ] KB add / edit / delete works and changes AI answers
- [ ] dashboard numbers move once real AI runs and reviews exist

## Phase 11: Hardening + testing

**Tickets:** BE-014, FE-010, BE-015, FE-011

**Build**
- LLM timeout + retries, whole-run timeout, `POST /api/tickets/{id}/rerun`, invalid output or ungrounded draft ->
  escalate, prompt-injection guard; failed-run banner + "Retry AI" in the UI; form limits match the server.
- `python -m app.scripts.accuracy_report` -> `docs/test-report.md` (accuracy, confusion table, timing);
  frontend smoke tests of every main flow.

**Hardik checks**
- [ ] classification accuracy >= 80% (or the gap documented with the cause)
- [ ] average AI processing time < 60 s
- [ ] a failed run shows the banner and "Retry AI" recovers it

## Phase 12: Docs + demo

**Tickets:** BE-016, FE-012, BE-017, FE-013

**Build**
- Root, backend and frontend READMEs; env tables; seed on start; `docs/demo-script.md` (5 showcase tickets);
  feature docs; clean-clone `docker compose up` run; metrics table against the success metrics.

**Hardik checks**
- [ ] fresh clone + `.env` + one command gives a seeded, working demo
- [ ] demo script runs as written; metrics table filled with real values

---

## Success metrics (from the POC plan)

Actual values: `docs/test-report.md` > Results vs success metrics.

| Metric | Target | Measured in |
| --- | --- | --- |
| Classification accuracy on 20 labelled tickets | >= 80% | Phase 11 |
| AI drafts approved without edits | >= 60% | Phase 10 dashboard, Phase 12 demo |
| Average AI processing time per ticket | < 60 s | Phase 7, Phase 11 |
| Whole stack starts with one command | `docker compose up` | Phase 1, Phase 12 |
| Every endpoint and screen respects the user's rights | 401 / 403 tested, UI hides forbidden actions | Phase 4, Phase 5, Phase 6 |

## Open items

- `gh` CLI login on the dev machine is invalid: run `gh auth login -h github.com` so Claude can open PRs
  (otherwise Claude pushes and shares the PR link).
- `frontend/.claude/skills/code-guidelines/core-skills/templates/lint.md` baseline still lists 8 warnings that were
  fixed in Phase 0: refresh with `/setup-project-context`.
- Docker Desktop VM has about 3.8 GB RAM; the first frontend image build crashed the daemon once (fixed by
  installing as the `node` user instead of `chown -R node_modules`). Raise the VM memory if builds fail again.
- `frontend/app/shared/lib/upload.ts` posts to `/api/v1/uploads`, which the backend does not serve. No screen uploads
  files in this POC, so it stays unused (kept in Phase 12: it is starter code used by `FileUpload`; remove both when no
  upload screen is planned).
- Contract points from the screen map: all settled (flat classification fields and deleted sources in BE-009, no
  analytics time series in FE-009).
- pip-audit ignores CVE-2026-137940 (Pillow 13.0.0, via crewai -> pdfplumber, no fixed release on 2026-12-22;
  our code never opens images or PDFs). Remove `--ignore-vuln` from `.pre-commit-config.yaml` once Pillow ships a fix.
- Production has no Vite proxy: a deploy needs a reverse proxy with the same `/api` split (Phase 12 docs).

## Progress log

| Date | Phase | Event |
| --- | --- | --- |
| 2026-12-14 | 0 | Setup branch committed and merged as PR #1 |
| 2026-12-14 | - | Phased plan approved; `development.md` created |
| 2026-12-14 | 1 | Kick-off posted, waiting for "go" |
| 2026-12-14 | 1 | "go" received, defaults confirmed, work started on `feat/phase-1-foundation` |
| 2026-12-14 | 1 | Built: architecture doc, 20 sample tickets, 5 models + first migration, ticket CRUD, Docker Compose stack; 45 tests, ruff, pyright clean; stack verified healthy |
| 2026-12-14 | 1 | Ready for review |
| 2026-12-14 | 1 | Feature doc `backend/docs/features/tickets.md` added; Hardik committed it (`d6da496`) and pushed the branch |
| 2026-12-14 | 2 | "go" received; branch `feat/phase-2-frontend-shell` created from `feat/phase-1-foundation` (stacked) |
| 2026-12-14 | - | New rule: no commit or push until Hardik says so |
| 2026-12-14 | 2 | Built: screen map, app identity, 5 routes + `/` redirect, sidebar, API client + types, enum labels / tones, shell error boundary; 75 tests, lint, typecheck, build clean; served by the Docker frontend |
| 2026-12-14 | 2 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-14 | 1 | Merged as PR #2 |
| 2026-12-14 | 2 | Hardik committed Phase 2 (`a6f6055`); PR to `main` pending |
| 2026-12-14 | - | Scope change: auth extension (BE-018 to BE-023, FE-014 to FE-018) added as phases 3-6; AI phases renumbered to 7-12; requirements updated on branch `docs/auth-requirements` |
| 2026-12-14 | 2 | Merged to `main` in PR #3 (together with the auth requirements) |
| 2026-12-14 | 3 | "go" received; auth decisions confirmed; branch `feat/phase-3-auth-service` created from `main` |
| 2026-12-14 | 3 | Built: `auth-service/` (login + lockout, refresh rotation + reuse detection, logout, me, change / forgot / reset password, users + roles CRUD, permissions grid, idempotent seed), first `auth_db` migration, Compose `postgres-init` + `auth-service` + `mailpit`, hooks for `auth-service/`; 96 tests, ruff, pyright, pip-audit clean; migration + full flow verified in Docker |
| 2026-12-14 | 3 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-14 | 3 | Restructure asked by Hardik: `backend/` now holds both microservices, `backend/ticket-service/` (moved with `git mv`) and `backend/auth-service/`; Compose, hooks, Husky, docs and tickets updated; venvs rebuilt; both test suites, hooks and Docker re-verified |
| 2026-12-14 | 3 | Hardik committed Phase 3 (`cfadeff`) |
| 2026-12-14 | 4 | "go" received; Hardik chose: dashboard as the landing page on real data (BE-013 moved here), 401 / 403 as planned, colour pick before Phase 5; branch `feat/phase-4-protect-tickets` created from `cfadeff` (stacked) |
| 2026-12-14 | 4 | Built: token check with the public key, login on all of `/api`, rights per endpoint, analytics summary API, Compose key volume; 82 tests, ruff, pyright, pip-audit clean; verified in Docker with real Super Admin and Viewer logins |
| 2026-12-14 | 4 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-14 | 4 | Hardik committed Phase 4 (`2c2eaa0`) |
| 2026-12-14 | 3, 4 | Merged to `main` in PR #4 (`391b3ee`): branch `feat/phase-4-protect-tickets` with `cfadeff` (Phase 3) and `2c2eaa0` (Phase 4) |
| 2026-12-14 | 5 | "go" received; branch `feat/phase-5-auth-ui` created from `2c2eaa0` (stacked); 2 colour options shown on a design canvas, Hardik picked "Teal Harbor" with mark + wordmark |
| 2026-12-14 | 5 | Built: Teal Harbor tokens + logo, login / forgot / reset / change password with animations, Vite proxy, session guard with refresh-and-retry, rights on nav / pages / buttons, user menu, dashboard on the real analytics API; 125 tests, lint, typecheck, build clean; verified through the proxy in Docker with real Super Admin and Viewer logins |
| 2026-12-14 | 5 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-14 | 5 | Hardik committed Phase 5 (`1821a6d`) |
| 2026-12-14 | 5 | Merged to `main` in PR #5 (`a2ff46a`) |
| 2026-12-14 | 6 | "go" received; branch `feat/phase-6-users-roles-ui` created from `1821a6d` (stacked); Hardik chose: role list readable with `users.*` (small auth-service change) |
| 2026-12-14 | 6 | Built: `/users` (filters, sort, paging in the URL, add / edit sheet with role picker and password checklist, delete), `/roles` list + editor with the rights grid, Super Admin read-only, nav by right, `toListParams` + `useDeleteConfirm` helpers; auth-service `require_any_permission`; 147 frontend tests, 97 auth-service tests, lint, typecheck, build clean |
| 2026-12-14 | 6 | Review feedback: rights grid alignment fixed; roles are a fixed set (no add / delete in UI and API, `roles.create` / `roles.delete` removed, seed deletes removed rights); Edit button instead of name link; no user count; "Roles & permissions" parent menu below Knowledge base; 150 frontend and 97 auth-service tests pass |
| 2026-12-14 | 6 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-14 | 6 | Review add-on: generated / typed first password with login email, `must_change_password` (migration `b7c41e2f9a10`, no rights until changed), `/set-password` screen, welcome email, Super Admin reset (`POST /api/users/{id}/reset-password`), HTML email templates with copyright, SMTP SSL for Gmail; 116 auth-service and 162 frontend tests pass |
| 2026-12-15 | 6 | Hardik committed Phase 6 (`de4ef15`, `1c0bbfd`); merged to `main` in PR #6 (`cd03c7c`) |
| 2026-12-15 | 7 | "go" received; branch `feat/phase-7-ai-agents` created from `main`; Hardik chose a configurable LLM (Gemini, DeepSeek or OpenRouter) and Voyage AI for embeddings |
| 2026-12-15 | 7 | Built: 24 KB articles, Voyage client (429 retry), idempotent seed, pgvector search + `POST /api/kb/search`, `KBSearchTool`, 3 agents with YAML prompts and Pydantic outputs, source checks in code, `TicketFlow` with escalation routing and `on_step`, 3 sample scripts; CrewAI telemetry off; ticket-service pydantic pin lowered to 2.12 for CrewAI; filelock pinned >= 4.3 (pip-audit) |
| 2026-12-15 | 7 | Verified: ruff, pyright, all ticket-service tests (fake LLM, no API calls); Docker image rebuilt; seed loaded 24 articles, rerun 24 unchanged; "I forgot my password" returns the reset article first. LLM sample runs pending `LLM_API_KEY` |
| 2026-12-15 | 7 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-21 | 7 | Hardik committed Phase 7 (`d09d371`); merged to `main` in PR #7 (`c0fc6b6`). Live LLM runs still pending `LLM_API_KEY` |
| 2026-12-21 | 8 | "go" received; branch `feat/phase-8-pipeline-apis` created from `main` |
| 2026-12-21 | 8 | Built: background AI run on ticket create (`runner.py`, step rows committed live, restart cleanup), ticket detail with run / reply / sources, `GET /status`, approve / reject / resolve with one transition table, KB articles CRUD with re-embedding and duplicate-title check; permission table covers all 15 `/api` routes |
| 2026-12-21 | 8 | Verified: ruff, pyright, all ticket-service tests (fake Flow and embedder). Docker down, so manual checks pending |
| 2026-12-21 | 8 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-21 | 8 | Hardik committed Phase 8 (`f319081`); merged to `main` in PR #8 (`7f25453`) |
| 2026-12-21 | 9 | "go" received; branch `feat/phase-9-ticket-ui` created from `main` |
| 2026-12-21 | 9 | Built: ticket list (filters / sort / paging in URL), New ticket form, detail page (message, classification, sources, banners), live AI tracker (`useRunStatus` per live-updates rules), review panel (approve, edit + approve, reject with reason, resolve, 409 reload); route files now re-export `clientLoader`; `useTableState` accepts `_` in sort fields |
| 2026-12-21 | 9 | Verified: ESLint (0 warnings), typecheck, all frontend tests, Prettier. Browser run with a live AI pipeline pending Docker and `LLM_API_KEY` |
| 2026-12-21 | 9 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-21 | 9 | Hardik committed Phase 9 (`990df8a`); merged to `main` in PR #9 (`dd42c6f`) |
| 2026-12-21 | 10 | "go" received; branch `feat/phase-10-kb-ui` created from `main` (the plan's branch name `feat/phase-10-kb-analytics` shortened: analytics was done in Phase 5) |
| 2026-12-21 | 10 | Built: `/kb` list (search, category, paging in URL), add / edit sheet ("Saving and indexing...", read-only without `kb.edit`), delete confirm, `DUPLICATE_TITLE` on title, `EMBEDDING_FAILED` toast, deep link `?article=<id>`; ticket sources link to it |
| 2026-12-21 | 10 | Verified: ESLint (0 warnings), typecheck, Prettier, all 205 frontend tests. Browser run pending Docker |
| 2026-12-21 | 10 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-22 | 10 | Hardik committed Phase 10 (`75f30f6`); merged to `main` in PR #10 (`afec620`) |
| 2026-12-22 | 11 | "go" received; branch `feat/phase-11-hardening` created from `main` |
| 2026-12-22 | 11 | Found: CrewAI's Gemini client ignores `timeout` / `max_retries`, so Gemini calls had no retry or time limit |
| 2026-12-22 | 11 | Built: retries per agent step with backoff, whole-run timeout, unreadable classification and ungrounded draft escalate, `POST /rerun`, `latest_run_status`, request body limits, run / request ids in runner logs, accuracy report script; UI "AI failed" badge, "Retry AI", trimmed length rules; `docs/test-report.md` |
| 2026-12-22 | 11 | Verified: ruff, pyright, ticket-service 262 passed (1 skipped), auth-service 116, frontend 210 + ESLint + typecheck. Accuracy run and manual pass pending Docker and `LLM_API_KEY` |
| 2026-12-22 | 11 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
| 2026-12-22 | 11 | pre-push pip-audit blocked on CVE-2026-137940 (Pillow, no fix); Hardik chose to ignore that one CVE in the ticket-service hook |
| 2026-12-22 | 11 | Hardik committed Phase 11 (`40731e4`, hook fix `28a5e67`); merged to `main` in PR #11 (`0e038b5`) |
| 2026-12-22 | 12 | "go" received; branch `feat/phase-12-docs-demo` created from `main` |
| 2026-12-22 | 12 | Built: `seed_kb --if-empty` run on start in Compose (seeds only an empty KB, skips without `VOYAGE_API_KEY`, never blocks the API); root README rewrite; backend / frontend README updates; `docs/demo-script.md` (5 showcase tickets, KB, dashboard); dashboard feature doc; metrics, lessons learned and next steps in `docs/test-report.md` |
| 2026-12-22 | 12 | Verified: ruff, ruff format, pyright, ticket-service 265 passed (1 skipped), Prettier on frontend docs, no em dash. Clean Docker build and rehearsal pending Docker and API keys |
| 2026-12-22 | 12 | Ready for review (uncommitted, waiting for Hardik's OK to commit) |
