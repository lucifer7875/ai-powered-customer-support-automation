# Architecture: AI Customer Support Ticket Automation (POC)

Tickets BE-001, BE-018. Full requirements: [backend/requirement/requirement.md](../backend/requirement/requirement.md).

## System overview

```mermaid
flowchart LR
    agent([Support agent<br/>browser])

    subgraph compose[docker compose]
        fe[frontend<br/>React Router SPA<br/>:5173]
        be[backend<br/>FastAPI tickets + AI<br/>:8000]
        auth[auth-service<br/>FastAPI login, users, roles<br/>:8001]
        mail[mailpit<br/>local SMTP<br/>:8025]
        job[[background job<br/>CrewAI Flow]]
        db[(PostgreSQL 17<br/>+ pgvector)]
        authdb[(auth_db<br/>same server)]
    end

    llm{{LLM provider<br/>decided in BE-005}}
    voyage{{Voyage AI<br/>voyage-3.5-lite}}

    agent --> fe
    fe -- "REST /api (JSON)" --> be
    fe -- "/api/auth, /api/users, /api/roles" --> auth
    auth -- "SQLAlchemy" --> authdb
    auth -- "reset emails" --> mail
    be -. "verifies JWT with public key (BE-023)" .-> auth
    be -- "SQLAlchemy" --> db
    be -- "starts run on POST /api/tickets" --> job
    job -- "classify, write reply" --> llm
    job -- "embed query" --> voyage
    job -- "KB vector search, save steps" --> db
    be -- "embed KB articles on save" --> voyage
```

- The browser talks to two REST services with the same error shape `{code, message, field_errors, request_id}`:
  the ticket backend and the auth service. From FE-016 the Vite dev proxy puts both on one origin, so the httpOnly
  auth cookies reach both.
- The auth service signs RS256 access tokens (role + permission keys); the backend only verifies them with the
  public key and never reads `auth_db` (BE-023).
- `POST /api/tickets` saves the ticket and returns at once; the AI run happens in a background job.
- The frontend polls `GET /api/tickets/{id}/status` every 2-3 s to show live agent progress.
- A human approves, edits or rejects every AI draft. Nothing is sent to customers (out of scope).

## AI pipeline (CrewAI Flow)

```mermaid
flowchart TD
    start([New ticket]) --> classify[Ticket Classifier<br/>category, priority, sentiment, confidence]
    classify --> route{priority = URGENT<br/>or confidence &lt; 0.6?}
    route -- yes --> escalate[Ticket status ESCALATED<br/>KB Searcher + Reply Writer SKIPPED]
    route -- no --> search[KB Searcher<br/>pgvector cosine top 3]
    search --> write[Reply Writer<br/>draft from articles only, cites ids]
    write --> drafted[Ticket status AI_DRAFTED<br/>draft saved in replies]
```

## Ticket status lifecycle

```mermaid
stateDiagram-v2
    [*] --> NEW
    NEW --> AI_DRAFTED: AI run done, draft created
    NEW --> ESCALATED: urgent or low confidence
    AI_DRAFTED --> APPROVED: approve / edit + approve
    AI_DRAFTED --> REJECTED: reject with reason
    APPROVED --> RESOLVED
    REJECTED --> RESOLVED
    ESCALATED --> RESOLVED
```

An AI run has its own status: `QUEUED` -> `RUNNING` -> `DONE` or `FAILED`. A failed run leaves the ticket `NEW`.

## Domain values (confirmed 2026-12-14)

| Enum | Values |
| --- | --- |
| `TicketCategory` | `BILLING`, `TECHNICAL`, `ACCOUNT`, `GENERAL` |
| `TicketPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `Sentiment` | `POSITIVE`, `NEUTRAL`, `NEGATIVE` |
| `TicketStatus` | `NEW`, `AI_DRAFTED`, `ESCALATED`, `APPROVED`, `REJECTED`, `RESOLVED` |
| `RunStatus` | `QUEUED`, `RUNNING`, `DONE`, `FAILED` |
| `AgentName` | `CLASSIFIER`, `KB_SEARCHER`, `REPLY_WRITER` |
| `StepState` | `PENDING`, `RUNNING`, `DONE`, `FAILED`, `SKIPPED` |
| `ReviewAction` | `APPROVED`, `REJECTED` |

Thresholds: escalate when `confidence < 0.6`; KB search returns the top 3 articles.

## Data model

```mermaid
erDiagram
    tickets ||--o{ ai_runs : "has"
    tickets ||--o{ replies : "has"
    ai_runs ||--o{ agent_steps : "has"
    ai_runs ||--o| replies : "drafts"

    tickets {
        int id PK
        string customer_name
        string customer_email
        string subject
        text body
        string status
        string category "null until classified"
        string priority "null until classified"
        string sentiment "null until classified"
        float confidence "null until classified"
        text classification_reasoning
    }
    kb_articles {
        int id PK
        string title UK
        text content
        string category
        vector embedding "1024 dims, HNSW cosine"
    }
    ai_runs {
        int id PK
        int ticket_id FK
        string status
        text error_message
        datetime started_at
        datetime finished_at
        int duration_ms
        bool escalated
    }
    agent_steps {
        int id PK
        int run_id FK
        string agent
        string state
        json output
        datetime started_at
        datetime finished_at
    }
    replies {
        int id PK
        int ticket_id FK
        int run_id FK
        text draft_body
        text final_body
        json source_article_ids
        bool edited
        string review_action
        text reject_reason
        datetime reviewed_at
    }
```

Every table also has `created_at` and `updated_at` (UTC). Enum values are stored as plain strings.
`replies.source_article_ids` is a JSON list without a foreign key, so deleting a KB article keeps old citations.

## Sample data

`backend/ticket-service/data/sample_tickets.json`: 20 labelled tickets (expected category, priority, sentiment) used to measure
classification accuracy (target >= 80%, BE-015). Tickets with `"ambiguous": true` are deliberately unclear and
are expected to be escalated for low confidence.
