---
description: Create or update the doc for a backend feature in docs/features/ and keep docs/README.md current
argument-hint: "[feature | paths | MR-number | branch] [--new | --enhance] [--base branch]"
---

Write or update a feature doc for the Support Automation backend. Arguments: `$ARGUMENTS`
Run from `backend/`; config `.claude/review-config.json` (`docsDir: docs/features`, `docsIndex: docs/README.md`).

## Source
- Same base + modes as `/review-code` (empty = `BASE...HEAD` + uncommitted · paths · PR number · branch), always `-- .` / `--relative`.
- Feature name → grep for its files in each service (`ticket-service/`, `auth-service/`): `app/api/routes/<feature>.py`, `app/services/<feature>_service.py`, `app/models/<feature>.py`, `app/schemas/<feature>.py`, `app/agents/`, `tests/**/test_<feature>*.py`.
- The "why": `git log --format='%h %s%n%b' -- <files>`, the PR description (`gh pr view <n> --json title,body`), and the ticket in `requirement/template/BE-0xx-*.md`.
- Token budget < 100k: `git diff --stat` first, read only needed ranges, never a file twice.

## NEW or ENHANCE
- `docs/features/<feature>.md` exists → ENHANCE, else NEW; `--new` / `--enhance` override. Several features in the diff → ask which (AskUserQuestion).
- NEW sections (drop empty ones): `Updated: <YYYY-MM-DD>` · Overview · Why · How it works (mermaid if 3+ parts, e.g. route → service → agent → DB) · Usage · Configuration (env vars by name) · API (method, path, request / response schema, error codes) · Files · Security · Testing · Limitations · Changelog.
- ENHANCE: edit only the affected sections, remove outdated text, add `## Migration` for breaking API changes (`api-design.md`), update `Updated:`, add one Changelog line.

## Rules
- Only facts from the code; unknown → `TODO:`. No secrets — env vars by name only (`LLM_API_KEY`, never its value).
- ≤120 lines per doc; longer → split into `<feature>-<part>.md` and link them.
- Docs live only in `docs/features/`; never in `.claude/`, `app/` or `requirement/`.
- Update the **Features** table in `docs/README.md` (Feature · Doc · Updated · Summary); create `docs/README.md` from its header if missing. No separate index inside `docs/features/`.
- Don't commit; suggest `docs(<feature>): add <feature> doc` or `docs(<feature>): update <feature> doc`.

## Examples
```
/feature-docs health                     # NEW docs/features/health.md from app/api/routes/health.py
/feature-docs error-handling             # app/core/error_handlers.py + exceptions.py
/feature-docs pagination --new           # app/utils/pagination.py
/feature-docs app/api/routes             # docs for features changed in these paths
/feature-docs 12 --enhance               # update docs from PR #12
```
