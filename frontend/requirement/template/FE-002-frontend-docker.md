# FE-002: Frontend Dockerfile + compose service

| Field           | Value                               |
| --------------- | ----------------------------------- |
| Ticket ID       | FE-002                              |
| Area            | Frontend / DevOps                   |
| Plan day / date | Day 2 / 15-Dec-2026                 |
| Phase           | Week 1: Setup & Foundation          |
| Milestone       | M1: Foundation ready                |
| Priority        | High                                |
| Estimate        | 2 h (Day 2 shared with BE-002, 6 h) |
| Actual          | -                                   |
| Owner           | Hardik Rajput                       |
| Status          | Not Started                         |
| Depends on      | BE-002                              |
| Blocks          | FE-003                              |

## Source (POC plan)

- **Task:** Docker Compose setup
- **Details:** Create repo structure (frontend/, backend/); Dockerfiles; docker-compose.yml with frontend, backend, postgres (pgvector/pgvector image); .env for LLM API key and DB URL; volumes.
- **Deliverable:** All 3 containers start with 'docker compose up'

## Goal

The frontend runs as the third container in `docker compose up`.

## Requirements

1. `frontend/Dockerfile` based on Node 24 (dev target runs `npm run dev -- --host 0.0.0.0`).
2. `frontend` service in root `docker-compose.yml`, port `5173`, bind mount source, anonymous volume for `node_modules`.
3. `VITE_API_URL` set to the backend URL (`http://localhost:8000`) via compose env; `.env.example` updated.
4. `.dockerignore` excludes `node_modules`, `build`, `.env`.

## Out of scope

- Production static build image (optional, not needed for POC).

## Acceptance criteria

- [ ] `docker compose up` serves the app at `http://localhost:5173`.
- [ ] Hot reload works when editing a file on the host.
- [ ] No secrets in frontend env.

## Test plan

- Manual: start stack, open the app, edit a component, see reload.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Status and actual hours updated in the POC plan sheet
