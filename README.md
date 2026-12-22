# ai-powered-customer-support-automation

AI-powered customer support ticket automation using CrewAI agents to classify and prioritize tickets, analyze
sentiment, search knowledge base articles, and generate context-aware replies. Includes a human-in-the-loop
dashboard for reviewing, editing, and approving AI-generated responses.

## What it does

1. A support agent enters a customer ticket in the web app.
2. In the background, three AI agents work on it, and the page shows each step live:
   - **Classifier:** category, priority, sentiment, confidence.
   - **KB Searcher:** finds the help articles that answer it (vector search in pgvector).
   - **Reply Writer:** drafts a reply from those articles only, citing them.
3. Urgent or unclear tickets, and drafts without a source, go to a human instead of getting a draft.
4. A reviewer approves the draft, edits then approves it, or rejects it with a reason, then marks the ticket
   resolved. A failed AI run can be retried from the ticket page.
5. Support managers keep the knowledge base up to date; the dashboard shows volumes, approval and escalation
   rates and AI processing time.

## Architecture

```mermaid
flowchart LR
    user([Browser]) --> fe[frontend<br/>React Router SPA :5173]
    fe -- "/api/auth, /api/users, /api/roles" --> auth[auth-service<br/>FastAPI :8001]
    fe -- "/api/tickets, /api/kb, /api/analytics" --> ts[ticket-service<br/>FastAPI :8000]
    ts --> job[[background AI run<br/>CrewAI Flow]]
    job --> llm{{LLM<br/>LLM_MODEL}}
    job --> voyage{{Voyage AI<br/>embeddings}}
    ts --> db[(PostgreSQL + pgvector)]
    job --> db
    auth --> authdb[(auth_db)]
    auth --> mail[mailpit :8025]
```

Details: [docs/architecture.md](docs/architecture.md). The Vite dev server proxies `/api` to both services, so the
httpOnly login cookies work on one origin.

## Prerequisites

- Docker with Compose v2 (Docker Desktop: give the VM at least 4 GB of memory).
- An LLM API key (Gemini, DeepSeek or OpenRouter; see `LLM_MODEL`) and a Voyage AI key. Without them the app runs,
  but every AI run fails ("Retry AI" works once the keys are set) and the knowledge base is not seeded.
- Only for work outside Docker: Python 3.12 and Node 24 (see the service READMEs).

## Setup (one command after two env files)

```bash
cp .env.example .env                                            # Compose: database, first Super Admin, email
cp backend/ticket-service/.env.example backend/ticket-service/.env   # AI keys
# Fill in: SUPERADMIN_PASSWORD in .env; LLM_MODEL, LLM_API_KEY and VOYAGE_API_KEY in backend/ticket-service/.env
docker compose up --build
```

On start the stack migrates both databases, creates the roles and the first Super Admin, and seeds the 24 knowledge
base articles when the knowledge base is empty. Then open http://localhost:5173 and log in with `SUPERADMIN_EMAIL`
and `SUPERADMIN_PASSWORD`.

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| Ticket service API + Swagger | http://localhost:8000/docs |
| Auth service API + Swagger | http://localhost:8001/docs |
| Mailpit (catches all emails) | http://localhost:8025 |
| PostgreSQL + pgvector | `127.0.0.1:5433` (user and database from `.env`) |

Clean start (deletes all data): `docker compose down -v && docker compose build --no-cache && docker compose up`.

The demo walk-through is [docs/demo-script.md](docs/demo-script.md).

## Environment variables

