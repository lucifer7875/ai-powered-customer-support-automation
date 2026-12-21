# Knowledge base UI

Updated: 2026-12-21

## Overview

`/kb` (FE-008) lists the help articles the AI searches before it drafts a reply. Support managers add, edit and
delete them; saving re-embeds the article on the server, so the AI uses the new text at once. `/kb?article=<id>`
opens one article (the ticket detail's sources link there).

## Why

The AI answers only from these articles, so wrong or missing ones mean wrong drafts. The POC plan asks for the
knowledge base to be editable from the UI, not only from the seed file.

## How it works

```mermaid
flowchart LR
  P[/kb?q&category&page&pageSize&article/] --> L[clientLoader]
  L -->|GET /api/kb/articles| S[(ticket-service)]
  L -->|article param: GET /api/kb/articles/id| S
  P --> T[ArticleTable] --> H[ArticleSheet]
  H -->|POST / PUT: re-embeds| S
  P --> D[ConfirmDialog] -->|DELETE| S
  T -.->|ticket sources link| P
```

- **List:** title (with the first line of content), category badge, updated (relative). Search `q` and the
  category filter live in the URL, with paging. No sort: the API lists the most recently changed article first.
- **Empty states:** "No articles yet" with "Add article" (needs `kb.create`), or "No articles found" when a search
  or filter is set.
- **Sheet** (`EntitySheet`): title (3-200), category, content (20-10000, counter). Values are trimmed and checked
  like the server does. The save button reads "Saving and indexing..." while the request runs.
  - Without `kb.edit` the title opens the article read-only (disabled fields, "Close").
  - `DUPLICATE_TITLE` (409) shows on the title field; `EMBEDDING_FAILED` (502) shows the toast "Could not index
    article, try again" and keeps the sheet open.
- **Delete:** `ConfirmDialog` "Delete article" (needs `kb.delete`); replies that cited the article then list it
  as "Deleted article (#id)".
- **Deep link:** `?article=<id>` opens that article on load; closing the sheet drops the param (replace), so a
  reload does not open it again. An id that no longer exists shows "That article no longer exists." and drops the
  param. Other errors of that call go to the shell error view.

## API

| Action       | Call                                                    | Right       |
| ------------ | ------------------------------------------------------- | ----------- |
| List         | `GET /api/kb/articles?q&category&page&page_size`        | `kb.view`   |
| Open by link | `GET /api/kb/articles/{id}`                             | `kb.view`   |
| Add          | `POST /api/kb/articles`                                 | `kb.create` |
| Edit         | `PUT /api/kb/articles/{id}` (replaces all three fields) | `kb.edit`   |
| Delete       | `DELETE /api/kb/articles/{id}`                          | `kb.delete` |

## Files

- Page `app/modules/kb/pages/kb-articles.tsx` (route `app/routes/_admin.kb.tsx` re-exports `clientLoader`).
- `components/article-sheet.tsx`, `hooks/use-column.tsx`, `hooks/use-article-sheet.ts` (sheet + deep link),
  `constants.ts`; types `KbArticle`, `KbArticleInput` in `app/shared/lib/api-types.ts`.
- Source links: `app/modules/tickets/components/ai-result-card.tsx` (only with `kb.view`).

## Tests

- `pages/kb-articles.test.tsx`: URL params, empty states, rights + read-only, add (trimmed), length rule, edit with
  "Saving and indexing...", `DUPLICATE_TITLE`, `EMBEDDING_FAILED`, delete, deep link open / close, missing link.
  Fixtures in `pages/kb-test-utils.tsx`.

## Limits

- Opening an article from the list does not put `?article=` in the URL; only links into the page use it.
