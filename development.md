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
| 1 | Foundation | BE-001, BE-002, FE-002, BE-004 | 1-4 | M1 (backend) | `feat/phase-1-foundation` | - | Ready for review |
| 2 | Frontend shell | FE-001, FE-003 | 5 | M1 | `feat/phase-2-frontend-shell` | - | Ready for review |
| 3 | AI agents | BE-005, BE-006, BE-007, BE-008 | 6-9 | - | `feat/phase-3-ai-agents` | - | Not started |
| 4 | Pipeline + review APIs | BE-009, BE-010, BE-011, BE-012 | 10, 13-15 | M2 | `feat/phase-4-pipeline-apis` | - | Not started |
| 5 | Ticket UI | FE-004, FE-005, FE-006, FE-007 | 11-14 | M3 (UI) | `feat/phase-5-ticket-ui` | - | Not started |
| 6 | KB UI + analytics | BE-013, FE-008, FE-009 | 15-16 | M3 | `feat/phase-6-kb-analytics` | - | Not started |
| 7 | Hardening + testing | BE-014, FE-010, BE-015, FE-011 | 17-18 | - | `feat/phase-7-hardening` | - | Not started |
| 8 | Docs + demo | BE-016, FE-012, BE-017, FE-013 | 19-20 | M4 | `feat/phase-8-docs-demo` | - | Not started |

**Current phase:** Phase 2 (ready for review, uncommitted on its branch). Phase 1 is pushed and waiting for Hardik's merge.
Phase 2 is stacked on Phase 1: its branch starts from `feat/phase-1-foundation` (not `main`) because it needs the
ticket API and the Docker stack. After Phase 1 merges, Phase 2 is rebased on `main` before its PR.

---

## Decisions

| Decision | Value | Decided |
| --- | --- | --- |
| Embeddings | Voyage AI `voyage-3.5-lite`, 1024 dimensions (`input_type="document"` for articles, `"query"` for search) | 2026-12-14 |
| LLM provider / model | Open: decided at Phase 3 kick-off (kept configurable in settings until then) | - |
| Hand-over | One branch + PR per phase; next phase branches from `main` after the merge | 2026-12-14 |
| Local stack | Docker (Postgres + pgvector, backend, frontend) used to verify every phase | 2026-12-14 |
| Ticket statuses | `NEW`, `AI_DRAFTED`, `ESCALATED`, `APPROVED`, `REJECTED`, `RESOLVED` | 2026-12-14 |
| Escalation rule | `priority = URGENT` or `confidence < 0.6` -> escalate to a human | 2026-12-14 |
| KB search size | top 3 articles (`KB_TOP_K=3`) | 2026-12-14 |
| Postgres image | `pgvector/pgvector:pg17`, published on `127.0.0.1:5433` (5432 is taken by a local Postgres) | 2026-12-14 |
| Embedding size | `EMBEDDING_DIM = 1024` is a code constant in `app/models/kb_article.py`, not an env var (changing it needs a migration) | 2026-12-14 |
| Build order | Backend API for a screen is always built before the screen (no invented endpoints) | 2026-12-14 |
| Commits and pushes | Claude never commits or pushes until Hardik says so, and asks before any push. Claude leaves the work uncommitted with suggested commit messages and a PR description | 2026-12-14 |

---

## Review gate (every phase)

1. **Kick-off**: Claude posts the phase scope, tickets and open questions. No code before Hardik says "go".
2. **Build** on the phase branch from the latest `main`, following both `CLAUDE.md` files:
   - docs first, core-skills + project-specific rules, header comments (`git config user.name`);
   - simple junior-level code, security checklist, `ponytail` for scope;
   - never `--no-verify`, never bypass hooks.
3. **Checks** (all must pass):
   - Backend: `cd backend && .venv/bin/ruff check . && .venv/bin/ruff format --check . && .venv/bin/pyright && .venv/bin/pytest`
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

## Phase 1: Foundation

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

## Phase 2: Frontend shell

**Tickets:** FE-001, FE-003

