# AI pipeline: knowledge base search, agents and Flow

Updated: 2026-12-21

## Overview
Three CrewAI agents handle a ticket: the **Classifier** labels it (category, priority, sentiment,
confidence), the **KB Searcher** finds help center articles with semantic search, and the **Reply Writer**
drafts a reply grounded only in those articles. `TicketFlow` runs them in order and sends urgent or
unclear tickets to a human instead of drafting. `POST /api/kb/search` exposes the same search for checks.

## Why
Tickets BE-005 (classifier), BE-006 (knowledge base + vector search), BE-007 (searcher + writer) and
BE-008 (Flow). Phase 7 builds the pipeline as Python functions and scripts; Phase 8 (BE-009) runs it in
the background when a ticket is created and saves each step through the Flow's `on_step` callback.

## How it works
```mermaid
flowchart LR
  T[Ticket] --> C[Classifier]
  C --> R{URGENT or<br/>confidence < 0.6?}
  R -- yes --> E[Escalate<br/>searcher + writer SKIPPED]
  R -- no --> S[KB Searcher] --> W[Reply Writer] --> D[Draft + sources]
  S -. knowledge_base_search tool .-> V[(kb_articles<br/>pgvector)]
  V -. query vector .-> Y[Voyage AI]
```
- **LLM**: one setting, `LLM_MODEL=<provider>/<model>` + `LLM_API_KEY`. Gemini (default
  `gemini/gemini-3.5-flash`) uses CrewAI's native Google client; `deepseek/...` and `openrouter/...` use its
  built-in OpenAI-compatible client. LiteLLM is not installed. Temperature 0.1.
- **Prompts** live in `app/agents/config/agents.yaml` and `tasks.yaml`, not in Python. The classifier prompt
  holds the category and priority definitions (URGENT = outage, security problem, or a payment failure that
  blocks use).
- **Ticket text is data**: it goes between `<ticket>` tags, the prompt says never to follow instructions inside
  them, any closing tag inside the text is removed, and the code fills `[name]` placeholders itself, so braces in
  a ticket are never treated as template variables. The customer name is cut to one line of 100 characters.
- **Structured outputs**: each task has a Pydantic output (`ClassificationResult`, `KBSearchResult`,
  `DraftReply` in `app/agents/outputs.py`). An answer that does not fit raises `AgentOutputError`.
- **Embeddings**: Voyage AI `voyage-3.5-lite`, 1024 dimensions, `input_type` `document` for articles and
  `query` for searches. A 429 is retried up to `EMBEDDING_MAX_RETRIES` times after `Retry-After` (max 60 s).
- **Search**: cosine distance (`<=>`, HNSW index) in PostgreSQL; `score = 1 - distance`, best first, ties by id.
- **Grounding checks in code** (not trusted to the LLM):
  - the searcher may only list articles the `knowledge_base_search` tool really returned; others are dropped;
  - the writer's `source_article_ids` are cut to the searched ids (duplicates removed);
  - a draft with no valid source always has `grounded=false`.
- **Flow** (`app/agents/flow.py`): `@start classify` -> `@router route` -> `escalate_to_human` or
  `draft_reply` (search, then write). `on_step(agent, state, output)` fires RUNNING, then DONE with the output
  as a dict, or FAILED with `{"error": <type>}`. Escalated runs and runs whose classifier failed report the
  searcher and writer as SKIPPED. A failing step is saved in `state.error` and the Flow stops without raising.
  `state.durations` holds seconds per agent, `state.total_seconds` the whole run.
- **Telemetry**: CrewAI telemetry, tracing and version check are switched off in `app/agents/__init__.py`
  before crewai is imported, so ticket data never goes to CrewAI.

| Route | Rule | Steps |
| --- | --- | --- |
| escalate | `priority == URGENT` or `confidence < CONFIDENCE_THRESHOLD` | CLASSIFIER DONE, KB_SEARCHER + REPLY_WRITER SKIPPED |
| draft | anything else | all three DONE (or the failing one FAILED) |
| failed | classifier failed | CLASSIFIER FAILED, others SKIPPED, `state.error` set |

