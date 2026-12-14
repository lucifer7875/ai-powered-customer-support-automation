# FE-XXX: <Ticket title>

| Field           | Value                                      |
| --------------- | ------------------------------------------ |
| Ticket ID       | FE-XXX                                     |
| Area            | Frontend                                   |
| Plan day / date | Day N / DD-Mon-YYYY                        |
| Phase           | Week N: <phase name>                       |
| Milestone       | M1 / M2 / M3 / M4                          |
| Priority        | High / Medium / Low                        |
| Estimate        | N h                                        |
| Actual          | -                                          |
| Owner           | Hardik Rajput                              |
| Status          | Not Started / In Progress / Blocked / Done |
| Depends on      | FE-XXX, BE-XXX                             |
| Blocks          | FE-XXX                                     |

## Source (POC plan)

- **Task:** <task from the Plan sheet>
- **Details:** <details from the Plan sheet>
- **Deliverable:** <deliverable from the Plan sheet>

## Goal

<One or two sentences: what the user can do after this ticket.>

## Requirements

1. <Functional requirement>
2. <Functional requirement>

## UI states

- Loading: <...>
- Empty: <...>
- Error: <...>

## Technical notes

- Route file(s): `app/routes/...`
- Module: `app/modules/<module>/...`
- API: `<METHOD> /api/...`

## Out of scope

- <What this ticket does not cover>

## Acceptance criteria

- [ ] <Testable criterion>
- [ ] <Testable criterion>

## Test plan

- <Vitest + RTL + MSW tests, manual checks>

## Definition of done

- [ ] Acceptance criteria met
- [ ] Loading, empty and error states; keyboard accessible
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] No em dash; no secrets; feature doc updated (`/feature-docs`) if needed
- [ ] Status and actual hours updated in the POC plan sheet
