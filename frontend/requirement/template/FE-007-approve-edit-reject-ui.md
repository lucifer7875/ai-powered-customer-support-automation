# FE-007: Approve / Edit / Reject UI

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-007                               |
| Area            | Frontend                             |
| Plan day / date | Day 14 / 04-Jan-2027                 |
| Phase           | Week 3: Frontend + Human Review      |
| Milestone       | M3: End-to-end UI with human review  |
| Priority        | High                                 |
| Estimate        | 4 h (Day 14 shared with BE-011, 4 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | Done                                 |
| Depends on      | FE-005, BE-011                       |
| Blocks          | FE-009                               |

## Source (POC plan)

- **Task:** Approve / Edit / Reject workflow
- **Details:** API + UI for human-in-the-loop: approve as-is, edit then approve, reject with reason. Status lifecycle: New, AI Drafted, Approved/Rejected, Resolved. Track 'edited' flag.
- **Deliverable:** Support agents can review AI replies

## Goal

Support agents approve, edit or reject the AI draft and resolve tickets from the detail page.

## Requirements

1. Review actions shown only when status is `AI_DRAFTED`:
   - **Approve**: confirm dialog, then `POST /approve` with no body.
   - **Edit**: switches the draft card to a textarea prefilled with the draft; "Save and approve" sends `POST /approve { body }`; "Cancel" restores the draft.
   - **Reject**: dialog with required reason (5-500 chars), then `POST /reject { reason }`.
2. **Resolve** button shown when status is `APPROVED`, `REJECTED` or `ESCALATED` (`POST /resolve`).
3. After each action: toast, update the page from the response, status badge changes.
4. Show "Edited" badge and final body after edit-approve; show reject reason after reject.
5. Buttons disabled while a request is in flight; 409 `INVALID_STATUS_TRANSITION` shows a toast and reloads the ticket.
6. The UI never decides the `edited` flag; it only displays the server value.

## UI states

- Pending action: spinner on the clicked button.
- Error: `toastError`; field errors on the reason / body fields.

## Technical notes

- `clientAction` on the detail route with an `intent` field (`approve`, `reject`, `resolve`).
- Components: `review-actions.tsx`, `reject-dialog.tsx`, edit mode in `draft-reply-card.tsx`.

## Acceptance criteria

- [ ] Approve as-is -> status Approved, not marked edited.
- [ ] Edit then approve -> status Approved, "Edited" badge shown.
- [ ] Reject requires a reason; status Rejected with reason shown.
- [ ] Resolve available only in allowed statuses.

## Test plan

- Vitest + MSW: each action, validation of reason, 409 handling, buttons hidden for other statuses.

## Changed during build

- "Mark resolved" shows for Approved, Rejected and Escalated tickets (server transition table).
- A 409 `INVALID_STATUS_TRANSITION` shows a toast and reloads the ticket.
- No "Retry AI" here: FE-010 / BE-014 (Phase 11).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Dialogs keyboard accessible (focus trap, Esc closes)
- [ ] Tests added and passing; lint and typecheck clean
- [ ] Status and actual hours updated in the POC plan sheet
