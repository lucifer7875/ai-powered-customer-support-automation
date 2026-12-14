---
name: project-code-review
description: Review Support Automation backend (FastAPI, SQLAlchemy, CrewAI) code against its project guidelines. Use whenever asked to review, check, audit or verify code, diffs, MRs or PRs in this project.
---

# Project code review — backend

Run from `backend/`. Every `git diff` / `git log` uses `--relative` or `-- .` so only `backend/` is reviewed. Never edit code during a review (only fix mode, `/review-code --fix…`). Mask secrets / PII in the report (`sk_****`, `j***@x.com`).

## Workflow
1. Read the register `docs/code-review/open-issues.md` → re-check every `open` row of this branch at its location ±20 lines (moved → grep the evidence once): ✅ fixed · ⚠️ partly fixed · ❌ still open · ➖ gone. Skip `accepted`.
2. Range: last report for the same target has `Head: <sha>` that is an ancestor of HEAD → `<sha>..HEAD` (+ uncommitted); else / `--full-recheck` → `BASE...HEAD`.
3. Scope = changed lines only; drop config `ignore` globs (`.claude/review-config.json`), `.venv/`, `*.egg-info/`, caches, `skills-lock.json`, `.secrets.baseline`.
4. Classify areas → load ONLY the matching templates (+ `../code-guidelines/project-specific/templates/*` for the area):
| Area | Paths | Templates (`../code-guidelines/core-skills/templates/`) |
| --- | --- | --- |
| every review | – | `security.md`, `security-checklist.md` (B + C1/C5) |
| routes / contract | `app/api/**`, `app/schemas/**` | `api-design.md`, `python-fastapi-standards.md`, `project-rules.md` |
| services / agents | `app/services/**`, `app/agents/**` | `python-fastapi-standards.md`, `project-rules.md`, `project-performance.md` |
| models / migrations | `app/models/**`, `app/db/**`, `alembic/**` | `python-fastapi-standards.md`, `project-performance.md` |
| errors / logging | `app/core/**`, any `except` / `raise` / `logger` | `error-handling.md` |
| utils | `app/utils/**` | `project-rules.md` |
| tests | `tests/**` | `testing.md` |
| config / tooling | `pyproject.toml`, `.env.example`, `Dockerfile`, `alembic.ini` | `lint.md`, `security.md` |
| commits + branch | `git log --no-merges --format='%h %s' <range>` | `git-release.md` |
5. Run checks on changed `.py` files only: `.venv/bin/ruff check <files> --output-format concise | head -60` · `.venv/bin/ruff format --check <files>` · `.venv/bin/pyright <files> | head -60` · `.venv/bin/pytest -q | tail -15` (when code / tests changed).
6. Check in order: correctness, security, API, errors, performance, tests, standards, lint, project rules, docs, release (`templates/review-checklist.md`).
7. Write the report from `templates/report-template.md` → update the register → add the `docs/README.md` row.
8. **Last step:** `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <report path>` (never estimate tokens by hand; no `node` → leave placeholders, say so).

## Focused review (`/review-code <area> …`)
Load / run / check only the focus areas' templates and rule IDs (keyword table in `.claude/commands/review-code.md`); security files only when the focus includes security / db; the rest is "Not checked (focus)". Lint / pyright / pytest only for focus `lint` / `correctness`.

## Severity
| Level | Use for |
| --- | --- |
| P1 Critical | exploitable security hole, leaked secret, data loss / corruption, crash in main flow, type-check / build error |
| P2 High | functional bug, lint gate fails (incl. limits), missing validation, ❌ missing requirement, `API-7`, `ERR-1…3` |
| P3 Medium | guideline breach, missing test / test outside layout, `noqa` without reason, ⚠️ partial requirement, commit format, `CMT-2` |
| P4 Low | naming, copy, small refactor, out-of-scope change, branch name (`REL-3`), `CMT-1`, `CMT-3` |
Verdict: any P1 → `❌ Changes requested` · any P2 / P3 → `⚠️ Approve after fixes` · only P4 / none → `✅ Approve`.

## Finding rules
- A finding needs a rule ID AND the exact line quoted as Evidence (≤5 lines); no rule → Suggestions (not counted); can't quote → drop.
- Severity = the rule's fixed severity (raise only for a proven exploit / data loss, say why). Group duplicates into one finding with several Locations.
- Only changed lines count; untouched code → Pre-existing (not counted, not in the register). Baseline: 3 pyright errors in `app/core/error_handlers.py` (`lint.md`).
- Register ID = `<file stem> › <rule ID>` (+ `› <function>` if repeated); commits `<short sha> › REL-n`; branch `branch › REL-3`. Label New / Carried over.

## Token budget (whole run < 100,000 tokens)
1. `git diff --stat` first; read the diff with `-U3`; open only the needed range (±30 lines), never a file twice.
2. Load only the templates for touched areas (+ `security.md`, `security-checklist.md`).
3. Lint / type-check changed files only; keep relevant lines (`| head -60`); evidence ≤5 lines.
4. No subagents. Grep before reading. Diff > ~40k tokens → auth, security, DB, API first; rest under Needs verification with `--only <folder>`.
Chat = verdict + P1–P4 counts + fixed / still open / new + top 3 + total tokens + report path. Over 100k → Needs verification: "Over token budget — re-run with `--only <folder>`".
