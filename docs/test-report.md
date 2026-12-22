# Test report

Results of the POC test phase (BE-015, FE-011). The classification section is written by
`python -m app.scripts.accuracy_report` (in `backend/ticket-service/`); everything else is kept by hand.

## Automated tests

| Suite | Command | Result (2026-12-22) |
| --- | --- | --- |
| ticket-service | `pytest` | 262 passed, 1 skipped (pgvector ranking test, runs only with `TEST_DATABASE_URL`) |
| auth-service | `pytest` | 116 passed |
| frontend | `npm test` | 210 passed (27 files); ESLint 0 warnings, typecheck clean |

No automated test calls a real LLM or Voyage: both are replaced by fakes.

Frontend smoke coverage of the main flows (FE-011):

| Flow | Test file |
| --- | --- |
| Create ticket, then its detail opens | `app/modules/tickets/pages/ticket-new.test.tsx` |
| List filters (status, category, priority) in the URL | `app/modules/tickets/pages/ticket-list.test.tsx` |
| Live progress to done, then the draft shows | `app/modules/tickets/components/agent-step-tracker.test.tsx`, `ticket-retry.test.tsx` |
| Approve, edit + approve, reject with reason, resolve | `app/modules/tickets/pages/ticket-detail.test.tsx` |
| KB add / edit / delete | `app/modules/kb/pages/kb-articles.test.tsx` |
| Dashboard metrics | `app/modules/dashboard/pages/dashboard.test.tsx` |
| Failed run, then Retry AI | `app/modules/tickets/pages/ticket-retry.test.tsx` |

## Classification accuracy

Not run yet: needs `LLM_API_KEY`, `VOYAGE_API_KEY` and the Docker stack with the seeded knowledge base.
Targets: category accuracy >= 80%, average processing time < 60 s.

<!-- accuracy:start -->
Pending the first run of `python -m app.scripts.accuracy_report`.
<!-- accuracy:end -->

## Manual end-to-end pass (Docker stack)

Pending (Docker and `LLM_API_KEY`). Record the date and result of each line.

| # | Check | Result |
| --- | --- | --- |
| 1 | Log in, create a ticket, steps move live, draft appears | - |
| 2 | Approve as is, edit then approve, reject with a reason, resolve | - |
| 3 | Urgent and ambiguous sample tickets are escalated | - |
| 4 | KB article add / edit / delete; a new ticket's draft uses the change | - |
| 5 | Stop the LLM (wrong key): run fails, banner shows, Retry AI works after fixing the key | - |
| 6 | Stop the backend: pages show a friendly error with "Try again", no crash | - |
| 7 | Dashboard numbers match the tickets | - |
| 8 | Keyboard only and 360 px width on list, detail and KB | - |

## Bugs found and fixed in the test phase

| Bug | Fix |
| --- | --- |
| CrewAI's native Gemini client ignores `timeout` and `max_retries`: Gemini calls had no retry and no time limit | Retries per agent step for every provider (`app/agents/retry.py`) and a whole-run timeout (`RUN_TIMEOUT_SECONDS`) |
| An unreadable classifier answer failed the run instead of going to a human | Escalated as "Classifier answer could not be read" |
| An ungrounded draft (no valid source) was stored as `AI_DRAFTED` | Escalated as "Draft not grounded in the knowledge base", no reply stored |
| New ticket form checked minimum lengths on untrimmed text ("  ab  " passed, then got a 422) | Lengths checked on trimmed text (`trimmedLength`), like the server |