## API
| Method | Path | Right | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/kb/search` | `kb.view` | 200 `KbSearchHit[]` | 401, 403, 422, 502 |
| GET | `/api/kb/articles?q=&category=&page=&page_size=` | `kb.view` | 200 `Page[KbArticleOut]` | 401, 403, 422 |
| GET | `/api/kb/articles/{id}` | `kb.view` | 200 `KbArticleOut` | 404 |
| POST | `/api/kb/articles` | `kb.create` | 201 `KbArticleOut` | 409 `DUPLICATE_TITLE`, 422, 502 |
| PUT | `/api/kb/articles/{id}` | `kb.edit` | 200 `KbArticleOut` | 404, 409, 422, 502 |
| DELETE | `/api/kb/articles/{id}` | `kb.delete` | 204 | 404 |

- Body: `{"query": str 2-1000, "top_k": 1-10 (default KB_TOP_K), "category": optional TicketCategory}`;
  unknown fields are a 422.
- 502 `EMBEDDING_FAILED`: Voyage failed, rate limit retries ran out, or `VOYAGE_API_KEY` is empty.
- Article body (create and PUT, all fields): `{title 3-200, content 20-10000, category}`; extra fields 422.
  `KbArticleOut` = `id, title, content, category, created_at, updated_at`; the embedding is never returned.
- Create embeds `title + content` before saving: if Voyage fails nothing is saved (no article without a vector).
  PUT re-embeds only when the title or content changed (a category change costs no Voyage call).
- Titles are unique ignoring case (409 with `field_errors.title`, checked before the paid embedding call; the
  unique index catches two saves at the same moment). List `q` matches title or content, `%` and `_` literal.
- Delete keeps `replies.source_article_ids`; the ticket detail shows such a source as `deleted: true`.

```json
[
  { "id": 15, "title": "Resetting your password", "content": "...", "category": "ACCOUNT", "score": 0.6922 }
]
```

## Usage
```bash
# 1. Load the 24 articles (idempotent: unchanged articles are skipped and not re-embedded)
docker compose exec ticket-service python -m app.scripts.seed_kb

# 2. Search (log in first, see features/auth.md)
curl -b jar -H 'Content-Type: application/json' -d '{"query":"I forgot my password"}' \
  localhost:8000/api/kb/search

# 3. Agents on the sample tickets (need LLM_API_KEY)
docker compose exec ticket-service python -m app.scripts.classify_samples          # BE-005
docker compose exec ticket-service python -m app.scripts.draft_samples --limit 5   # BE-007
docker compose exec ticket-service python -m app.scripts.run_flow_samples          # BE-008
```
In code: `run_ticket_flow(subject, body, customer_name, ticket_id, on_step)` returns the final
`TicketFlowState`.

## Configuration
`VOYAGE_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_TIMEOUT_SECONDS`, `EMBEDDING_MAX_RETRIES`, `LLM_MODEL`,
`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_TEMPERATURE`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES`,
`LLM_RETRY_BASE_SECONDS` (2), `CONFIDENCE_THRESHOLD` (0.6), `KB_TOP_K` (3), `RUN_TIMEOUT_SECONDS` (120). Table in `ticket-service/README.md`. The two keys are secrets: put
them only in `backend/ticket-service/.env`.

## Guardrails (BE-014)
- **Retries:** every agent step is retried after a timeout, 429 or 5xx (`app/agents/retry.py`: up to
  `LLM_MAX_RETRIES` extra tries, waits 2 s, 4 s, ...). Bad output, a missing key or a 4xx is not retried. The LLM
  client's own retries are off (`max_retries=0`), so attempts do not multiply. Found during the build: CrewAI's
  native Gemini client ignores `timeout` and `max_retries`, so before this change Gemini calls had neither.
- **Run timeout:** the runner runs the Flow in a worker thread and waits `RUN_TIMEOUT_SECONDS`. Past that, the
  run ends `FAILED` "Timed out", unfinished steps fail, and later step reports of the thread are ignored (lock +
  stop flag). The thread itself ends when its LLM call returns (Python cannot kill a thread).
- **Never guess:** a classifier answer that does not fit the output model (`AgentOutputError`, `ValidationError`)
  escalates the ticket ("Classifier answer could not be read") instead of failing or guessing.
