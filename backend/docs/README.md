# Project docs
Read this first. Before changing code, open the feature doc for the area you touch.
## Features
| Feature | Doc | Updated | Summary |
| --- | --- | --- | --- |
| Tickets | [features/tickets.md](features/tickets.md) | 2026-12-14 | Ticket model and CRUD API: create, list (filters, search, sort, paging), get, delete; login + rights on every endpoint |
| Analytics | [features/analytics.md](features/analytics.md) | 2026-12-14 | Dashboard summary API: counts by category / priority / status, approval and escalation rates, AI time |
| AI pipeline | [features/ai-pipeline.md](features/ai-pipeline.md) | 2026-12-15 | KB seed + Voyage embeddings + pgvector search API, CrewAI classifier / KB searcher / reply writer, TicketFlow with escalation routing |
| Auth: login, sessions, passwords | [features/auth.md](features/auth.md) | 2026-12-14 | Auth service: login with lockout, JWT + rotating refresh cookies, change / forgot / reset password |
| Auth: users, roles, rights | [features/auth-users-roles.md](features/auth-users-roles.md) | 2026-12-14 | Fixed modules x rights, editable roles, locked Super Admin, users and roles CRUD, seed |
## Code reviews
Open issues across reviews: [code-review/open-issues.md](code-review/open-issues.md)
| Date | Target | Verdict | P1/P2/P3/P4 | Fixed / Open / New | Tokens | Report |
| --- | --- | --- | --- | --- | --- | --- |
