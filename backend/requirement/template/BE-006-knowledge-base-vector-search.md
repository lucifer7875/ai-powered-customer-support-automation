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
| Status | Not Started |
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

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
