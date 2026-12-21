# FE-004: Create Ticket + Ticket List pages

| Field           | Value                               |
| --------------- | ----------------------------------- |
| Ticket ID       | FE-004                              |
| Area            | Frontend                            |
| Plan day / date | Day 11 / 29-Dec-2026                |
| Phase           | Week 3: Frontend + Human Review     |
| Milestone       | M3: End-to-end UI with human review |
| Priority        | Medium                              |
| Estimate        | 8 h                                 |
| Actual          | -                                   |
| Owner           | Hardik Rajput                       |
| Status          | Done                                |
| Depends on      | FE-003, BE-004                      |
| Blocks          | FE-005                              |

## Source (POC plan)

- **Task:** Create Ticket + Ticket List pages
- **Details:** New-ticket form (React Router action); ticket list with filters (status, category, priority), badges, sorting.
- **Deliverable:** Users can create and browse tickets

## Goal

Users can submit a ticket and browse all tickets with filters and sorting.

## Requirements

**Create ticket (`/tickets/new`)**

1. Form fields: customer name (required, max 120), customer email (required, email), subject (required, 3-200), message body (required, 10-5000, textarea).
2. React Hook Form `rules` using presets in `shared/lib/validation.ts`; submit via `clientAction` -> `POST /api/tickets`.
3. Server `field_errors` mapped onto fields with `applyFieldErrors`.
4. On success: toast "Ticket created, AI is processing it" and redirect to `/tickets/:id`.
5. Submit button disabled with spinner while submitting (no double submit).

**Ticket list (`/tickets`)**

6. `DataTable` with columns: ID, subject, customer, category badge, priority badge, status badge, created at; row click opens detail.
7. Filters: status, category, priority (selects) and search `q`; sort by created at / priority / status; paging.
8. Filters, sort and page stored in URL search params (shareable, back button works).
9. "New ticket" button in the page header.
10. Category / priority empty (not yet classified) shows "Pending" neutral badge.

## UI states

- Loading: table skeleton.
- Empty: "No tickets yet" with "Create ticket" action; filtered empty: "No tickets match these filters" with clear filters.
- Error: inline error with retry.

## Technical notes

- Module: `app/modules/tickets/pages/{ticket-list,ticket-create}.tsx`, `hooks/use-column.tsx`, `components/ticket-badges.tsx`.
- API: `POST /api/tickets`, `GET /api/tickets`.

## Acceptance criteria

- [ ] Valid form creates a ticket and lands on its detail page.
- [ ] Client and server validation errors shown on the right fields.
- [ ] Filters, sort and paging work and survive page reload.
- [ ] Badges use labels and tones from `status.ts`.

## Test plan

- Vitest + MSW: form validation, successful submit redirect, server field error, list with filters updating URL, empty and error states.

## Changed during build

- Sort: status, priority and created date. `useTableState` now accepts `_` in sort fields, so `created_at`
  (and the users page's `last_login_at`) were silently dropped before this fix.
- Values are trimmed before sending; limits in `TICKET_LIMITS` match the server.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Loading, empty and error states; keyboard accessible
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
