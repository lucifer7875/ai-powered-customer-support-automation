---
description: Review code of this project (branch, paths, MR/PR, other branch or whole branch) against its guidelines, save a P1-P4 report, or fix findings from a saved report.
argument-hint: '[focus areas] [files/folders... | MR-number | branch | full <branch> [paths]] [--focus areas] [--only folder] [--base branch] [--full-recheck] [--accept <ID> "reason"] [--fix-all | --fix <IDs>] [--report path]'
---

Arguments: $ARGUMENTS

Use the `project-code-review` skill (`.claude/skills/project-code-review/SKILL.md`) and `templates/report-template.md`. Config: `.claude/review-config.json`.

## Setup

- Base: `--base` → config `baseBranch` (`main`) → origin/HEAD → development / develop / main / master. Remote = config `remote`; exists → `git fetch <remote> --prune`, `BASE=<remote>/<base>`; no remote → local `<base>` (say so); base has no commits or no git repo → review staged + unstaged files fully (no repo: all files under `app/`).
- Skip `node_modules/`, `build/`, `.react-router/`, `coverage/`, lockfiles, binaries, config `ignore`. More than 300 files → show the plan and ask.

## Modes (always three-dot `BASE...X`)

| Argument                | Range                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (empty)                 | `BASE...HEAD` + uncommitted + untracked                                                                                                                                                                                                                                                                                                                                                                                                   |
| paths                   | same `-- <paths>`; no changes → review those files fully                                                                                                                                                                                                                                                                                                                                                                                  |
| number                  | ask first (AskUserQuestion): No description - standard review · Use the MR/PR description (`glab mr view` / `gh pr view --json title,body`) · Other = typed. None → MR/PR diff vs its target (`glab mr diff` → `gh pr diff` → fetch `merge-requests/<n>/head` / `pull/<n>/head`). Description → fetch head to `mr-<n>`, review `BASE...mr-<n>`, split into R1, R2… → ✅ / ⚠️ (P3) / ❌ (P2), out-of-scope → P4, fill Requirement coverage |
| branch                  | `BASE...<remote>/<branch>`                                                                                                                                                                                                                                                                                                                                                                                                                |
| `full <branch> [paths]` | `git ls-tree -r --name-only <branch>` + `git show <branch>:<file>`; always full range; no branch-name check                                                                                                                                                                                                                                                                                                                               |
| `--only <folder>`       | filter any mode                                                                                                                                                                                                                                                                                                                                                                                                                           |

## Issue register + incremental review (every mode)

1. Read `docs/code-review/open-issues.md`; re-check open issues of this branch (±20 lines): ✅ fixed / ⚠️ partly / ❌ still open / ➖ gone; skip `accepted`.
2. Last report for the same target has `Head` that is an ancestor of HEAD → review `<Head>..HEAD` only; `--full-recheck` → full range (register still used).
3. Label findings New / Carried over (same register ID); report counts = still open + new; update the register (never delete rows).

- `--accept <ID> "reason"` → set that row `accepted` + reason + date; run no review.
- Name checks: `branchPattern` (`REL-3`, P4, `branch › REL-3`) on the current / MR source / `<branch>` once per run; `ticketPattern` (`REL-2`, P3) on `git log --no-merges --format='%h %s' <range>` when not `null`. Match with `node -e` using the same logic as `.claude/scripts/check-git-names.mjs`.

## Focus (`/review-code <area>[,<area>] [target]` or `--focus <areas>`)

| Keywords                | Rule IDs                                   | Templates                                                           |
| ----------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| `security`, `sec`       | `SEC-*`                                    | `security.md`, `security-checklist.md`                              |
| `database`, `db`        | `C*-*`                                     | none: frontend-only, no section C → "no DB, nothing to check", stop |
| `accessibility`, `a11y` | `A11Y-*`                                   | `accessibility.md`                                                  |
| `performance`, `perf`   | `PERF-*`                                   | `project-performance.md`                                            |
| `correctness`, `bugs`   | `COR-*`                                    | `react-standards.md`                                                |
| `tests`, `testing`      | `TST-*`                                    | `testing.md`                                                        |
| `standards`, `style`    | `STD-*`                                    | `project-rules.md`, `react-standards.md`                            |
| `lint`                  | `LINT-*`                                   | `lint.md`                                                           |
| `errors`                | `ERR-*`                                    | `error-handling.md`                                                 |
| `docs` · `release`      | `DOC-*` · `REL-*`                          | – · `git-release.md`                                                |
| `"<free text>"`         | IDs whose area matches; rest → Suggestions | closest templates                                                   |

- Leading words matching a keyword = focus; a word that is also a path / branch → ask once. Only focus IDs count; lint + type-check only for `lint` / `correctness` / all. Verdict `(focus: <areas>)`, report fills `Focus` + `Not checked (focus)`. Register: re-check only focus rules; baseline = last report whose Focus covers this one. MR number → no description question ("requirement check skipped (focused review)").

