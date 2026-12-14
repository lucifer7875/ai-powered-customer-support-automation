# Backend Requirements: AI Customer Support Ticket Automation (POC)

Source: `Customer Support Ticket Automation POC Plan.xlsx` (sheets Overview, Plan, Milestones, Settings).
Frontend counterpart: [../../frontend/requirement/requirement.md](../../frontend/requirement/requirement.md)

| Item | Value |
| --- | --- |
| Project | POC: AI Customer Support Ticket Automation |
| Developer | Hardik Rajput (sole developer) |
| Duration | 20 working days, 14-Dec-2026 to 12-Jan-2027 |
| Holidays skipped | 25-Dec-2026 (Christmas Day), 01-Jan-2027 (New Year's Day) |
| Backend stack | FastAPI (Python) · CrewAI (agents + Flow) · PostgreSQL + pgvector · SQLAlchemy + Alembic · Docker Compose |
| Backend effort | 101 of 160 planned hours (17 tickets) |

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

## 5. Database tables

| Table | Key columns |
| --- | --- |
| `tickets` | id, customer_name, customer_email, subject, body, status, category, priority, sentiment, confidence, classification_reasoning, created_at, updated_at |
| `kb_articles` | id, title, content, category, embedding `vector(EMBEDDING_DIM)`, created_at, updated_at |
| `ai_runs` | id, ticket_id, status, error_message, started_at, finished_at, duration_ms, escalated (bool) |
| `agent_steps` | id, run_id, agent, state, output (JSONB), started_at, finished_at |
| `replies` | id, ticket_id, run_id, draft_body, final_body, source_article_ids, edited (bool), review_action, reject_reason, reviewed_at |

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

## 8. Scope

**In scope (backend):** ticket API, AI classification, KB semantic search, AI draft reply, approve / edit /
reject API, KB management API, live status API, analytics API, Docker setup, seed data, tests, demo.

**Out of scope:** email or Slack ticket intake, real customer authentication and roles, sending emails to
customers, multi-language support, production deployment, scaling and monitoring.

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
| M2 | AI pipeline working | 28-Dec-2026 | Flow classifies, searches KB, drafts reply; triggered from POST /tickets; results stored | BE-005 to BE-009 |
| M3 | End-to-end with human review | 05-Jan-2027 | Status, approve/edit/reject and KB APIs ready for the UI | BE-010 to BE-012 |
| M4 | POC demo delivered | 12-Jan-2027 | Analytics, guardrails, tests (accuracy >= 80%), README and demo | BE-013 to BE-017 |

## 12. Ticket list

Each ticket has its own file in [template/](template/). Blank ticket format: [template/_TICKET_TEMPLATE.md](template/_TICKET_TEMPLATE.md).

| Ticket | Title | Day | Date | Phase | Priority | Est. h | Depends on | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [BE-001](template/BE-001-requirements-architecture.md) | Requirements, architecture and labelled sample tickets | 1 | 14-Dec-2026 | Week 1 | High | 6 | - | Not Started |
| [BE-002](template/BE-002-docker-compose-setup.md) | Docker Compose setup (backend + Postgres/pgvector) | 2 | 15-Dec-2026 | Week 1 | High | 6 | BE-001 | Not Started |
| [BE-003](template/BE-003-fastapi-skeleton.md) | FastAPI skeleton | 3 | 16-Dec-2026 | Week 1 | High | 8 | BE-002 | Not Started |
| [BE-004](template/BE-004-database-and-ticket-apis.md) | Database design and ticket CRUD APIs | 4 | 17-Dec-2026 | Week 1 | High | 8 | BE-003 | Not Started |
| [BE-005](template/BE-005-classifier-agent.md) | Ticket Classifier agent | 6 | 21-Dec-2026 | Week 2 | High | 8 | BE-001, BE-004 | Not Started |
| [BE-006](template/BE-006-knowledge-base-vector-search.md) | Knowledge base seed + pgvector search tool | 7 | 22-Dec-2026 | Week 2 | High | 8 | BE-004 | Not Started |
| [BE-007](template/BE-007-kb-searcher-reply-writer-agents.md) | KB Searcher + Reply Writer agents | 8 | 23-Dec-2026 | Week 2 | High | 8 | BE-006 | Not Started |
| [BE-008](template/BE-008-crewai-flow.md) | Assemble CrewAI Flow with routing | 9 | 24-Dec-2026 | Week 2 | High | 8 | BE-005, BE-007 | Not Started |
| [BE-009](template/BE-009-integrate-crew-with-fastapi.md) | Integrate crew with FastAPI (background job) | 10 | 28-Dec-2026 | Week 2 | High | 8 | BE-008 | Not Started |
| [BE-010](template/BE-010-ticket-status-api.md) | Ticket run status API (polling + optional SSE) | 13 | 31-Dec-2026 | Week 3 | Medium | 3 | BE-009 | Not Started |
| [BE-011](template/BE-011-review-workflow-api.md) | Approve / Edit / Reject / Resolve API | 14 | 04-Jan-2027 | Week 3 | High | 4 | BE-009 | Not Started |
| [BE-012](template/BE-012-kb-management-api.md) | KB articles CRUD API with re-embedding | 15 | 05-Jan-2027 | Week 3 | Medium | 3 | BE-006 | Not Started |
| [BE-013](template/BE-013-analytics-api.md) | Analytics summary API | 16 | 06-Jan-2027 | Week 4 | Medium | 3 | BE-011 | Not Started |
| [BE-014](template/BE-014-error-handling-guardrails.md) | Error handling and guardrails | 17 | 07-Jan-2027 | Week 4 | High | 6 | BE-009 | Not Started |
| [BE-015](template/BE-015-backend-testing-accuracy.md) | Pytest suite + classification accuracy run | 18 | 08-Jan-2027 | Week 4 | High | 5 | BE-014 | Not Started |
| [BE-016](template/BE-016-documentation-seed-docker.md) | README, seed script, final Docker build | 19 | 11-Jan-2027 | Week 4 | Medium | 5 | BE-015 | Not Started |
| [BE-017](template/BE-017-buffer-final-demo.md) | Buffer + final demo (backend) | 20 | 12-Jan-2027 | Week 4 | High | 4 | BE-016 | Not Started |
| | **Total** | | | | | **101** | | |

Shared plan days: Day 1, 2, 13-20 are split between backend and frontend tickets. Day 5, 11, 12 are frontend only.