**Build**
- FE-001: `frontend/docs/features/screen-map.md` (screens, fields, actions, API per screen, enum labels / tones).
- FE-003: app name + `homePath` `/tickets` in `app/shared/constants/app.ts`; routes `_admin._index.tsx` (redirect),
  `_admin.tickets._index.tsx`, `_admin.tickets.new.tsx`, `_admin.tickets.$id.tsx`, `_admin.kb.tsx`,
  `_admin.dashboard.tsx` (sample dashboard moves here until Phase 6); modules `tickets/`, `kb/`;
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
- [ ] screen map `frontend/docs/features/screen-map.md` agreed, including its 3 contract points for Phase 4

## Phase 3: AI agents

**Tickets:** BE-005, BE-006, BE-007, BE-008

**Kick-off decision:** LLM provider + model. Hardik puts the keys in `backend/.env` (Claude never reads `.env`).

**Build**
- Settings + `.env.example` + README: `LLM_MODEL`, LLM key, `VOYAGE_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIM`,
  `CONFIDENCE_THRESHOLD`, `KB_TOP_K`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`.
- BE-006: `app/services/embeddings.py` (Voyage), `backend/data/kb_articles.json` (20-30 FAQ),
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

## Phase 4: Pipeline + review APIs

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

## Phase 5: Ticket UI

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

## Phase 6: KB UI + analytics

**Tickets:** BE-013, FE-008, FE-009

**Build**
- BE-013: `GET /api/analytics/summary` (all rates on the server, zeros on an empty DB).
- FE-008: `/kb` list + `EntitySheet` form + delete confirm; deep link `/kb?article=<id>`.
- FE-009: dashboard on real data (reuse `kpi-cards.tsx`, `dashboard-card.tsx`, Recharts via `ui/chart.tsx`);
  remove `modules/dashboard/sample-data.ts`.

**Hardik checks**
- [ ] KB add / edit / delete works and changes AI answers
- [ ] dashboard numbers match the analytics API

## Phase 7: Hardening + testing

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

## Phase 8: Docs + demo

**Tickets:** BE-016, FE-012, BE-017, FE-013

**Build**
- Root, backend and frontend READMEs; env tables; seed on start; `docs/demo-script.md` (5 showcase tickets);
  feature docs; clean-clone `docker compose up` run; metrics table against the success metrics.

**Hardik checks**
- [ ] fresh clone + `.env` + one command gives a seeded, working demo
- [ ] demo script runs as written; metrics table filled with real values

---

## Success metrics (from the POC plan)

| Metric | Target | Measured in |
| --- | --- | --- |
| Classification accuracy on 20 labelled tickets | >= 80% | Phase 7 |
| AI drafts approved without edits | >= 60% | Phase 6 dashboard, Phase 8 demo |
| Average AI processing time per ticket | < 60 s | Phase 3, Phase 7 |
| Whole stack starts with one command | `docker compose up` | Phase 1, Phase 8 |

## Open items

- `gh` CLI login on the dev machine is invalid: run `gh auth login -h github.com` so Claude can open PRs
  (otherwise Claude pushes and shares the PR link).
- `frontend/.claude/skills/code-guidelines/core-skills/templates/lint.md` baseline still lists 8 warnings that were
  fixed in Phase 0: refresh with `/setup-project-context`.
- Docker Desktop VM has about 3.8 GB RAM; the first frontend image build crashed the daemon once (fixed by
  installing as the `node` user instead of `chown -R node_modules`). Raise the VM memory if builds fail again.
- `frontend/app/shared/lib/upload.ts` posts to `/api/v1/uploads`, which the backend does not serve. No screen uploads
  files in this POC, so it stays unused (decide in Phase 8 whether to remove it).
- Contract points for Phase 4 (from the screen map): flat classification fields on ticket detail, `sources` for a
  deleted KB article, no time series in analytics (FE-009 shows breakdown bars instead of the trend chart).
- The `/dashboard` chunk is over 500 kB (Recharts, from the starter); revisit in FE-009.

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
