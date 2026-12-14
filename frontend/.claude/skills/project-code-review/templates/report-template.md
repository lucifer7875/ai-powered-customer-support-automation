# Code Review Report

| Field           | Value                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------- |
| Repo            | <repo name>                                                                              |
| Project type    | <Frontend / Backend / Full-stack>                                                        |
| Stack           | <framework@major, language@major, orm/state@major>                                       |
| Checks applied  | Common + <Frontend / Backend> + <DB sections, e.g. C1, C5>                               |
| Scope           | <mode: branch `X` vs `BASE` / MR !n (+ description) vs `BASE` / paths / full `<branch>`> |
| Focus           | <all / security, performance / "free text">                                              |
| Range           | <incremental `<prev sha>..<head sha>` (since report <link>) / full `BASE...<head sha>`>  |
| Head            | <head sha>                                                                               |
| Covered folders | <all / list - only when a large diff was split>                                          |
| Reviewed files  | <n> (<n> JS/TS …) <· skipped n (lockfiles, generated…)>                                  |
| Review date     | <YYYY-MM-DD>                                                                             |
| Reviewer        | Claude Code (project-code-review)                                                        |

**Verdict:** <✅ Approve / ⚠️ Approve after fixes / ❌ Changes requested> <(focus: <areas>) - only when Focus ≠ all>

Not checked (focus): <other areas - omit this line when Focus = all>

## Summary

| P1 Critical | P2 High | P3 Medium | P4 Low |
| ----------- | ------- | --------- | ------ |
| <n>         | <n>     | <n>       | <n>    |

Counts = still open + new. Previous issues: ✅ fixed <n> · ❌ still open <n> · ➖ gone <n> · accepted <n> · New <n>

## Token Usage

| Metric                                  | Tokens                |
| --------------------------------------- | --------------------- |
| Input tokens                            | {{input_tokens}}      |
| … of which cache reads (billed at ~10%) | {{cache_read_tokens}} |
| Output tokens                           | {{output_tokens}}     |
| Total tokens                            | {{total_tokens}}      |

<!-- Leave the four token placeholders untouched; fill-token-usage.mjs replaces them. -->

## Top 3 issues

1. [<Pn-k>] <one line>: `<file:line>`
2. …
3. …

## Previous findings

<!-- From docs/code-review/open-issues.md. First review of this branch → "None (first review)". -->

| ID                     | Rule   | Sev  | Status                                               | Location now      |
| ---------------------- | ------ | ---- | ---------------------------------------------------- | ----------------- |
| `<file stem> › <rule>` | <rule> | <Pn> | ✅ Fixed / ⚠️ Partly fixed / ❌ Still open / ➖ Gone | `<file:line>` / – |

## Requirement coverage

<!-- Optional: only for MR/PR + description. Description quoted verbatim first. -->

> <description>

| R#  | Requirement | Status                            | Files    | Finding    |
| --- | ----------- | --------------------------------- | -------- | ---------- |
| R1  | <…>         | ✅ done / ⚠️ partial / ❌ missing | `<file>` | <Pn-k / –> |

Out of scope: <changes not covered by the description, or "None">

## Findings

### P1 Critical

None.

### P2 High

#### [P2-1] <title> - `<ID>` · <New / Carried over>

- **Rule:** `<rule ID>` <short rule name>
- **Category:** <category>
- **Locations:** `<file:line>`, `<file:line>` <, and N more in the lint output>
- **Evidence:**
  ```
  <≤5 lines: code or tool output>
  ```
- **Problem:** <what is wrong and why>
- **Impact:** <what breaks / risk>
- **Fix:** <concrete change>

### P3 Medium

#### [P3-1] <title> - `<ID>` · <New / Carried over>

- **Rule:** `<rule ID>` <short rule name>
- **Category:** <category>
- **Locations:** `<file:line>`
- **Evidence:** `<one line>`
- **Fix:** <concrete change>

### P4 Low

None.

## Suggestions (not counted)

<!-- Optional: ideas that match no rule ID. No severity, not in the register. -->

- `<file:line>`: <suggestion>

## Pre-existing (not counted)

<!-- Optional: problems in lines this change did NOT touch. Not in P1–P4, verdict or register. -->

- `<file:line>` `<rule ID>`: <one line>

## Clean categories

- <Category>: <what was checked and found clean, with evidence>

## Good patterns observed

- `<file:line>`: <pattern worth keeping>

## Needs verification

- <unreviewed / truncated files with `--only` re-run commands, runtime / deployment / FK assumptions, docs not in diff>

## Notes for other teams

<!-- Optional: only when an API contract, response shape, message, route or shared behaviour changed. -->

- `<other repo / team>`: <what changed and what they must update>
