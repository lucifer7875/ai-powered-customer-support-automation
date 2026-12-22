# FE-012: Frontend docs + demo prep

| Field           | Value                                |
| --------------- | ------------------------------------ |
| Ticket ID       | FE-012                               |
| Area            | Frontend / Docs                      |
| Plan day / date | Day 19 / 11-Jan-2027                 |
| Phase           | Week 4: Polish, Test & Demo          |
| Milestone       | M4: POC demo delivered               |
| Priority        | Medium                               |
| Estimate        | 3 h (Day 19 shared with BE-016, 5 h) |
| Actual          | -                                    |
| Owner           | Hardik Rajput                        |
| Status          | In Progress                          |
| Depends on      | FE-011                               |
| Blocks          | FE-013                               |

## Source (POC plan)

- **Task:** Documentation & demo prep
- **Details:** README (setup, architecture, env vars), seed script, final Docker build, demo script with 4-5 showcase tickets.
- **Deliverable:** Anyone can run POC with one command

## Goal

Frontend docs are current and the demo flow is scripted screen by screen.

## Requirements

1. Update `frontend/README.md`: screens, routes, env (`VITE_API_URL`), how it talks to the backend.
2. Feature docs via `/feature-docs` for tickets, kb, dashboard; update `frontend/docs/README.md` index.
3. Add the UI steps to `docs/demo-script.md` for each showcase ticket (create, watch progress, review, dashboard).
4. Verify the frontend container in the final `docker compose up` build.

## Acceptance criteria

- [x] README and feature docs match the shipped screens.
- [ ] Demo script UI steps run without surprises on a clean stack.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Status and actual hours updated in the POC plan sheet

## Changed during build

- `frontend/README.md`: new Screens table (path, right, API calls) and Environment variables table; Setup now
  starts from `cd frontend` (the starter copy step is gone).
- New feature doc `frontend/docs/features/dashboard.md`; tickets and kb docs already existed (Phases 5 and 10).
- The UI steps for each showcase ticket are in the root `docs/demo-script.md`.
- The frontend container check in a clean build waits for Docker.