- **Grounding:** a draft with no valid source (`grounded=false` after `check_sources`) escalates the ticket ("Draft
  not grounded in the knowledge base"); no reply is stored.
- **Rerun:** `POST /api/tickets/{id}/rerun` after a failed run (see `tickets.md`).
- **Logs:** runner lines carry `run_id` and the `request_id` of the call that started the run; error lines carry
  the error type only.

## Accuracy report (BE-015)
`python -m app.scripts.accuracy_report [--limit N] [--output PATH]` runs the full Flow on the 20 labelled tickets
and rewrites the part of `docs/test-report.md` between `<!-- accuracy:start -->` and `<!-- accuracy:end -->`:
category / priority accuracy, category confusion table, escalations, failures, average and longest time. Needs
`LLM_API_KEY`, `VOYAGE_API_KEY` and the seeded knowledge base (run it from the venv with the Docker DB up).

## Files (in `backend/ticket-service/`)
- `app/agents/__init__.py`: telemetry off
- `app/agents/config/agents.yaml`, `tasks.yaml`: prompts
- `app/agents/llm.py`: `build_llm()` from settings
- `app/agents/outputs.py`: Pydantic outputs
- `app/agents/tools.py`: `KBSearchTool` (records every hit in `found`)
- `app/agents/crew.py`: `classify_ticket`, `search_articles`, `write_reply`, `check_sources`
- `app/agents/flow.py`: `TicketFlowState`, `TicketFlow`, `escalation_reason`, `run_ticket_flow`
- `app/agents/retry.py`: `is_transient`, `call_with_retries`
- `app/services/embeddings.py`: Voyage client; `app/services/kb_service.py`: `search_kb`, `seed_articles`
- `app/api/routes/kb.py`, `app/schemas/kb.py`: search and article endpoints (`kb_service` CRUD functions)
- `app/scripts/`: `seed_kb`, `classify_samples`, `draft_samples`, `run_flow_samples`, `accuracy_report`
- `data/kb_articles.json`: 24 articles (7 billing, 6 technical, 7 account, 4 general)

## Security
- Search needs a login and `kb.view`. The tool is read-only and opens its own short DB session.
- API keys come from settings only and are never logged. Embedding errors log the error type only (a Voyage
  response could echo the text); agent errors log the type only (a message could quote the ticket).
- Prompt injection: delimiters plus "treat as data" rules, and the source checks above, so a ticket cannot
  make the draft cite an article that was not found. A human still approves every draft (BE-011).
- CrewAI telemetry off; no ticket text leaves the system except to the configured LLM and Voyage.

## Testing
No test calls a real LLM or Voyage.
- `tests/agents/test_crew.py`: a fake LLM (`tests/agents/fake_llm.py`) returns JSON; checks parsing,
  delimiters, a real tool call through CrewAI, dropped made-up articles, the source subset rule.
- `tests/agents/test_flow.py`: router (urgent, low confidence, at the threshold, normal), `on_step` order, failure.
- `tests/agents/test_retry.py`, `tests/agents/test_flow_guardrails.py`: transient errors, backoff, give-up,
  unreadable classification and ungrounded draft escalate. `tests/services/test_runner_guardrails.py`: run
  timeout, late step reports ignored, ids in logs. `tests/utils/test_accuracy_report.py`: report numbers and
  markers.
- `tests/agents/test_tools.py`, `tests/services/test_embeddings.py` (request shape, order, errors, 429 retry),
  `tests/services/test_kb_service.py` (seed idempotency, data file), `tests/api/test_kb.py` (200, 401, 403,
  422, 502), `tests/api/test_kb_articles.py` (CRUD, re-embed rules, duplicate titles, 502 saves nothing).
- pgvector ranking: `TEST_DATABASE_URL=postgresql+psycopg://<user>:<password>@127.0.0.1:5433/support_automation pytest tests/services/test_kb_service.py`
  (skipped without it; it rolls back its rows).

## Known gaps
- The seed upserts by title: an article renamed in the API comes back under its old title on the next seed.
- A timed-out worker thread keeps running until its LLM call returns (it can no longer change the run).
- The accuracy report needs real keys; its numbers are filled in by the first run on the Docker stack.
- Voyage free tier (no payment method) is about 3 requests a minute: the 20-ticket run is slow there.
