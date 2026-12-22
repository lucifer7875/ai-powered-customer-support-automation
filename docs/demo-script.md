# Demo script

A 15-minute walk-through of the POC (BE-016, FE-012): five showcase tickets, then the knowledge base and the
dashboard. The tickets are from `backend/ticket-service/data/sample_tickets.json`, so the expected labels are known.

## Before the demo

1. Clean stack with keys set (see the root `README.md`):
   `docker compose down -v && docker compose up --build`.
2. Check the `ticket-service` log says `KB seed: 24 created` (or "skipped: the knowledge base already has
   articles" on a later start).
3. Log in at http://localhost:5173 as the Super Admin (`SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD`).
4. Optional warm-up: create one throwaway ticket, so the first LLM call is not made in front of the audience.
5. Keep a second tab on the Dashboard to show the numbers move.

Every ticket is created the same way: sidebar **New ticket**, fill in the four fields, **Create ticket**. The
ticket page opens at once and the **AI progress** card shows Classifier, KB Searcher and Reply Writer moving from
pending to running to done (or skipped) without a page reload. The draft and sources appear when the run ends.

## 1. Password reset: drafted, approved as is

| Field | Value |
| --- | --- |
| Customer name | Khushi Patel |
| Customer email | hardik.rajput@devitpl.com |
| Subject | Password reset email not arriving |
| Message | I forgot my password and requested a reset three times, but the email never arrives. I checked the spam folder too. How can I get back in? |

**Expected:** Account, Medium, a confidence above 0.6. Sources include "Password reset email not arriving" and
"Resetting your password" (each title opens the article in the knowledge base). A polite draft greets Chloe and
explains the steps from those articles only.

**Show:** the steps updating live; the classification card with confidence and reasoning; the source links.
Then **Approve**, confirm **Approve reply**. Status becomes Approved, the reply has the "Approved" badge.
Finally **Mark resolved**.

## 2. Double charge: draft edited, then approved

| Field | Value |
| --- | --- |
| Customer name | Dipak Vidani |
| Customer email | harmitsinghrajput9@gmail.com |
| Subject | Charged twice this month |
| Message | Hi, my card was charged twice for the March subscription (two payments of 49 USD on the same day). Please refund the duplicate charge. |

**Expected:** Billing, Medium. Source "Duplicate or double charges". The draft explains the duplicate-charge refund.

**Show:** **Edit**, add a personal sentence (for example "I have asked our billing team to prioritise this."),
**Approve edited reply**. The reply shows "Approved" and "Edited": the dashboard counts it as approved with
edits, so it does not count towards "Approved without edits".

## 3. Outage: urgent, escalated to a human

| Field | Value |
| --- | --- |
| Customer name | Aayush solanki |
| Customer email | aayush.solanki@devitpl.com |
| Subject | Dashboard down for the whole team |
| Message | Since 9 am nobody in our company can open the dashboard, we only get a 500 error page. Our support operation is completely stopped. |

**Expected:** Technical, **Urgent**. The run stops after the Classifier: KB Searcher and Reply Writer show
"Skipped". Status Escalated, the warning banner "Escalated to a human", no draft.

**Show:** urgent tickets never get an automatic answer. A person replies, then **Mark resolved**.

## 4. Vague ticket: low confidence, escalated

| Field | Value |
| --- | --- |
| Customer name | Uday Faldu |
| Customer email | hardiksinh.devitpl@gmail.com |
| Subject | It is not working again |
| Message | It stopped working again since yesterday. Same as last time. Please look into it. |

**Expected:** a confidence below 0.6 (the reasoning says the ticket is unclear), so it is escalated like ticket 3,
whatever category the AI picks.

**Show:** the AI says when it is not sure instead of guessing; the threshold is `CONFIDENCE_THRESHOLD` (0.6).

## 5. Billing date: draft rejected with a reason

| Field | Value |
| --- | --- |
| Customer name | Jigar Patel |
| Customer email | harmitsinghrajput6@gmail.com |
| Subject | Change billing date |
| Message | Is it possible to move our billing date from the 3rd to the 25th of each month to match our payroll cycle? |

**Expected:** Billing, Low. Source "Changing your billing date"; a draft is written.

**Show:** the reviewer disagrees: **Reject**, reason "We agreed a custom date with this customer, I will reply
myself.", **Reject draft**. Status Rejected, the reason shows under the reply. Then **Mark resolved**.

## 6. Knowledge base

1. Sidebar **Knowledge base**: 24 articles, search "invoice", filter by category.
2. **Add article**: title "Holiday support hours", category General, content "During public holidays the support
   team answers within 48 hours instead of 24 hours." **Save** shows "Saving and indexing..." while it embeds.
3. Create a ticket asking "Do you answer tickets on public holidays?": the new article appears in its sources.
4. Delete the article; tickets that cited it now list "Deleted article (#id)".

## 7. Dashboard

Sidebar **Dashboard** (last 30 days): total tickets, approved without edits, escalation rate, average AI processing
time, failed AI runs, and tickets by category, priority and status. Every number comes from the server.

On a clean stack, the five showcase tickets alone give: approved without edits 50% (ticket 1 of the 2 approved
replies; a rejected draft is not counted), escalation rate 40% (2 of 5 finished runs). The warm-up and knowledge
base tickets shift these a little. The >= 60% target is measured in a real review session (create the 20 labelled
tickets, review every draft, read the dashboard) and recorded in `docs/test-report.md`, not in this short script.

## If something goes wrong

- **A run fails** (red banner "The AI run failed"): usually the LLM key, a rate limit or the 120 s timeout. Fix
  the cause, then **Retry AI** on the banner: a new run starts and the tracker follows it.
- **The AI labels a ticket differently** than above: say so; the accuracy over all 20 labelled tickets is in
  `docs/test-report.md`. The review step exists exactly for this.
- **No sources and the ticket escalates as "not grounded"**: the knowledge base is empty (see Troubleshooting in
  the root `README.md`).
