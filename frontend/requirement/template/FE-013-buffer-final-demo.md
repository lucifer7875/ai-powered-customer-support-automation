# FE-013: Buffer + final demo (frontend)

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-013                               |
| Area            | Frontend                             |
| Plan day / date | Day 20 / 12-Jan-2027                 |
| Phase           | Week 4: Polish, Test & Demo          |
| Milestone       | M4: POC demo delivered               |
| Priority        | High                                 |
| Estimate        | 4 h (Day 20 shared with BE-017, 4 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | In Progress                          |
| Depends on      | FE-012                               |
| Blocks          | -                                    |

## Source (POC plan)

- **Task:** Buffer + final demo
- **Details:** Fix remaining issues, rehearse, present POC and results against success metrics.
- **Deliverable:** POC demo delivered

## Goal

A polished UI for the demo and the results presented against the success metrics.

## Requirements

1. Fix remaining UI issues from FE-011 and rehearsal.
2. Rehearse the demo on a clean stack with seeded data.
3. Present the dashboard metrics against targets (>= 60% approved without edits, < 60 s average processing time) together with the accuracy result from BE-015.
4. Collect feedback and next steps (auth and roles, email intake, notifications).

## Acceptance criteria

- [ ] No open High priority UI bugs.
- [ ] Demo delivered.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Milestone M4 marked Done in the POC plan sheet

## Changed during build

- Dashboard targets are shown on the KPI cards ("Goal: 60% or more", "Goal: under 60 s"); the results table and
  next steps are in `docs/test-report.md`.
- Rehearsal and demo wait for Docker and the API keys.
