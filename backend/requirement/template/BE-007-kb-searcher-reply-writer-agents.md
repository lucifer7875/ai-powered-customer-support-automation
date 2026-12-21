# BE-007: KB Searcher + Reply Writer agents

| Field | Value |
| --- | --- |
| Ticket ID | BE-007 |
| Area | Backend / AI |
| Plan day / date | Day 8 / 23-Dec-2026 |
| Phase | Week 2: CrewAI Core |
| Milestone | M2: AI pipeline working |
| Priority | High |
| Estimate | 8 h |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-006 |
| Blocks | BE-008 |

## Source (POC plan)

- **Task:** KB Searcher + Reply Writer agents
- **Details:** KB Searcher agent uses the tool to pick the best articles; Reply Writer drafts a polite reply grounded only in those articles, with sources cited.
- **Deliverable:** Draft replies generated with sources

## Goal

Two agents that find the right articles and write a grounded, cited draft reply.

## Requirements

1. Agent "Knowledge Base Searcher" with `tools=[KBSearchTool]`; task output `KBSearchResult { articles: [{ id, title, score, reason }] }` (max `KB_TOP_K`).
2. Agent "Reply Writer"; task output `DraftReply { body: str, source_article_ids: list[int], grounded: bool }`.
3. Reply Writer rules: polite, addresses the customer by name, answers only from provided articles, never invents policies, prices or timelines; if articles do not answer the question, say a human will follow up and set `grounded=false`.
4. `source_article_ids` must be a subset of the ids returned by the searcher (validated in code).
5. Test script runs both agents on 5 sample tickets and prints the draft plus cited titles.

## Technical notes

- Pass the classification (category) to the searcher to bias search.
- Keep prompts in YAML config, not inline strings.

## Out of scope

- Flow routing and persistence (BE-008, BE-009).

## Acceptance criteria

- [ ] For a password reset ticket, the draft cites the password reset article.
- [ ] Every draft lists at least one valid source id, or `grounded=false`.
- [ ] Cited ids that were not returned by the searcher are rejected.

## Test plan

- Unit tests with mocked LLM for output validation and the subset check.
- Manual review of 5 drafts.

## Changed during build

- The searcher may only list articles the tool really returned (others are dropped in code), on top of the
  `source_article_ids` subset check. A draft without a valid source is always `grounded=false`.
- Script name: `python -m app.scripts.draft_samples --limit 5` (uses the expected category of each sample).
- Status stays In Progress until the 5-sample run is done with a real `LLM_API_KEY`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