## Token budget

Whole run < 100k tokens: follow the skill's cheapest-path rules. Diff over ~40k tokens or full mode → highest-risk folders first (`app/shared/lib`, `app/routes`, `app/modules/*/pages`), rest under Needs verification with `--only` commands.

## Output

- Save `docs/code-review/<YYYY-MM-DD>-<HHmm>-<target>[-<focus>].md` (target = branch / `mr-<n>` / `full-<branch>` / first path, `/` → `-`); create the folder; never overwrite (add `-2`); every verified finding, no cap; `Head: <sha>`.
- Last step: `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <path>`.
- Add a row at the top of **Code reviews** in `docs/README.md` (date, target `<target>[ · <focus>]`, verdict, P1/P2/P3/P4, fixed / open / new, total tokens, link).
- Chat: verdict + P1–P4 counts + fixed / still open / new + top 3 + total tokens + report path.

## Fix mode (`--fix-all` / `--fix <IDs>`): runs no new review

- Selectors: `--fix-all` (all P1–P4) · `--fix P2-1,P3-4` (report numbers, `--fix-P2-1` accepted) · `--fix P1` / `--fix P1,P2` (severity) · `--fix "<register ID>"`. `--focus` limits to those areas. Unknown ID → list valid IDs, stop.
- Never fixed: Suggestions, Pre-existing, `accepted` rows, ❌ missing requirements (new work), `REL-*` name findings (print the rename / reword command).
- Report: `--report <path>` → newest report for the target in `docs/code-review/`; none → "Run `/review-code` first"; no P1–P4 → "Nothing to fix". Report `Head` ≠ HEAD → re-locate by grepping Evidence; not found → ⏭ skipped "code changed - re-run `/review-code`".
- Plan: print a table (finding · ID · file · one-line fix). Ask once (batched AskUserQuestion) only for risky fixes: public contract / response shape, add / upgrade / remove a dependency (incl. `npm audit fix`), delete a file, one finding touching more than 5 files, any UI or business-logic change. No → skip.
- No-side-effect guard (STRICT): business logic stays identical for every valid input (return values, URL state, requests, permissions); security / validation fixes only reject invalid input. UI: no change to markup, classNames, layout, copy, routes, props; a11y / state fixes add only what the rule names (`aria-label`, `alt`, a loading / error branch). Classify each fix `none` / `UI` / `business logic`; not `none` → risky question; No or unclear → ⏭ skipped "changes UI / business logic". After each fix check its `git diff` hunks; a change outside the finding or an unapproved behaviour change → undo that fix → ❌ failed.
- Tests are the proof: run `npx vitest run <touched test files>` before (baseline) and after; a passing test must still pass; never edit or delete an assertion, only add tests.
- Fix P1 → P4, one at a time: read location ±30 lines, apply the report's Fix per `core-skills` + `project-specific` + `security-checklist.md` + the Ponytail precedence line; smallest change, no unrelated edits. `LINT-*` → `npx eslint --fix <files>` first. `CMT-*` → author from `git blame`, never fill a blank `@author`.
- Verify once: `npx eslint --max-warnings=0 <changed files>`, `npm run typecheck`, touched tests. A fix breaks a check → correct once, else undo only that fix's edits (never `git checkout` / `git stash`) → ❌ failed.
- Append to the report: `## Fix log - <YYYY-MM-DD HH:mm>` table `| Finding | ID | Result | Impact | Files | Note |` + `Checks: lint · type-check · tests (baseline <n> passing → now <n>)` + `Tokens (fix run): {{input_tokens}} input ({{cache_read_tokens}} cache reads) · {{output_tokens}} output · {{total_tokens}} total`; then run `fill-token-usage.mjs --report <path>`.
- Register: fixed rows stay `open` with Note `fix applied <date> - confirm with /review-code`.
- Chat: ✅ fixed n · ⏭ skipped n · ❌ failed n · files · checks · approved non-`none` impacts · tokens · next `/review-code` · suggested commit `fix: resolve review findings P2-1, P3-4`. Never commit. Budget < 100k: P1 / P2 first, print `--fix <IDs>` for the rest.

## Examples

```
/review-code                                   # current branch vs origin/main
/review-code app/shared/components             # these paths only
/review-code 42                                # MR/PR 42 (asks for a description)
/review-code feat/<slug>                       # another branch
/review-code full main app/shared/lib          # whole branch, these paths
/review-code --full-recheck                    # ignore the last Head, full range
/review-code --accept "<register ID>" "<reason>"
/review-code security                          # focused: security only
/review-code a11y app/shared/components        # focused, paths
/review-code security,perf 42                  # focused MR/PR
/review-code --fix-all                         # fix every finding of the last report
/review-code --fix P2-1,P3-4                   # fix selected findings
/review-code --only app/modules/dashboard      # filter any mode
```
