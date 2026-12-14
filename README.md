# ai-powered-customer-support-automation
AI-powered customer support ticket automation using CrewAI agents to classify and prioritize tickets, analyze sentiment, search knowledge base articles, and generate context-aware replies. Includes a human-in-the-loop dashboard for reviewing, editing, and approving AI-generated responses.

## Quick start (Docker)

```bash
cp .env.example .env        # optional: Compose DB settings
docker compose up --build
```

| Service | URL |
| --- | --- |
| Frontend (React Router dev server) | http://localhost:5173 |
| Backend API + Swagger | http://localhost:8000/docs |
| PostgreSQL + pgvector | `127.0.0.1:5433` (user / db from `.env`) |

More: `backend/README.md`, `frontend/README.md`, architecture in `docs/architecture.md`, phase plan in `development.md`.