**Root `.env`** (read by Docker Compose; copy of `.env.example`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `postgres`, `postgres`, `support_automation` | Compose database |
| `POSTGRES_PORT` | `5433` | Host port of the database (5433 avoids a local Postgres on 5432) |
| `SUPERADMIN_NAME`, `SUPERADMIN_EMAIL` | `Super Admin`, `admin@example.com` | First Super Admin, created when none exists |
| `SUPERADMIN_PASSWORD` | empty | Its password (8-15 chars, upper, lower, number, special). Empty: no user is created |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | empty | Real email server for both services (password emails and customer ticket emails); empty sends everything to Mailpit |
| `SMTP_USE_SSL`, `SMTP_USE_TLS` | `false` | SSL (port 465, e.g. Gmail) or STARTTLS (port 587) |
| `SMTP_FROM` | empty | Sender, e.g. `SupportDesk <you@example.com>` |

**`backend/ticket-service/.env`** (AI keys and pipeline rules; full table in
[backend/ticket-service/README.md](backend/ticket-service/README.md)). The ones you must set:

| Variable | Example | Meaning |
| --- | --- | --- |
| `LLM_MODEL` | `gemini/gemini-3.5-flash` | `<provider>/<model>`: `gemini/...`, `deepseek/...`, `openrouter/...` |
| `LLM_API_KEY` | (secret) | Key of that provider |
| `VOYAGE_API_KEY` | (secret) | Voyage AI key for the knowledge base embeddings |

Auth service settings (token lifetimes, lockout) are in [backend/auth-service/README.md](backend/auth-service/README.md);
the frontend's (`VITE_API_URL`, proxy targets) in [frontend/README.md](frontend/README.md). Never commit a `.env`.

## Tests

| Part | Command | What |
| --- | --- | --- |
| Ticket service | `cd backend/ticket-service && .venv/bin/pytest` | API, pipeline (fake LLM), guardrails, KB, analytics |
| Auth service | `cd backend/auth-service && .venv/bin/pytest` | Login, sessions, passwords, users, roles |
| Frontend | `cd frontend && npm test` | Screens and main flows (Vitest + MSW) |
| AI accuracy | `cd backend/ticket-service && .venv/bin/python -m app.scripts.accuracy_report` | Real LLM on 20 labelled tickets, writes [docs/test-report.md](docs/test-report.md) |

No automated test calls a real LLM or Voyage. Git hooks (Husky + pre-commit) run lint, types, tests and dependency
audits; never skip them with `--no-verify`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Every AI run fails ("CLASSIFIER failed: ...") | Check `LLM_MODEL` / `LLM_API_KEY` in `backend/ticket-service/.env`, `docker compose up -d ticket-service`, then "Retry AI" on the ticket |
| Drafts never appear, tickets escalate with "not grounded" | The knowledge base is empty: set `VOYAGE_API_KEY`, then `docker compose exec ticket-service python -m app.scripts.seed_kb` |
| `ticket-service` log says "KB seed skipped" | Expected after the first start (it only seeds an empty knowledge base) or without `VOYAGE_API_KEY` |
| Cannot log in, no Super Admin | `SUPERADMIN_PASSWORD` was empty or too weak on the first start: set it, then `docker compose restart auth-service` |
| Port 5433 / 5173 / 8000 / 8001 already in use | Stop the other program, or change `POSTGRES_PORT` (the app ports are fixed in `docker-compose.yml`) |
| Frontend container crashes while building | Raise the Docker Desktop VM memory (4 GB or more) |
| Login works but pages show "No access" | The role lacks that right: Roles and permissions page (Super Admin) |
| Password reset email missing | Open Mailpit at http://localhost:8025 (or check the `SMTP_*` settings) |
| Git hook says `node: not found` | nvm is not loaded in hooks: `echo 'export PATH="$HOME/.nvm/versions/node/v24.18.1/bin:$PATH"' > ~/.config/husky/init.sh` |

## More

- [backend/README.md](backend/README.md): the two services; [frontend/README.md](frontend/README.md): the web app.
- [docs/architecture.md](docs/architecture.md), [docs/demo-script.md](docs/demo-script.md),
  [docs/test-report.md](docs/test-report.md), [development.md](development.md) (phase plan and progress).

<!-- pa-gUgsncdtz5tNxAs5CXJ9TEFUq1bkzK6ZaP9ikbDxdhU -->