# BE-011: Approve / Edit / Reject / Resolve API

| Field | Value |
| --- | --- |
| Ticket ID | BE-011 |
| Area | Backend |
| Plan day / date | Day 14 / 04-Jan-2027 |
| Phase | Week 3: Frontend + Human Review |
| Milestone | M3: End-to-end UI with human review |
| Priority | High |
| Estimate | 4 h (Day 14 shared with FE-007, 4 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | Done |
| Depends on | BE-009 |
| Blocks | BE-013, FE-007 |

## Source (POC plan)

- **Task:** Approve / Edit / Reject workflow
- **Details:** API + UI for human-in-the-loop: approve as-is, edit then approve, reject with reason. Status lifecycle: New, AI Drafted, Approved/Rejected, Resolved. Track 'edited' flag.
- **Deliverable:** Support agents can review AI replies

## Goal

Server-side human-in-the-loop actions with enforced status transitions.

## Requirements

1. `POST /api/tickets/{id}/approve` body `{ body?: str }`:
   - no `body` or same as draft: `final_body = draft_body`, `edited = false`;
   - different `body`: `final_body = body`, `edited = true`.
   - Ticket -> `APPROVED`, `review_action = APPROVED`, `reviewed_at` set.
2. `POST /api/tickets/{id}/reject` body `{ reason: str (5-500) }`: ticket -> `REJECTED`, `reject_reason` stored.
3. `POST /api/tickets/{id}/resolve`: allowed from `APPROVED`, `REJECTED`, `ESCALATED` -> `RESOLVED`.
4. Transition guard: approve / reject only when status is `AI_DRAFTED`; otherwise 409 `INVALID_STATUS_TRANSITION`.
5. Edited body validated (1-5000 chars, non-blank).
6. Responses return the updated ticket detail (same shape as `GET /api/tickets/{id}`).

## Technical notes

- Transition table lives in one place (`services/ticket_status.py`) and is unit tested.

## Out of scope

- Sending emails to customers (out of POC scope).

## Acceptance criteria

- [ ] Approve as-is sets `edited=false`; edit then approve sets `edited=true`.
- [ ] Reject without reason returns 422 with `field_errors.reason`.
- [ ] Invalid transitions return 409.
- [ ] Resolve works from the 3 allowed statuses only.

## Test plan

- Pytest for each action and each invalid transition.

## Changed during build

- Approve compares the edited body with the draft ignoring spaces at both ends.
- Review actions lock the ticket row (`SELECT ... FOR UPDATE`) so two reviewers cannot act at the same time.
- Rights: all three actions need `tickets.review`. No reviewer id is stored (not in the data model).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing
- [ ] Status and actual hours updated in the POC plan sheet
