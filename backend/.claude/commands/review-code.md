---
description: Review backend code (branch, paths, PR, branch or full) against the project guidelines; saves a report, tracks issues, can fix findings
argument-hint: "[focus areas] [files/folders... | MR-number | branch | full <branch> [paths]] [--focus areas] [--only folder] [--base branch] [--full-recheck] [--accept <ID> \"reason\"] [--fix-all | --fix <IDs>] [--report path]"
---

Review with the `project-code-review` skill (`.claude/skills/project-code-review/SKILL.md`) and `templates/report-template.md`. Arguments: `$ARGUMENTS`
Run everything from `backend/` (git root is the parent; use `--relative` / `-- .`). Config: `.claude/review-config.json`.

## Flags
- `--fix-all` / `--fix <IDs>` → **Fix mode** (below); runs no new review.
- `--accept <ID> "<reason>"` → set that row in `docs/code-review/open-issues.md` to `accepted` + reason + date; no review.
- `--full-recheck` → ignore the last report's Head, review `BASE...HEAD` (register still used).
- `--only <folder>` → filter any mode · `--report <path>` → report for fix mode · `--base <branch>` → base.

## Base + modes (always three-dot)
Base: `--base` → config `baseBranch` (`main`) → origin/HEAD → development/develop/main/master. Remote `origin` exists → `git fetch origin --prune`, `BASE=origin/<base>`; else local `<base>` (say so); base without commits → review staged + unstaged files fully.
| Argument | Range |
| --- | --- |
| empty | `BASE...HEAD` + uncommitted + untracked (`git status --porcelain -- .`) |
| paths | same, `-- <paths>`; no changes → review those files fully |
| number | ask (AskUserQuestion): No description — standard review · Use the PR's description (`gh pr view <n> --json title,body`) · Other (typed). None → `gh pr diff <n>` vs its target. Given → `git fetch origin pull/<n>/head:mr-<n>`, review `BASE...mr-<n>`, split into R1, R2… → ✅ done / ⚠️ partial (P3) / ❌ missing (P2), out-of-scope → P4, fill `Requirement coverage`. Focused review → skip the question |
| branch | `BASE...origin/<branch>` |
| `full <branch> [paths]` | `git ls-tree -r --name-only <branch> -- .` + `git show <branch>:<file>`; always full range; no branch-name check |
Skip lockfiles, `.venv/`, `*.egg-info/`, caches, `skills-lock.json`, `.secrets.baseline`, config `ignore`. >300 files → show the plan, ask.

## Issue register + incremental review (every mode)
1. Read `docs/code-review/open-issues.md` (missing → create, run full). 2. Re-check this branch's `open` rows (±20 lines). 3. Last report for the target has `Head` that is an ancestor of HEAD → review `<Head>..HEAD` only. 4. Label New / Carried over. 5. Report header `Head: <sha>` + `Previous findings`. 6. Register: fixed → `fixed` + date · still open → bump `Last checked` · gone → `gone` · new → `open` row. Never delete rows.

## Name checks (`git-release.md`)
`branchPattern` `{type}/{slug}` → check the branch (current / PR source / `<branch>` arg) unless in `exemptBranches` → `REL-3` P4, ID `branch › REL-3`. `ticketPattern` null → no ticket check. Commit headers in the range not Conventional → `REL-1` P3, ID `<short sha> › REL-1`. Match with the same regex as `.claude/scripts/check-git-names.py` (`python3 -c`). Never fixed by `--fix`.

## Focus mode — `/review-code <area>[,<area>] [target]` or `--focus <areas>`
| Keywords | Rule IDs | Templates loaded |
| --- | --- | --- |
| `security`, `sec` | `SEC-*`, `C*-*`, `COR-6`, `COR-7` | `security.md`, `security-checklist.md` |
| `database`, `db` | `C*-*`, `COR-3…5` | `security-checklist.md` (section C) |
| `accessibility`, `a11y` | `A11Y-*` | no UI → "no UI, nothing to check", stop |
| `performance`, `perf` | `PERF-*` | `project-performance.md` |
| `correctness`, `bugs` | `COR-*` | `python-fastapi-standards.md` |
| `api` | `API-*` | `api-design.md` |
| `errors`, `"error handling"` | `ERR-*` | `error-handling.md` |
| `tests`, `testing` | `TST-*` | `testing.md` |
| `standards`, `style` | `STD-*`, `CMT-*` | `project-rules.md`, `python-fastapi-standards.md` |
| `lint` | `LINT-*` | `lint.md` |
| `docs` · `release` | `DOC-*` · `REL-*` | – · `git-release.md` |
| `"<free text>"` | rule IDs whose area matches; rest → Suggestions | closest templates |
Leading keyword words = focus; a word that is also a path / branch → ask once. Only focus rule IDs count; verdict `⚠️ Approve after fixes (focus: security)`; report fills `Focus` + `Not checked (focus)`; register re-check + baseline only for focus rules; PR number → no description question.

