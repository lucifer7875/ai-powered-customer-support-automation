# BE-012: KB articles CRUD API with re-embedding

| Field | Value |
| --- | --- |
| Ticket ID | BE-012 |
| Area | Backend |
| Plan day / date | Day 15 / 05-Jan-2027 |
| Phase | Week 3: Frontend + Human Review |
| Milestone | M3: End-to-end UI with human review |
| Priority | Medium |
| Estimate | 3 h (Day 15 shared with FE-008, 5 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-006 |
| Blocks | FE-008 |

## Source (POC plan)

- **Task:** KB management page
- **Details:** List/add/edit/delete FAQ articles from UI; re-generate embedding on save.
- **Deliverable:** Knowledge base editable from UI

## Goal

KB articles can be managed from the UI and stay searchable after every change.

## Requirements

1. `GET /api/kb/articles` with `q` (title/content text match), `category`, `page`, `page_size`; paged list without the embedding.
2. `GET /api/kb/articles/{id}`.
3. `POST /api/kb/articles` `{ title (3-200), content (20-10000), category }`: create and embed; 201.
4. `PUT /api/kb/articles/{id}`: update; re-generate embedding when `title` or `content` changed.
5. `DELETE /api/kb/articles/{id}`: 204; existing `replies.source_article_ids` keep the id (UI shows "deleted article").
6. Unique title (409 `DUPLICATE_TITLE` with `field_errors.title`).
7. If embedding fails, the save fails with 502 `EMBEDDING_FAILED` (no article without embedding).

## Out of scope

- KB UI (FE-008).

## Acceptance criteria

- [ ] CRUD works in Swagger with validation errors in standard shape.
- [ ] After editing an article, `/api/kb/search` reflects the new content.
- [ ] Embedding never returned in list / detail responses.

## Test plan

- Pytest with a fake embedder: create, update (re-embed called), update without text change (not called), delete, duplicate title.

## Changed during build

- PUT replaces all fields (title, content, category); a category-only change does not re-embed.
- Duplicate titles are checked ignoring case, before the paid embedding call; the unique index still catches two
  saves at the same moment (409 too).
- The list is sorted by last change, newest first.
- Status stays In Progress until "edit an article, search reflects it" is checked in Docker with the Voyage key.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
