# FE-001: UI scope and screen map

| Field           | Value                               |
| --------------- | ----------------------------------- |
| Ticket ID       | FE-001                              |
| Area            | Frontend                            |
| Plan day / date | Day 1 / 14-Dec-2026                 |
| Phase           | Week 1: Setup & Foundation          |
| Milestone       | M1: Foundation ready                |
| Priority        | High                                |
| Estimate        | 2 h (Day 1 shared with BE-001, 6 h) |
| Actual          | -                                   |
| Owner           | Hardik Rajput                       |
| Status          | Done                                |
| Depends on      | BE-001                              |
| Blocks          | FE-003                              |

## Source (POC plan)

- **Task:** Requirements & architecture
- **Details:** Finalise POC scope, ticket categories (Billing/Technical/Account/General), priorities (Low/Medium/High/Urgent), status lifecycle; draw architecture diagram; prepare 20 labelled sample tickets.
- **Deliverable:** Requirements doc + architecture diagram + sample tickets

## Goal

Agree which screens exist, what each one shows and which API each one calls, before any UI code.

## Requirements

1. Screen map for `/tickets`, `/tickets/new`, `/tickets/:id`, `/kb`, `/dashboard` (see [requirement.md §4](../requirement.md)).
2. For each screen: fields shown, actions, API calls, loading / empty / error states.
3. Label and badge tone for every enum value (category, priority, sentiment, ticket status, run status, step state).
4. Rough wireframe of the ticket detail page (left: ticket + AI result; right: progress tracker + draft reply + review actions).
5. Check the backend API contract covers every screen need; raise gaps on BE-001.

## Technical notes

- Wireframes in `frontend/docs/features/` or as images in the requirement folder.

## Out of scope

- Code changes.

## Acceptance criteria

- [ ] Screen map and enum label/tone table agreed.
- [ ] Every UI action maps to a backend endpoint (no missing endpoint).

## Test plan

- Review against [backend requirement.md §6](../../../backend/requirement/requirement.md).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Status and actual hours updated in the POC plan sheet
