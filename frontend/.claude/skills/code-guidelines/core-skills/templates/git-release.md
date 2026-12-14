# Git and release

Git root = the parent folder (`ai-powered-customer-support-automation/`, holds `frontend/` + `backend/`). Remote: GitHub (`origin`), so use `gh`.

## Commits
- Write Conventional Commits; commitlint (`commitlint.config.js`, `@commitlint/config-conventional`) enforces it in `commit-msg`.
  ✅ `feat(dashboard): add orders KPI card` (proposed - confirm: history has only `Initial commit`)
  ❌ `Initial commit` (no type; the one existing header, created before the hooks)
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert` (config-conventional).
- No em dash in commit messages; never `--no-verify`.
- Ticket key in the header: off (`ticketPattern: null` in `.claude/review-config.json`).

## Branches
- Base branch: `main` (`.claude/review-config.json` `baseBranch`, = `origin/HEAD`). Never push to `main` / `master` directly (`.husky/pre-push` blocks it).
- Branch names match `branchPattern` `{type}/{slug}`: `{type}` one of `feat`, `fix`, `chore`, `docs`, `refactor`, `test`; `{slug}` lowercase words joined by `-`. Exempt: `development`, `main`, `master`.
  ✅ `feat/ticket-list` (proposed - confirm: only `origin/main` exists)
  ❌ `Feature/Ticket_List` (wrong type, uppercase, underscore)
- `.husky/pre-commit` runs `node frontend/.claude/scripts/check-git-names.mjs branch`; `/review-code` reports a mismatch as a P4 `REL-3` finding.

## Versioning and changelog
- Semver tags, `CHANGELOG.md` and release tooling: none found (`TODO: confirm`). `package.json` has no `version` field; `git tag` is empty.
- Open a pull request into `main` with `gh pr create --base main`.

## Before a push
- `.husky/pre-push` runs `npm run typecheck`, `npm test`, then `npm audit --audit-level=high` when the push range touches `frontend/`; fix failures, never bypass.
