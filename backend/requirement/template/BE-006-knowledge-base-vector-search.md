# BE-006: Knowledge base seed + pgvector search tool

| Field | Value |
| --- | --- |
| Ticket ID | BE-006 |
| Area | Backend / AI |
| Plan day / date | Day 7 / 22-Dec-2026 |
| Phase | Week 2: CrewAI Core |
| Milestone | M2: AI pipeline working |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-004 |
| Blocks | BE-007, BE-012 |

## Source (POC plan)

- **Task:** Knowledge base + vector search
- **Details:** Write 20-30 FAQ articles; seed script; generate embeddings; store in pgvector; build custom CrewAI 'KB Search Tool' (cosine similarity, top-k).
- **Deliverable:** Semantic KB search returns relevant articles

## Goal

A searchable knowledge base that the KB Searcher agent can query semantically.

## Requirements

1. Write 20-30 FAQ articles in `backend/ticket-service/data/kb_articles.json` (`title`, `content`, `category`), covering password reset, billing, refunds, login issues, account changes, technical errors, general questions.
2. Embedding service `app/services/embeddings.py`: `embed(text) -> list[float]` using `EMBEDDING_MODEL`.
3. Seed script `python -m app.scripts.seed_kb`: idempotent (upsert by title), embeds `title + content`, stores in `kb_articles.embedding`.
4. Repository function `search_kb(query, top_k, category=None)` using cosine distance (`<=>`), returning `id, title, content, category, score`.
5. Custom CrewAI tool `KBSearchTool` (subclass of `BaseTool`) with a Pydantic args schema `{ query: str, top_k: int = KB_TOP_K }`, returning a compact JSON list.
6. Debug endpoint `POST /api/kb/search { query, top_k }`.

## Technical notes

- Score = `1 - cosine_distance`; optionally drop results below a minimum score.
- Embedding dimension must equal `EMBEDDING_DIM` in the migration.

## Out of scope

- KB CRUD API (BE-012).

## Acceptance criteria

- [ ] Seed loads 20-30 articles with embeddings; rerunning creates no duplicates.
- [ ] Query "I forgot my password" returns the password reset article first.
- [ ] `KBSearchTool` runs standalone and returns top-k results with scores.
- [ ] `/api/kb/search` works in Swagger.

## Test plan

- Pytest with a fake embedding function to test ranking SQL and the tool's output format.
- Manual relevance check with 5 sample queries.

## Changed during build

- `POST /api/kb/search` also takes an optional `category` filter and needs the `kb.view` right; 502
  `EMBEDDING_FAILED` when Voyage fails or the key is missing.
- 24 articles (7 billing, 6 technical, 7 account, 4 general). The seed only re-embeds new or changed articles.
- Voyage 429 (free tier is about 3 requests a minute) is retried after `Retry-After` (`EMBEDDING_MAX_RETRIES`, 2).
- Verified on Docker: "I forgot my password" returns "Resetting your password" first (score 0.69); a second seed
  run reports 24 unchanged.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
