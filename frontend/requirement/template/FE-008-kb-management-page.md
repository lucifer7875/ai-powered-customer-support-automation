# FE-008: KB management page

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-008                               |
| Area            | Frontend                             |
| Plan day / date | Day 15 / 05-Jan-2027                 |
| Phase           | Week 3: Frontend + Human Review      |
| Milestone       | M3: End-to-end UI with human review  |
| Priority        | Medium                               |
| Estimate        | 5 h (Day 15 shared with BE-012, 3 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | Done                                 |
| Depends on      | FE-003, BE-012                       |
| Blocks          | -                                    |

## Source (POC plan)

- **Task:** KB management page
- **Details:** List/add/edit/delete FAQ articles from UI; re-generate embedding on save.
- **Deliverable:** Knowledge base editable from UI

## Goal

Support managers maintain the FAQ articles the AI answers from.

## Requirements

1. `/kb` list (`DataTable`): title, category badge, updated at, actions (edit, delete); search `q` and category filter in URL params; paging.
2. "Add article" opens a sheet / dialog form: title (3-200), category (select), content (20-10000, textarea).
3. Edit uses the same form prefilled; save calls `PUT`, which re-embeds on the server.
4. Delete asks for confirmation (alert dialog), then `DELETE`.
5. Server errors: `DUPLICATE_TITLE` on the title field; `EMBEDDING_FAILED` as a toast ("Could not index article, try again").
6. Saving shows "Saving and indexing..." while the request is in flight.
7. Deep link `/kb?article=<id>` opens that article (used by sources list in FE-005).

## UI states

- Loading: table skeleton.
- Empty: "No articles yet" with "Add article".
- Error: inline error with retry.

## Technical notes

- Module: `app/modules/kb/pages/kb-list.tsx`, `components/article-form.tsx`, `hooks/use-column.tsx`.
- API: `GET/POST /api/kb/articles`, `PUT/DELETE /api/kb/articles/{id}`.

## Acceptance criteria

- [ ] Add, edit and delete work and the list refreshes.
- [ ] Validation (client and server) shown on fields.
- [ ] Search and category filter survive reload.

## Test plan

- Vitest + MSW: create, edit, delete confirm, duplicate title error, empty state.

## Changed during build

- No sortable columns: `GET /api/kb/articles` has no sort and lists the most recently changed article first.
- Users with `kb.view` only open an article read-only (title button); Edit / Delete / Add need their rights.
- Deep link: closing the sheet drops `?article=`; an id that no longer exists shows a toast. Ticket sources link
  here (FE-005 card) when the user has `kb.view`.
- Opening an article from the list does not change the URL.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Loading, empty and error states; keyboard accessible
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
