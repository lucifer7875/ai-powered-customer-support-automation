# BE-016: README, seed script, final Docker build

| Field | Value |
| --- | --- |
| Ticket ID | BE-016 |
| Area | Backend / Docs |
| Plan day / date | Day 19 / 11-Jan-2027 |
| Phase | Week 4: Polish, Test & Demo |
| Milestone | M4: POC demo delivered |
| Priority | Medium |
| Estimate | 5 h (Day 19 shared with FE-012, 3 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-015 |
| Blocks | BE-017 |

## Source (POC plan)

- **Task:** Documentation & demo prep
- **Details:** README (setup, architecture, env vars), seed script, final Docker build, demo script with 4-5 showcase tickets.
- **Deliverable:** Anyone can run POC with one command

## Goal

A new person can clone, set `.env`, run one command and see a seeded, working POC.

## Requirements

1. Root `README.md`: overview, architecture diagram, prerequisites, setup steps, env var table, how to run tests, troubleshooting.
2. `backend/README.md` (services overview) and `backend/ticket-service/README.md`: layout, agents and Flow, API list (link to `/docs`), scripts.
3. Seed on start (or `make seed`): migrations, KB articles, optional demo tickets; idempotent.
4. Final Docker build from clean state (`docker compose build --no-cache && docker compose up`).
5. Demo script `docs/demo-script.md` with 4-5 showcase tickets: password reset (auto draft, approve), billing refund (edit then approve), urgent outage (escalated), ambiguous ticket (low confidence escalated), one rejected draft.

## Acceptance criteria

- [ ] Fresh clone + `.env` + `docker compose up` gives a working app with KB seeded.
- [x] README env var table matches `.env.example`.
- [ ] Demo script tickets behave as described.

## Test plan

- Run the full setup on a clean checkout / clean Docker volumes.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Docs committed
- [ ] Status and actual hours updated in the POC plan sheet

## Changed during build

- Seed on start is `python -m app.scripts.seed_kb --if-empty` in the ticket-service Compose command: it seeds
  only an empty knowledge base (a plain seed upserts by title, which would bring back articles deleted in the UI
  and overwrite UI edits). Without `VOYAGE_API_KEY` it skips with a message; a seed error never stops the API.
- No demo tickets are seeded: the demo creates its five tickets live so the AI steps can be shown.
- The clean `docker compose build --no-cache && docker compose up` run and the demo ticket check wait for Docker
  and the API keys (open items in `docs/test-report.md`, manual checks 9 and 10).
