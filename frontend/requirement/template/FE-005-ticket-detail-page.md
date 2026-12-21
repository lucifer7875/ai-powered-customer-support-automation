# FE-005: Ticket Detail page

| Field           | Value                               |
| --------------- | ----------------------------------- |
| Ticket ID       | FE-005                              |
| Area            | Frontend                            |
| Plan day / date | Day 12 / 30-Dec-2026                |
| Phase           | Week 3: Frontend + Human Review     |
| Milestone       | M3: End-to-end UI with human review |
| Priority        | High                                |
| Estimate        | 8 h                                 |
| Actual          | -                                   |
| Owner           | Hardik Rajput                       |
| Status          | Done                                |
| Depends on      | FE-004, BE-009                      |
| Blocks          | FE-006, FE-007                      |

## Source (POC plan)

- **Task:** Ticket Detail page
- **Details:** Show ticket content, AI classification + confidence, KB sources used, and draft reply.
- **Deliverable:** Full AI result visible per ticket

## Goal

One page that shows everything the AI decided for a ticket so a human can judge it.

## Requirements

1. `clientLoader` fetches `GET /api/tickets/{id}`; 404 shows "Ticket not found" with back link.
2. Ticket section: subject, customer name and email, body (preserves line breaks, rendered as text, never HTML), created at, status badge.
3. AI classification card: category, priority, sentiment badges; confidence as percent from server value with a bar; classification reasoning (collapsible).
4. Escalation banner when status is `ESCALATED`: "Escalated to a human: urgent or low confidence".
5. KB sources list: article title, similarity score, link to the article in `/kb`; deleted article shown as "Article removed".
6. Draft reply card: draft body (read-only here), "Not grounded" warning if server flags it; final body and "Edited" badge after review.
7. Run info: run status, processing time (server `duration_ms` formatted), error message when `FAILED`.
8. Placeholder slots for the progress tracker (FE-006) and review actions (FE-007).

## UI states

- Loading: skeleton cards.
- Not yet processed (`NEW`, run `QUEUED`/`RUNNING`): "AI is working on this ticket" in place of the AI cards.
- Error: error card with retry.

## Technical notes

- Module: `app/modules/tickets/pages/ticket-detail.tsx`, components `classification-card.tsx`, `sources-list.tsx`, `draft-reply-card.tsx`.
- Display only server values (confidence, duration); no client-side calculation beyond formatting.

## Acceptance criteria

- [ ] Drafted ticket shows classification, confidence, sources and draft.
- [ ] Escalated ticket shows the banner and no draft.
- [ ] Ticket body with HTML/script text is displayed as plain text.

## Test plan

- Vitest + MSW: drafted, escalated, processing, failed and 404 fixtures.

## Changed during build

- No per-step durations on the page: only the server's total run time ("Took 12.4 s"), no client time math.
- Deleted sources show "Deleted article (#id)" (BE-009 contract).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Loading, empty and error states; keyboard accessible
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