## Report + chat
- Save `docs/code-review/<YYYY-MM-DD>-<HHmm>-<target>[-<focus>].md` (target = branch / `mr-<n>` / `full-<branch>` / first path, `/` → `-`); never overwrite (add `-2`); every verified finding, no cap.
- **Last step:** `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <path>`.
- Add a row at the top of **Code reviews** in `docs/README.md` (date, target [`· focus`], verdict, P1/P2/P3/P4, fixed / open / new, total tokens, link).
- Chat: verdict + P1–P4 counts + fixed / still open / new + top 3 + total tokens + report path.
- Token budget < 100k per run; diff > ~40k tokens → risk folders first (`app/api`, `app/agents`, `app/db`, `alembic`), rest under Needs verification with `--only` commands.

## Fix mode — `--fix-all` · `--fix P2-1,P3-4` · `--fix P1,P2` · `--fix "<register ID>"`
- Report: `--report` → newest report in `docs/code-review/` for the target. None → "Run `/review-code` first", stop. No P1–P4 → "Nothing to fix", stop. Unknown ID → list valid IDs, stop.
- Never fixed: Suggestions, Pre-existing, `accepted` rows, ❌ missing requirements (feature work), `REL-*` (tell the user `git branch -m …` / reword command).
- Report `Head` ≠ HEAD → re-locate each finding by grepping its Evidence; not found → ⏭ skipped "code changed — re-run `/review-code`".
- Plan first: one table (finding · ID · file · one-line fix). Ask once (one AskUserQuestion) only for risky fixes: Alembic migration / model schema · API contract or response shape (every `API-7`) · add / upgrade / remove a dependency · delete a file · > 5 files · any UI or business-logic change. No → skip it.
- **No-side-effect guard:** business logic stays identical for every valid input (return values, status transitions, DB writes, response shape + status codes); security / validation fixes only reject invalid input. Classify each fix `none` / `business logic`; not `none` → risky question; No / unclear → ⏭ skipped "changes business logic". After each fix check its `git diff` hunks; a line outside the finding's location or an unapproved behaviour change → undo that fix → ❌ failed.
- Tests prove it: `pytest` on the touched modules **before** (baseline) and after; a test that passed must still pass; never edit or delete an assertion — only add tests.
- Fix P1 → P4, one at a time: read location ±30 lines; apply the report's Fix with `core-skills` + `project-specific` + `security-checklist.md` + the Ponytail precedence line; smallest change; `LINT-*` → `ruff check --fix <files>` + `ruff format <files>` first; `CMT-*` → author from `git blame`, never fill a blank `@author`; P1 / P2 Security or Correctness → add a regression test (`testing.md` layout).
- Verify once: ruff + pyright on changed files, `pytest` (compare with baseline). A failure from a fix → correct once; still failing → undo only that fix's own edits (never `git checkout` / `git stash`) → ❌ failed.
- Append to the report (don't rewrite it):
  ```markdown
  ## Fix log — <YYYY-MM-DD HH:mm>
  | Finding | ID | Result | Impact | Files | Note |
  | --- | --- | --- | --- | --- | --- |
  | P2-1 | `<register ID>` | ✅ fixed / ⏭ skipped / ❌ failed | none / business logic (approved) | `<file:line>` | <reason if not fixed> |
  Checks: lint <pass/fail> · type-check <pass/fail> · tests <pass/fail/not run> (baseline <n> passing → now <n> passing)
  Tokens (fix run): {{input_tokens}} input ({{cache_read_tokens}} cache reads) · {{output_tokens}} output · {{total_tokens}} total
  ```
- Register: fixed rows stay `open`, Note `fix applied <date> — confirm with /review-code`. Last step: `fill-token-usage.mjs --report <path>`.
- Chat: ✅ fixed n · ⏭ skipped n · ❌ failed n · files · checks · approved behaviour changes · tokens · next `/review-code` · suggested commit `fix: resolve review findings P2-1, P3-4`. Never commit. `--focus` + `--fix-all` → only focus-area findings. Budget < 100k: P1 / P2 first, print `--fix <IDs>` for the rest.

## Examples
```
/review-code                                   # current branch vs origin/main
/review-code app/api/routes                    # only these paths
/review-code 12                                # PR #12 (asks for a description)
/review-code feat/ticket-crud-api              # another branch
/review-code full main                         # whole branch
/review-code --only app/agents                 # one folder
/review-code --full-recheck                    # ignore last Head
/review-code --accept "<register ID>" "<reason>"
/review-code --fix-all                         # fix every finding of the last report
/review-code --fix P2-1,P3-4
/review-code security                          # focused review
/review-code a11y app                          # → "no UI, nothing to check"
/review-code security,perf 12
```
