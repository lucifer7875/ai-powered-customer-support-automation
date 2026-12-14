# Git and release

Git root = the parent folder (shared with `frontend/`). Run git commands from `backend/`; add `--relative` to `git diff` so paths and scope stay inside `backend/`.

## Branches (`.claude/review-config.json`)
- Base branch `main`. Never push to `main` / `master` directly — the pre-push hook blocks it; open a PR.
- Branch name = `branchPattern` `{type}/{slug}`: `{type}` ∈ `feat`, `fix`, `chore`, `docs`, `refactor`, `test`; `{slug}` = lower-case words joined by `-`. Exempt: `main`, `master`.
  ✅ `feat/ticket-crud-api` — proposed — confirm (no feature branch exists yet)
  ❌ `feature/TicketCRUD` (wrong type, upper case) · `ticket-crud` (no type)
- No ticket key is required (`ticketPattern: null`); mentioning `BE-0xx` in the body is allowed.

## Commits — Conventional Commits (checked by the commit-msg hook)
- Header `<type>(<optional scope>): <summary>`, imperative, lower-case summary, no trailing period.
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`; `security:` fixes use `fix(security): ...`.
  ✅ `feat(tickets): add ticket CRUD endpoints` — proposed — confirm (history has only `Initial commit`)
  ❌ `Initial commit` style headers from now on · `Added tickets.`
- One logical change per commit; migrations go in the same commit as the model change.
- Never commit `.env`, `.venv/`, `*.egg-info/`, caches (`.gitignore`).

## Versioning and release
- Version lives in `pyproject.toml` (`version = "0.1.0"`); SemVer: breaking API change (`api-design.md`) → minor while `0.x`, fix → patch.
- Tags `v<version>` on `main` after the PR merges: `gh release create v0.1.0 --generate-notes` (`gh` installed). No tags exist yet.
- `CHANGELOG.md` — `TODO: confirm` (none exists); until then the GitHub release notes are the changelog.

## Name checks (`/review-code`, and the hooks)
| Check | Severity | Rule |
| --- | --- | --- |
| Branch name does not match `{type}/{slug}` (not in `exemptBranches`) | P4 | `REL-3` |
| Commit header without ticket | off (`ticketPattern: null`) | `REL-2` |
- Fixing either means rewriting history or renaming the branch (`git branch -m <new-name>`) — never done by `/review-code --fix`.
