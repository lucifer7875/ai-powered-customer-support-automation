---
name: project-code-review
description: Review react-router-vite-library code against its project guidelines. Use whenever asked to review, check, audit or verify code, diffs, MRs or PRs in this project.
---

# Project code review

Never edit code during a review (only `/review-code --fix-all | --fix <IDs>` changes code). Mask secrets / PII in reports (`sk_****`, `j***@x.com`).

## Workflow

1. Read `docs/code-review/open-issues.md` (missing: create it, run a full review). Re-check every `open` row of this branch at its location ±20 lines (moved: grep the evidence once): ✅ fixed · ⚠️ partly fixed · ❌ still open · ➖ gone. Skip `accepted`.
2. Range: last report for the same target has `Head: <sha>` that is an ancestor of HEAD → `<sha>..HEAD` + uncommitted; else (or `--full-recheck`) `BASE...HEAD`. Drop `build/`, `.react-router/`, `coverage/`, lockfiles, config `ignore`.
3. Classify touched areas and load ONLY their templates from `../code-guidelines/core-skills/templates/` + `../code-guidelines/project-specific/templates/*` for that area. Every review loads `security.md` + `security-checklist.md` (sections A + D; B only for backend code).
4. Run lint + type-check on changed files; check in order: correctness, security, errors, performance, accessibility, tests, standards, project rules, docs, release (+ `REL-2` / `REL-3` name checks from `.claude/review-config.json`).
5. Write the report from `templates/report-template.md`, label each finding New / Carried over, then update the register (fixed / bump `Last checked` / gone / new `open` rows; never delete rows).
6. Last step: `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <report path>` (never estimate tokens; no `node`: leave placeholders and say so).

| Area                                                                                                                                                                           | Path globs                                                                                               | Templates                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| pages / routes                                                                                                                                                                 | `app/modules/*/pages/**`, `app/routes/**`, `app/root.tsx`, `app/routes.ts`                               | `react-standards.md`, `project-rules.md`, `ui-builder.md`, `accessibility.md` |
| components                                                                                                                                                                     | `app/shared/components/**`, `app/modules/*/components/**`                                                | `react-standards.md`, `ui-builder.md`, `accessibility.md`                     |
| hooks / lists                                                                                                                                                                  | `app/**/hooks/**`, `app/shared/components/data-table.tsx`, `list-*.tsx`                                  | `react-standards.md`, `project-performance.md`                                |
| lib / errors / env                                                                                                                                                             | `app/shared/lib/**`                                                                                      | `error-handling.md`, `project-rules.md`                                       |
| constants                                                                                                                                                                      | `app/shared/constants/**`, `app/modules/*/constants.ts`                                                  | `project-rules.md`                                                            |
| styles                                                                                                                                                                         | `app/styles/**`                                                                                          | `ui-builder.md`, `accessibility.md`                                           |
| tests                                                                                                                                                                          | `app/**/*.test.ts(x)`, `app/shared/test/**`, `vitest.*`                                                  | `testing.md`                                                                  |
| tooling / hooks                                                                                                                                                                | `eslint.config.js`, `vite.config.ts`, `tsconfig.json`, `package.json`, `.husky/**`, `.claude/scripts/**` | `lint.md`, `git-hooks.md`                                                     |
| commits / branch                                                                                                                                                               | `git log` range, branch name                                                                             | `git-release.md`                                                              |
| docs                                                                                                                                                                           | `docs/**`, `README.md`, `CLAUDE.md`                                                                      | (DOC checks)                                                                  |
| Focused review (`/review-code <area>`): load / run / check only the focus areas; the rest goes to "Not checked (focus)". Security files only when the focus includes security. |

## Severity and verdict

| Level                                                                                                        | Use for                                                                                              |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| P1 Critical                                                                                                  | exploitable XSS, leaked secret, data loss, crash in main flow, type-check / build error              |
| P2 High                                                                                                      | functional bug, lint gate fails, missing validation, a11y blocker, ❌ missing requirement, `ERR-1…3` |
| P3 Medium                                                                                                    | guideline breach, missing test / state, disable without reason, ⚠️ partial requirement, `CMT-2`      |
| P4 Low                                                                                                       | naming, copy, small refactor, out-of-scope change, branch-name mismatch, `CMT-1` / `CMT-3`           |
| Verdict: any P1 → ❌ Changes requested · any P2 / P3 → ⚠️ Approve after fixes · only P4 / none → ✅ Approve. |

- A finding needs a rule ID from `templates/review-checklist.md` AND the quoted line as Evidence; else Suggestions (not counted) or drop it.
- Severity = the rule's fixed severity. Untouched lines → Pre-existing (not counted, not in the register). Lint baseline (`lint.md › Baseline`) is not a finding.
- Register ID = `<file stem> › <rule ID>` (`› <function>` if repeated); commits `<sha> › REL-2`, branch `branch › REL-3`.

## Token budget (whole run < 100,000 tokens)

1. `git diff --stat` first, then the diff with `-U3`; read only missing context (±30 lines); never read a file twice.
2. Load only the templates for touched areas (plus the two security files).
3. Lint / type-check changed files only, `| head -60`; evidence ≤5 lines, never full tool output.
4. No subagents; grep before reading; register re-checks read ±20 lines only.
5. Diff over ~40k tokens: review highest-risk folders first (`app/shared/lib`, `app/routes`, `app/modules/*/pages`), list the rest under Needs verification with `--only <folder>`.
6. Chat = verdict + P1–P4 counts + top 3 + report path. Total over 100k → add "Over token budget - re-run with `--only <folder>`" to Needs verification.
