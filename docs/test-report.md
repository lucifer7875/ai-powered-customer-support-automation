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
| 9 | Review session: create the 20 labelled tickets, review every draft as a real reviewer would, read "Approved without edits" on the dashboard | - |
| 10 | Clean clone: `docker compose down -v && docker compose build --no-cache && docker compose up`, KB seeded, demo script runs | - |

## Bugs found and fixed in the test phase

| Bug | Fix |
| --- | --- |
| CrewAI's native Gemini client ignores `timeout` and `max_retries`: Gemini calls had no retry and no time limit | Retries per agent step for every provider (`app/agents/retry.py`) and a whole-run timeout (`RUN_TIMEOUT_SECONDS`) |
| An unreadable classifier answer failed the run instead of going to a human | Escalated as "Classifier answer could not be read" |
| An ungrounded draft (no valid source) was stored as `AI_DRAFTED` | Escalated as "Draft not grounded in the knowledge base", no reply stored |
| New ticket form checked minimum lengths on untrimmed text ("  ab  " passed, then got a 422) | Lengths checked on trimmed text (`trimmedLength`), like the server |

## Results vs success metrics (BE-017, FE-013)

Fill in the Result column from the runs above; "Pending" means the run still needs Docker and the API keys.

| Metric | Target | Result | Source |
| --- | --- | --- | --- |
| Classification accuracy on 20 labelled tickets | >= 80% | Pending | Accuracy section above |
| AI drafts approved without edits | >= 60% | Pending | Dashboard after manual check 9 |
| Average AI processing time per ticket | < 60 s | Pending | Accuracy section above, dashboard |
| Whole stack starts with one command | `docker compose up` | Pending (built for it: migrations, roles, Super Admin and KB seed on start) | Manual check 10 |
| Every endpoint and screen respects the user's rights | 401 / 403 tested, UI hides forbidden actions | Met | `tests/api/test_permissions.py` (every `/api` route), frontend rights tests |

## Lessons learned

- **Check what the framework really does with a setting.** CrewAI's native Gemini client ignored `timeout` and
  `max_retries`; only reading its code showed it. Retries now sit in our own code, so they hold for any provider.
- **Escalating beats guessing.** Low confidence, unreadable model output and drafts without a source all go to a
  human, and a reviewer approves every draft, so a wrong AI answer never reaches a customer by itself.
- **Keep the AI work out of the request.** Background runs with live status polling made the UI feel fast, and a
  run timeout plus "Retry AI" made failures recoverable without a developer.
- **Fake the LLM in tests, measure it separately.** Automated tests never call a real model; the accuracy script
  measures the real one. Both are needed: green tests say nothing about answer quality.
- **Seed carefully.** Seeding the knowledge base on every start would undo edits made in the UI, so the start-up
  seed only fills an empty knowledge base.

## Next steps (after the POC)

1. **Email intake:** create tickets from a support mailbox (IMAP or a provider webhook) instead of the web form.
2. **Send the approved reply:** email the customer from the app and track the conversation in the ticket.
3. **Queue workers:** move AI runs from in-process background tasks to a queue (for example Redis + a worker), so
   runs survive restarts and scale out.
4. **Monitoring:** structured logs with run and request ids into a log store, metrics for run time, failures and
   LLM cost, alerts on failed-run spikes.
5. **Notifications:** tell reviewers when a draft is ready or a ticket is escalated.
6. **Production deploy:** a reverse proxy for `/api` (the Vite dev proxy is not for production), HTTPS, secrets in
   a secret store, a production frontend build.
7. **Quality loop:** use rejected drafts and their reasons to improve prompts and knowledge base articles; rerun
   the accuracy report after each change.

