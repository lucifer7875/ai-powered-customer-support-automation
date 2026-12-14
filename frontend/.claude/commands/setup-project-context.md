---
description: Generate project coding-guidelines + code-review skills and /review-code + /feature-docs commands for the current project
argument-hint: '[tech list, e.g. react typescript tailwind redux jest] [--base branch] [--ticket-pattern <regex>] [--branch-pattern <pattern>] [--ponytail | --no-ponytail]'
---

# /setup-project-context — project toolkit generator

Generate a project-specific toolkit in `.claude/` of the **current project**. Run once per project.

## Rule 0 — No assumptions (first rule; applies to every step)

- Every decision has exactly ONE recorded source:
  `arg` (from `$ARGUMENTS`) · `detected: <file path>` (with the evidence) · `user` (answered in §3) ·
  `TODO: confirm` (unknown — never guessed).
  Decisions = stack, framework, versions, linter, type-check, test runner, test layout, DB, hooks tool, base
  branch, ticket / branch patterns, patterns, limits, thresholds, API style, error style, logger, folders, experience.
- No default stack. Never assume React, Node, npm, ESLint, Python or any other tool. Unclear → ask, with options
  that match the detected language. Never fill a gap with a "likely" or "common" value.
- Conflicting signals (two linters, two test runners, mixed API styles…) → ask; never pick silently.
- Never write a number (complexity limit, page size, deprecation period, list threshold, coverage, audit level)
  unless it comes from config / code or the user. Otherwise propose it in the §3 question round.
  Exempt: this command's own limits (≤120 / ≤60 lines, 100k / 15k tokens, 40k diff, 300 files, ±30 lines) and the experience
  bands (0–3 / 4–7 / 8+, §3) — tool constants, not project decisions.
- Never claim a tool exists without verifying it (file present in the repo, or runs with `--version`).
- Before generating any file: print a **Decision summary** table (decision · value · source) and wait for the user's
  "yes" (§3). Changes requested → update the table and show it again.
- JS/TS code in this spec is illustration only. It never appears in generated files for other stacks. Stack-biased
  parts are written stack-neutral: git hooks (§5c), test layout (§5b), "no linter found" (§1), hooks offered for every stack (§3).

## Rule 00 — Clear output (applies to every generated file)

- Every rule is one imperative sentence that can be checked: exact command, exact path, exact name, exact number.
  Banned words: "properly", "appropriate", "consider", "where possible", "as needed", "best practices", "etc.".
- Every rule has one ✅/❌ example from THIS project's code (≤3 lines each). No real example → mark the rule
  `proposed — confirm`.
- Every command in a generated file is verified to run (or marked `TODO: confirm`); every path is verified to exist.
- Same term for the same thing in every file. Define severity (P1–P4), rule ID and register ID once (§6) and reuse them.
- Verbatim blocks (§5a, §5c spec, §6b, §6c) are exempt from the banned-word list and the example requirement.
- `code-guidelines/project-specific/` is exempt from Rule 00 (it starts blank and is owned by the project lead).
- §9 greps the non-verbatim generated files for the banned words and for spec example strings
  (`PROJ-`, `auth.controller`, `src/modules/user`, `feature/reset`).

## 0. Arguments (`$ARGUMENTS`, all optional)

- Empty → auto-detect everything (§1).
- `--base <branch>` → base branch, skip asking.
- `--ticket-pattern "<regex>"` → ticket key regex checked in commit headers (§5d). Portable regex subset, no anchors.
- `--branch-pattern "<pattern>"` → branch-name pattern (§5d). Placeholders `{ticket}` `{slug}` `{type}`; `|` separates alternatives.
- `--ponytail` / `--no-ponytail` → install Ponytail without asking / skip it (§4a).
- Any other words = **tech the user named** (free text, any order, commas ok), e.g.
  `react typescript tailwind redux`, `node express mongoose jest`, `python fastapi pytest`, `laravel pest`, `dotnet xunit`.
  - Map each word: framework → stack · language (`typescript`, `javascript`, `python 3.12`, `php`, `csharp`) ·
    styling (`tailwind`, `scss`, `mui`) · state/data (`redux`, `rtk-query`, `zustand`, `react-query`) ·
    DB/ORM (`mysql`, `postgres`, `mongodb`, `redis`, `firebase`, `supabase`, `mongoose`, `prisma`,
    `sqlalchemy`, `eloquent`, `efcore`) · tests (`jest`, `vitest`, `pytest`, `playwright`, `phpunit`, `xunit`) ·
    linter (`eslint`, `oxlint`, `biome`, `ruff`, `pint`, `phpstan`).
  - Every value from an argument has source `arg` (Rule 0).
  - Named tech **wins** over detection for the stack + tools. Still detect folders, naming, style from code.
  - Named tech missing from the project (e.g. `jest` not installed) → write rules for it, mark setup as
    `TODO`, and list the mismatch in the final report.
  - Unknown word → ask what it is.

## 0a. FIRST: `CLAUDE.md` + `.claudeignore` (check at start, write last)

- Start of run → check the project root for `CLAUDE.md` and `.claudeignore`; note which are missing.
- Missing → create it **after §8** (it must list the skills/commands generated in this run).
  Exists → show it, ask: overwrite / skip / merge (merge = keep user text, add missing sections, stay ≤120 lines;
  the Experience row is always replaced with this run's answer).
- **`CLAUDE.md` — max 120 lines** (`wc -l` ≤ 120). Short bullets/tables, real paths + commands only,
  point to skill templates instead of copying rules. Sections (drop empty ones):
  | Section          | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
  | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Project          | name, one-line purpose, frontend / backend / monorepo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
  | Tech stack       | framework + versions, language, styling, state/data, forms/validation, DB/ORM, test runner, linter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
  | Experience       | team's answer + level (§3), e.g. `3-4 years → Junior`, and that level's row of the §3 experience table, word for word                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
  | Commands         | install, dev, build, lint (+ fix), type-check, test, audit — exact, from the profile's manifest / config (§1a)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
  | Folder map       | top-level + feature/module layout, where new code goes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
  | Conventions      | 5–8 non-negotiables found in the code (naming, imports, API layer, env access, raw-output ban…)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
  | Env & secrets    | env file + its example file (profile slot 12), how env is read, never commit the secret files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
  | Database         | DB(s) in use (from §1); frontend-only → "none — DB security lives in the backend repo"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
  | Testing          | location rule (backend: the layout recorded per §5b), command                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
  | Git              | base branch, commit format, branch naming, ticket / branch patterns (§5d, if set), git hooks (only if Yes in §3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
  | Skills           | table: `code-guidelines/core-skills` (use when writing code; incl. API + error rules when generated) · `code-guidelines/project-specific` (project lead's rules; win on conflict) · `project-code-review` (use when reviewing) · `ponytail` (reuse before writing new code; only if installed)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
  | Commands         | `/review-code` (+ focus `/review-code <area> [target]`, MR/PR description flow, `--fix-all` / `--fix <IDs>` fix mode), `/feature-docs`, `/setup-project-context` — one line each                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
  | Docs             | `docs/README.md` = index of all docs · feature docs `docs/features/` · review reports `docs/code-review/` · the §0b docs-first workflow (short)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
  | Rules for Claude | **read `docs/README.md` + the feature doc before changing code** · before coding read `.claude/skills/code-guidelines/core-skills/SKILL.md`, then `.claude/skills/code-guidelines/project-specific/SKILL.md` (full paths — nested skills may not auto-load) · header comment on new / updated functionality (`git config user.name`; `project-rules.md › Header comment`) · write code for the Experience level (it never relaxes security, validation, tests, lint, header comments or project rules) · never edit `core-skills/` (generated + locked) — project rules go in `project-specific/` · run lint + type-check after changes · never commit / `--no-verify` · security checklist on every change · Ponytail never overrides validation / security / tests / UI states (only if installed) |
- **`.claudeignore`** — files Claude should not read (one glob per line). Entries = profile slot 13 (§1a), each
  verified to exist in THIS project: dependency folders · build output · coverage · lockfiles · `*.min.*`, generated
  files · logs · large binaries/media · secret files (profile slot 12, plus `*.pem`, `*.key`; keep the example file
  readable with a `!` entry). Never ignore `docs/` — Claude must read it (§0b).
  - Also add the secret paths to `.claude/settings.json` → `permissions.deny` (`Read(./<secret file>)` per entry of
    slot 12, `Read(./**/*.pem)`, `Read(./**/*.key)`…) — Claude Code enforces `permissions.deny`; `.claudeignore` alone
    may not be read by every Claude version. Merge with existing settings, never drop existing rules.

## 0b. Docs folder at project root + docs-first workflow

- **All** generated documents live in the root `docs/` folder — nothing in `.claude/`:
  ```
  docs/
  ├── README.md        # FIRST file — index of every doc (features + code reviews)
  ├── features/        # /feature-docs output: <feature>.md
  └── code-review/     # /review-code reports: <YYYY-MM-DD>-<HHmm>-<target>.md
      └── open-issues.md   # issue register — the review's memory across runs (§6d)
  ```
- `docs/README.md` missing → create it in this run (keep existing content if present, add missing tables):
  ```markdown
  # Project docs

  Read this first. Before changing code, open the feature doc for the area you touch.

  ## Features

  | Feature | Doc | Updated | Summary |
  | ------- | --- | ------- | ------- |

  ## Code reviews

  Open issues across reviews: [code-review/open-issues.md](code-review/open-issues.md)

  | Date | Target | Verdict | P1/P2/P3/P4 | Fixed / Open / New | Tokens | Report |
  | ---- | ------ | ------- | ----------- | ------------------ | ------ | ------ |
  ```
  `/feature-docs` keeps the Features table current; `/review-code` adds a row to Code reviews (newest first).
- **Docs-first workflow** — write it into `code-guidelines/core-skills/SKILL.md` (§5) and `CLAUDE.md` (§0a):
  1. Before ANY code change → read `docs/README.md` → find the doc(s) for the feature/module touched →
     read them → make the change consistent with the documented behaviour (doc vs code mismatch → tell the user).
  2. No doc for that feature (or no `docs/README.md`) → understand it from the code instead.
  3. After **creating or enhancing functionality** → ask (AskUserQuestion): "Create / update the doc for `<feature>`?"
     - Yes → run the `/feature-docs <feature>` flow (NEW if no doc, else ENHANCE) and update `docs/README.md`.
     - No → skip; don't ask again in this task. The user can run `/feature-docs <feature>` manually later.
  4. Pure refactor / style / typo / test-only change (no behaviour change) → don't ask.

## Output (fixed names — avoid clashes with built-in /review, code-review, docs)

```
CLAUDE.md · .claudeignore · .claude/settings.json (deny rules)   # only if missing / user chose merge (§0a)
docs/README.md · docs/features/ · docs/code-review/ + open-issues.md  # §0b, §6d
.claude/review-config.json
.claude/skills/code-guidelines/core-skills/SKILL.md + templates/*.md   # matrix in §5 (api-design.md, error-handling.md only when their condition holds)
.claude/skills/code-guidelines/core-skills/.lock   # §5 Lock: SHA-256 of every core-skills file; files made read-only
.claude/skills/code-guidelines/project-specific/SKILL.md + templates/.gitkeep   # §5 scaffold, owned by the project lead
.claude/skills/project-code-review/SKILL.md + templates/{review-checklist,report-template}.md + scripts/fill-token-usage.mjs
.claude/commands/review-code.md
.claude/commands/feature-docs.md
# only if the user says YES to git hooks in §3 (see §5c, §5d):
<hook tool files, e.g. .husky/{pre-commit,commit-msg,pre-push} · lefthook.yml · .pre-commit-config.yaml> · scanner / commit-lint config · manifest scripts
.claude/scripts/check-git-names.<ext>      # only if a ticket / branch pattern is set (§5d)
.claude/scripts/check-core-skills-lock.<ext>   # core-skills lock check (§5c)
.claude/skills/code-guidelines/core-skills/templates/git-hooks.md
# only if the user says YES to Ponytail (§4a):
.claude/skills/ponytail/ (project install) · or user-level plugin (user runs the /plugin commands)
```

## Rules for EVERY generated file

- Max **120 lines** (scripts and verbatim templates §5a / §6b / §6c excepted). Bullets + tables, rule + ✅/❌ example. No long paragraphs.
- Project-specific only: real paths, real commands, real names found in the code. No generic advice.
- Never hard-code project names, ticket keys, branch names, paths, frameworks or numbers — in this command or in
  generated files. Every value follows Rule 0 (source recorded). Examples in this spec are illustrations only.
- Rule 00 applies to every generated file (verbatim blocks exempt).
- New rules apply only to new / changed code; old code goes to **Pre-existing** (§6).
- Each skill fully loaded (SKILL.md + templates) **< 100k tokens** (chars ÷ 4).
- File already exists → show what exists, ask: overwrite / skip / merge. Exceptions (no question, no merge):
  | Folder                                           | First run          | Later runs                                                                      |
  | ------------------------------------------------ | ------------------ | ------------------------------------------------------------------------------- |
  | `code-guidelines/core-skills/`                   | create + lock (§5) | unlock, delete + write again, lock again — no overwrite / skip / merge question |
  | `code-guidelines/project-specific/`              | create (blank)     | never touch, no question, no merge                                              |
  | `project-code-review/`                           | create             | never touch, no question, no merge                                              |
  | everything else (`CLAUDE.md`, commands, config…) | create             | ask overwrite / skip / merge                                                    |
- Never commit. Never install anything (packages, hook tools, scanners, skills) without asking.

## Token budget (STRICT — less tokens, same output)

Every generated skill / command must be cheap to load AND cheap to run. Same checks, same findings,
same report — only waste removed.

- **Size of generated files**
  - `SKILL.md` = router only, **≤60 lines**; details live in templates, loaded only when the task needs them.
  - One rule lives in ONE file; others link to it (`security.md › Redirects`) — never copy rules between files.
  - Max one short ✅/❌ pair per rule (≤3 lines each). No intros, no restating the obvious, no emoji decoration.
  - Skill fully loaded < **100k** tokens (hard limit); a typical task should load **< 15k** tokens of guidance.
- **Every run of `/review-code`, `/feature-docs`, or a code change → total < 100,000 tokens** (input incl. cache reads
  - output, as measured by `fill-token-usage.mjs`). Write these cheapest-path rules into the generated
    `project-code-review/SKILL.md`, `review-code.md` and `feature-docs.md`:
  1. `git diff --stat` first; read the diff with `-U3`. Don't open whole files — read only the needed range
     (offset/limit, ±30 lines) when a hunk lacks context. Never read the same file twice.
  2. Load only the guideline templates for the touched areas (plus `security.md` + `security-checklist.md`).
     Focused review (§7b) → only the focus areas' templates; security files only if the focus includes security / db.
  3. Lint / type-check **changed files only**; keep only relevant lines (`| head -60`, compact/unix formatter).
     Evidence in the report ≤5 lines; never paste full tool output.
  4. No subagents / parallel agents for a normal review (each re-loads context). Grep before reading.
     Re-check of open issues (§6a) = read only each issue's location ±20 lines, never the whole file.
  5. Diff larger than ~40k tokens → review the highest-risk folders first (auth, security, DB, API, payments),
     stop before the budget, list the rest under **Needs verification** with `--only <folder>` re-run commands.
  6. Chat output = verdict + P1–P4 counts + top 3 + report path. The report is written once, not re-read.
- Report shows real usage (Token Usage table). Total > 100k → add to Needs verification:
  "Over token budget — re-run with `--only <folder>`".

## 1. Detect project (read, don't guess — every value gets a Rule 0 source)

- **Stack** = the profile (§1a) whose detection signals match a manifest / config file (tech named in §0 overrides).
  No detailed profile matches → generic fallback (§1a). Several stacks (monorepo, full-stack) → one profile each.
  Record the signal file + line as evidence (`detected: <path>`).
- Monorepo (`apps/*`, `packages/*`, workspaces, several manifests) → one `<stack>-standards.md` per stack.
- **Linter/formatter** — use what exists (profile slot 2), don't force one:
  - Look for the config files / manifest entries the profile lists. Two linters or formatters with overlapping jobs → ask.
  - None found → ask: add one of the profile's linters (verified to exist for this stack) or skip.
- **Type-check / build** command: profile slot 3 — whichever the project's scripts / config define. None → record "none".
- **Complexity / size limits** — read the limits the linter config already sets (cyclomatic complexity, function
  length, nesting depth, parameter count, file size, unused code); record value + config path. Missing → §3 proposes values.
- **API served?** — routes / controllers / handlers / an OpenAPI file (profile slot 9). Decides `api-design.md` (§5e).
- **Database(s)** — record every DB in use (DB named in §0 wins); decides the §5a C-sections:
  | Signal (manifest deps, `schema.prisma` provider, `DATABASE_URL` scheme, docker-compose image, framework DB config e.g. Django `ENGINE`, Laravel `DB_CONNECTION`, .NET provider package)                                                                                                                                                                  | Section                   |
  | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
  | `mysql`, `mysql2`, `pymysql`, `mysqlclient`, `aiomysql`, `pg`, `postgres`, `psycopg*`, `asyncpg`, `sqlite3`, `better-sqlite3`, `mssql`, `tedious`, `sequelize`, `knex`, `typeorm`, `drizzle-orm`, `sqlalchemy`, Prisma non-mongo provider, Eloquent / `illuminate/database` with a SQL driver, `Microsoft.EntityFrameworkCore.*` / `Npgsql` / `Pomelo.*` | C1 SQL                    |
  | `mongodb`, `mongoose`, `pymongo`, `motor`, `mongoengine`, Prisma `mongodb` provider, `mongodb/laravel-mongodb`, `MongoDB.Driver`                                                                                                                                                                                                                         | C2 MongoDB                |
  | `redis`, `ioredis`, `bull`, `bullmq`, `redis-py`, `predis/predis`, `StackExchange.Redis`                                                                                                                                                                                                                                                                 | C3 Redis                  |
  | `firebase`, `firebase-admin`, `@supabase/supabase-js`, `supabase`                                                                                                                                                                                                                                                                                        | C4 BaaS                   |
  | Other DB driver / ORM in the manifest (generic fallback)                                                                                                                                                                                                                                                                                                 | ask which section applies |
  - **Frontend-only project (UI, no server code) → no DB sections** — the UI never queries the DB; DB security
    is checked in the backend repo. Don't ask. Only exception: Firebase / Supabase client SDK in the UI deps
    (browser talks to the DB directly) → C4 only.
  - Backend / full-stack project with nothing detected → ask which DB it uses
    (multi-select: MySQL / PostgreSQL / MongoDB / Redis / Firebase / Supabase / none).
- **Tests**: runner + command + layout in use, from scripts / config / existing test files (profile slots 4–5).
  None, or two runners → ask.
- **Read real code** before writing rules: type / build config, router / routes, state / DI, API layer,
  2–3 components / pages / controllers, 1 form or request handler, design tokens (if UI), utils. Record:
  folder layout, naming, import order, export style, formatting (semicolons, quotes, width),
  state / data-fetching libs, form + validation libs, UI kit, icon set, env handling, auth flow,
  error types + central handler + logger (profile slot 10), API response / error shape (profile slot 9).
- Run linter + type-check once → record baseline (errors/warnings) for the review skill.
- Git: `git log --oneline -20` (commit style), `git tag`, `CHANGELOG*`, branches, `git remote -v`.
  **Patterns (§5d):** sample `git log --format=%s -200` and `git branch -r`. Propose `ticketPattern` only when more
  than half of the sampled headers carry the same key shape; propose `branchPattern` / `branchTypes` only when more than
  half of the remote branches share a prefix shape; list long-lived branches as `exemptBranches` candidates.
  Keep 3 real headers + 3 real branches as evidence. No clear shape → ask in §3; never guess.
- **Header comment (§5g):** grep 3 source files for an existing `@author` header style (comment syntax + tag order) and
  record it as evidence. Run `git config user.name`; empty → note it in the §9 report.
- Git hooks: existing setup — `.husky/`, `lefthook.yml`, `.pre-commit-config.yaml`, `core.hooksPath`, hook tools in the manifest.
  Package manager / build tool from lockfile or manifest (profile slot 6). Module type, runtime version file
  (decides config file extension and the §5d script runtime).
- Security scan: secret files (profile slot 12) tracked by git? (`git ls-files <file>`), ignored in `.gitignore`? secrets in code?
- Has UI? (components, templates, HTML, CSS).

## 1a. Stack profiles (where to look — values still come from the project, Rule 0)

- A **stack profile** has 14 fixed slots. EVERY stack fills the SAME slots; every filled value has a Rule 0 source.
  | #   | Slot                                                                                                                | Used by                   |
  | --- | ------------------------------------------------------------------------------------------------------------------- | ------------------------- |
  | 1   | Detection signals                                                                                                   | §1                        |
  | 2   | Linter / formatter (+ the rule names for complexity, function length, nesting, params, file size, unused code)      | `lint.md`, §5c            |
  | 3   | Type-check / build                                                                                                  | `lint.md`, pre-push       |
  | 4   | Test runner                                                                                                         | `testing.md`              |
  | 5   | Test layout                                                                                                         | §5b                       |
  | 6   | Dependency audit (+ package manager / build tool)                                                                   | `security.md`, pre-push   |
  | 7   | Git hooks option (+ runtime for the §5d script)                                                                     | §3, §5c, §5d              |
  | 8   | Standards content                                                                                                   | `<stack>-standards.md`    |
  | 9   | API rules (only if it serves an API)                                                                                | `api-design.md` (§5e)     |
  | 10  | Error handling (error types, central handler, async rule, logger)                                                   | `error-handling.md` (§5f) |
  | 11  | Security escape hatches (raw HTML, raw SQL / ORM, CSRF)                                                             | `security.md`, §5a        |
  | 12  | Env / secrets handling (secret files, example file, public-env prefix)                                              | §0a, `security.md`        |
  | 13  | `.claudeignore` entries                                                                                             | §0a                       |
  | 14  | UI design data (only if it has UI): breakpoints, design tokens, UI kit, icon set — where to find them in that stack | §4, `ui-builder.md`       |
- Profile tables list WHERE to look and WHAT to record. A tool named in a table is used only when the project
  has it (file present / `--version` runs) or the user picked it. A cell never overrides project values.
- Precedence inside one profile is not a conflict (Next.js includes React · Nuxt includes Vue). Two different UI
  frameworks, linters, test runners or API styles → ask (Rule 0).
- **Combined stacks** (monorepo, full-stack, Laravel + Inertia, Next.js full-stack) → one profile and one
  `<stack>-standards.md` per stack; `code-guidelines/core-skills/SKILL.md` maps path globs → stack.
- Hooks per profile: offer the ecosystem's hook tool, `lefthook`, or the `pre-commit` framework — or skip. "No" → never reported.
- Test layout per profile: the idiomatic layout, or what the project already does (that wins, §5b). The
  "every test file must cover" list (§5b) is the same for all stacks.

### React (Vite / CRA, no `next`)

| Slot | Where to look / what to record                                                                                                                                                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `react` in package.json deps, no `next`; `vite.config.*`, `react-scripts`                                                                                                                                                                                                                               |
| 2    | `eslint.config.*` / `.eslintrc*` → ESLint · `.oxlintrc.json` → oxlint · `biome.json` → Biome · `.prettierrc*` → Prettier. Limits: ESLint `complexity`, `max-lines-per-function`, `max-depth`, `max-params`, `max-lines`, `no-unused-vars` · Biome `noExcessiveCognitiveComplexity`, `noUnusedVariables` |
| 3    | `tsc -b` / `tsc --noEmit` (tsconfig) · `build` script                                                                                                                                                                                                                                                   |
| 4    | vitest · jest · playwright · cypress (package.json scripts / config)                                                                                                                                                                                                                                    |
| 5    | Project's own: colocated `*.test.*` or `__tests__/`; none → ask                                                                                                                                                                                                                                         |
| 6    | `<pm> audit`, pm from lockfile (`package-lock.json` / `pnpm-lock.yaml` / `yarn.lock`)                                                                                                                                                                                                                   |
| 7    | Husky + lint-staged (§5c reference) · lefthook · pre-commit framework · none. Runtime: `node`                                                                                                                                                                                                           |
| 8    | Hooks, component size, state homes, typed props, forms, routing, data fetching                                                                                                                                                                                                                          |
| 9    | UI-only → "API client" section in `project-rules.md`, no `api-design.md`                                                                                                                                                                                                                                |
| 10   | UI part only: error boundary, request-error state, user message; no server logger                                                                                                                                                                                                                       |
| 11   | `dangerouslySetInnerHTML`, `innerHTML`, user URLs in `href` / `src`, `eval`; CSRF = token header / SameSite per backend                                                                                                                                                                                 |
| 12   | `.env*` + `.env.example`; browser-visible prefix `VITE_*` / `REACT_APP_*`                                                                                                                                                                                                                               |
| 13   | `node_modules/`, `dist/`, `build/`, `coverage/`                                                                                                                                                                                                                                                         |
| 14   | Breakpoints: `tailwind.config.*` `theme.screens` / Tailwind v4 `@theme` `--breakpoint-*` / CSS `@media` · tokens: Tailwind theme, CSS variables, theme file · UI kit from deps (+ `components.json` → shadcn) · icon set from deps                                                                      |

### Next.js (includes React)

| Slot | Where to look / what to record                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------- |
| 1    | `next` in deps, `next.config.*`, `app/` or `pages/`                                                     |
| 2    | As React; `next lint` / `eslint-config-next` only if the script exists                                  |
| 3    | `tsc --noEmit` + `next build` (scripts)                                                                 |
| 4–7  | As React                                                                                                |
| 8    | Server vs client components, route handlers / server actions, data fetching + caching, metadata, images |
| 9    | Serves an API if `app/api/**/route.*` or `pages/api/**` exist → `api-design.md`                         |
| 10   | `error.tsx`, `global-error.tsx`, `not-found.tsx`; route-handler error mapping; logger from deps         |
| 11   | As React; server actions + route handlers CSRF (Origin check / token / SameSite per auth)               |
| 12   | `.env*`; browser-visible prefix `NEXT_PUBLIC_*`                                                         |
| 13   | `node_modules/`, `.next/`, `out/`, `coverage/`                                                          |
| 14   | As React (+ CSS variables in the global stylesheet, `next/font`)                                        |

### Angular

| Slot | Where to look / what to record                                                                                                                                                      |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `@angular/core`, `angular.json`                                                                                                                                                     |
| 2    | angular-eslint in `eslint.config.*` (`ng lint` script) · limits as ESLint names                                                                                                     |
| 3    | `tsc --noEmit -p <tsconfig.app.json>` · `ng build`                                                                                                                                  |
| 4    | Karma · Jest · Vitest (`angular.json` test builder) + Playwright / Cypress                                                                                                          |
| 5    | Colocated `*.spec.ts` (project's own wins)                                                                                                                                          |
| 6–7  | As React                                                                                                                                                                            |
| 8    | Standalone components, signals / RxJS cleanup, OnPush, typed forms, DI                                                                                                              |
| 9    | UI-only → "API client" section (HttpClient + interceptors)                                                                                                                          |
| 10   | `ErrorHandler`, HTTP interceptor, error state; no server logger                                                                                                                     |
| 11   | `bypassSecurityTrust*`, `[innerHTML]`, `href` bindings; CSRF = Angular XSRF config                                                                                                  |
| 12   | `environment*.ts` (browser-visible — no secrets)                                                                                                                                    |
| 13   | `node_modules/`, `dist/`, `.angular/`, `coverage/`                                                                                                                                  |
| 14   | Breakpoints: Tailwind config / SCSS breakpoint variables / CDK `Breakpoints` / CSS `@media` · tokens: global styles variables, Angular Material theme · UI kit + icon set from deps |

### Vue / Nuxt (Nuxt includes Vue)

| Slot | Where to look / what to record                                                                                                                                          |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `vue` / `nuxt` in deps, `vite.config.*`, `nuxt.config.*`                                                                                                                |
| 2    | ESLint (`eslint-plugin-vue`) · oxlint · Biome · limits as ESLint names                                                                                                  |
| 3    | `vue-tsc --noEmit` · `nuxi typecheck`                                                                                                                                   |
| 4–7  | vitest (+ `@vue/test-utils`) · playwright; rest as React                                                                                                                |
| 8    | Composition API, `<script setup>`, composables, Pinia, typed props / emits                                                                                              |
| 9    | UI-only → "API client" section; Nuxt `server/api/**` or `server/routes/**` → serves an API                                                                              |
| 10   | `app.config.errorHandler`, `onErrorCaptured`; Nuxt `error.vue`, `createError`                                                                                           |
| 11   | `v-html`, `href` bindings; CSRF per auth / Nuxt module                                                                                                                  |
| 12   | `.env*`; browser-visible `VITE_*` / Nuxt `runtimeConfig.public`                                                                                                         |
| 13   | `node_modules/`, `dist/`, `.nuxt/`, `.output/`, `coverage/`                                                                                                             |
| 14   | Breakpoints: Tailwind config / UI-kit display thresholds / CSS `@media` · tokens: Tailwind theme, CSS variables, `app.config.*` (Nuxt UI) · UI kit + icon set from deps |

### Node (Express / Fastify / Nest / Koa / Hono)

| Slot | Where to look / what to record                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `express` / `fastify` / `@nestjs/core` / `koa` / `hono` in deps; server entry file                                                                                                   |
| 2    | As React (ESLint / oxlint / Biome)                                                                                                                                                   |
| 3    | `tsc --noEmit` / `nest build`; plain JS → "none"                                                                                                                                     |
| 4    | jest · vitest · mocha · `node --test`                                                                                                                                                |
| 5    | Each module owns a `__tests__/` folder inside it (§5b Node layout) unless the project does otherwise                                                                                 |
| 6–7  | `<pm> audit`; Husky + lint-staged reference (§5c) · lefthook · pre-commit framework. Runtime: `node`                                                                                 |
| 8    | Layers (route → controller → service → repository), validation at the route, async errors, DI                                                                                        |
| 9    | Serves an API (routes / controllers) → `api-design.md`; OpenAPI tool only if installed (`@nestjs/swagger`, `swagger-jsdoc`…)                                                         |
| 10   | Express error middleware · Fastify `setErrorHandler` · Nest exception filters; async rule: handler wrapper / `unhandledRejection`; logger from deps (pino · winston · Nest `Logger`) |
| 11   | `$queryRawUnsafe`, `sequelize.literal`, `knex.raw`, `$where`, `child_process`; CSRF per auth (cookie sessions)                                                                       |
| 12   | `.env*` + `.env.example`; env loader module                                                                                                                                          |
| 13   | `node_modules/`, `dist/`, `build/`, `coverage/`                                                                                                                                      |
| 14   | none (UI part only if the repo also has a UI stack)                                                                                                                                  |

### Python (Django / FastAPI / Flask)

| Slot | Where to look / what to record                                                                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `requirements*.txt`, `pyproject.toml`, `setup.py`, `Pipfile`; framework from deps (`django` / `fastapi` / `flask`)                                                                       |
| 2    | ruff · flake8 · pylint · black / isort (pyproject, `setup.cfg`, `.flake8`). Limits: ruff `C901`, `PLR0912/0913/0915`, `F401/F841` · flake8 `max-complexity` · pylint `max-*`             |
| 3    | mypy · pyright (config file)                                                                                                                                                             |
| 4    | pytest · Django test runner (`manage.py test`) · unittest                                                                                                                                |
| 5    | pytest → `tests/` or `<app>/tests/` · Django → `<app>/tests/` or `tests.py` (project's own wins)                                                                                         |
| 6–7  | `pip-audit` · `safety` · `uv` / `poetry` audit (verify); pre-commit framework · lefthook. Runtime: `python3`                                                                             |
| 8    | Typing, errors, no mutable defaults, Django app layout / FastAPI routers + dependencies / Flask blueprints                                                                               |
| 9    | Serves an API (DRF viewsets, FastAPI routers, Flask blueprints); OpenAPI tool only if installed (drf-spectacular · FastAPI built-in · flask-smorest)                                     |
| 10   | DRF `EXCEPTION_HANDLER` · FastAPI `exception_handler` · Flask `errorhandler`; async rule: awaited coroutines, `create_task` with a done-callback; logger: `logging` · structlog · loguru |
| 11   | `\|safe`, `mark_safe`, `.raw()`, `.extra()`, `RawSQL`, `text()` with f-strings, `csrf_exempt`, `subprocess(shell=True)`, `pickle`                                                        |
| 12   | `.env` via django-environ / pydantic-settings / python-dotenv; settings module                                                                                                           |
| 13   | `.venv/`, `__pycache__/`, `.mypy_cache/`, `.pytest_cache/`, `staticfiles/`                                                                                                               |
| 14   | Server templates → breakpoints + tokens from the CSS framework config or static CSS (`@media`, variables) · UI kit + icon set from templates / static deps (none found → no UI data)     |

### Laravel

| Slot | Where to look / what to record                                                                                                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `laravel/framework` in composer.json, `artisan`                                                                                                                                         |
| 2    | Pint (`pint.json`) · PHP-CS-Fixer · PHPStan / Larastan (`phpstan.neon`) · PHPMD (`phpmd.xml`) / PHPCS `CyclomaticComplexity` for limits                                                 |
| 3    | PHPStan / Larastan level from `phpstan.neon`                                                                                                                                            |
| 4    | `php artisan test` → Pest · PHPUnit (`phpunit.xml`)                                                                                                                                     |
| 5    | `tests/Feature` + `tests/Unit` (project's own wins)                                                                                                                                     |
| 6–7  | `composer audit`; pre-commit framework · lefthook · Husky (only if package.json). Runtime: `php`                                                                                        |
| 8    | Thin controllers, Form Requests, policies, resources, jobs, scopes                                                                                                                      |
| 9    | `routes/api.php`, API resources, Sanctum → serves an API; Inertia / Blade only → UI                                                                                                     |
| 10   | `bootstrap/app.php` `withExceptions` or `app/Exceptions/Handler.php`; custom exceptions; queued jobs `failed()`; logger: `Log` facade + `config/logging.php`                            |
| 11   | Blade `{!! !!}`, `DB::raw` / `whereRaw` / `selectRaw` / `orderByRaw`, `$guarded = []`, `forceFill`, CSRF exclusions (`VerifyCsrfToken` `$except`), `unserialize`                        |
| 12   | `.env` + `.env.example`; `config()` outside `config/`, never `env()`                                                                                                                    |
| 13   | `vendor/`, `storage/`, `bootstrap/cache/`, `node_modules/`, `public/build/`                                                                                                             |
| 14   | Breakpoints + tokens: `tailwind.config.*` / `resources/css` (`@media`, variables) · UI kit + icon set from `package.json` / Blade components (+ the JS framework's slot 14 for Inertia) |

### .NET (ASP.NET Core Web API / MVC / Razor / Blazor)

| Slot | Where to look / what to record                                                                                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `*.sln`, `*.csproj` (`Microsoft.NET.Sdk.Web`), `global.json`; sub-type: `[ApiController]` / minimal API → Web API · `Views/`, `*.cshtml`, `Pages/` → MVC / Razor · `*.razor` → Blazor      |
| 2    | `.editorconfig` + Roslyn analyzers · `dotnet format` · StyleCop · SonarAnalyzer. Limits: CA1502 (complexity), CA1505, IDE0051 / IDE0059 / CS8019 (unused)                                  |
| 3    | `dotnet build` (`TreatWarningsAsErrors` in csproj)                                                                                                                                         |
| 4    | xUnit · NUnit · MSTest via `dotnet test`                                                                                                                                                   |
| 5    | Separate `<Project>.Tests` project mirroring folders (project's own wins)                                                                                                                  |
| 6–7  | `dotnet list package --vulnerable --include-transitive`; Husky.Net · lefthook · pre-commit framework. Runtime: `dotnet`                                                                    |
| 8    | DI, async / await, nullable, options pattern, minimal API vs controllers, EF Core usage                                                                                                    |
| 9    | Controllers / minimal API `Map*` → serves an API; OpenAPI tool only if installed (built-in · Swashbuckle · NSwag)                                                                          |
| 10   | `UseExceptionHandler` / `IExceptionHandler` / exception middleware, `ProblemDetails`; async rule: no `async void`, no `.Result` / `.Wait()`, tasks awaited; logger: `ILogger<T>` · Serilog |
| 11   | `@Html.Raw`, Blazor `MarkupString`, `FromSqlRaw` / `ExecuteSqlRaw` with concatenation, antiforgery exemptions (`[IgnoreAntiforgeryToken]`, `DisableAntiforgery`)                           |
| 12   | `appsettings*.json` (no secrets), user-secrets, env vars, vault; `launchSettings.json`                                                                                                     |
| 13   | `bin/`, `obj/`, `.vs/`, `TestResults/`, `*.user`                                                                                                                                           |
| 14   | Razor / Blazor → breakpoints + tokens from `wwwroot/css` (`@media`, variables) or the CSS framework config · UI kit + icon set from packages / `libman.json` (none found → no UI data)     |

### Plain HTML

| Slot | Where to look / what to record                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------- |
| 1    | only `.html` / `.css` / `.js`, no framework manifest                                                          |
| 2    | HTMLHint · stylelint · ESLint — whichever config exists; none → ask                                           |
| 3    | none (record "none")                                                                                          |
| 4–5  | whatever exists (playwright…); none → ask                                                                     |
| 6    | manifest present → its audit; else none                                                                       |
| 7    | lefthook · pre-commit framework · none                                                                        |
| 8    | Semantic HTML, CSS naming, script modules                                                                     |
| 9–10 | UI part only: "API client" section, error state                                                               |
| 11   | `innerHTML`, `document.write`, inline handlers                                                                |
| 12   | no secrets in files                                                                                           |
| 13   | `node_modules/`, `dist/` (only if present)                                                                    |
| 14   | Breakpoints + tokens: Tailwind config (if used) or CSS `@media` + variables · icon set from files / CDN links |

### Generic fallback (any other stack: Go, Java / Kotlin, Ruby, Rust, PHP without Laravel, Svelte, Elixir…)

- Same 14 slots, same templates, same rule IDs — no stack is special.
  1. Identify the stack from its manifest (`go.mod`, `pom.xml`, `build.gradle*`, `Gemfile`, `Cargo.toml`, `composer.json`, `mix.exs`…).
  2. Fill each slot from real files and code (config files, scripts, CI file, existing tests, route / handler files).
  3. Ask ONCE (batched, ≤4 per AskUserQuestion) for every slot still empty; mark what stays unknown `TODO: confirm`.
  4. Create the same templates with the same rule IDs; the empty slots show as `TODO: confirm` in them.
  5. §9 reports "generic fallback" plus the list of slots that are `TODO: confirm`.

## 2. No project found → interview

- Ask (batch with AskUserQuestion, ≤4 per round): stack · language version · test framework ·
  linter · git workflow (commit format, semver, branch names) · project rules (folders, naming,
  banned libs) · has UI? · base branch.
- Every answer = source `user`. Then fill the profile slots (§1a) and go to §3 (same Decision summary).

## 3. Confirm decisions + Decision summary (one question phase, batches of ≤4, only what's unresolved)

- Ask only decisions without a source (Rule 0). Options match the detected language / stack.
- Base branch: `--base` arg → `git symbolic-ref --short refs/remotes/origin/HEAD` → first existing of
  `development`, `develop`, `main`, `master`. Tell the user they can change it later in config.
- Linter choice if none / conflicting · type-check if none · test runner if none or conflicting (options from the profile).
- **Ticket + branch patterns (§5d):** `--ticket-pattern` / `--branch-pattern` → `arg`. Otherwise show the pattern
  detected in §1 with its evidence (3 real headers / branches) → confirm · edit · "none (check off)". Also confirm
  `branchTypes` and `exemptBranches` (detected lists). Nothing detected → ask or "none". `null` = check off.
- **Complexity + size limits (§5):** detected in §1 → use. None → propose values for complexity, function length, nesting
  depth, parameter count, file size → ask before editing lint config. Dead-code / duplication tool → ask, never install unasked.
- **API (§5e):** project serves an API? (backend without routes yet → ask). Mixed API styles → ask which one wins.
  Baseline items nothing in the code answers (error body, versioning, pagination) → confirm the proposed baseline.
- **Error handling (§5f):** conflicting error styles / loggers → ask. Baseline items nothing answers → confirm.
- **Large lists (§5):** list-size threshold for virtual scroll / server-side paging → propose, ask.
- **Breakpoints (§4, only if has UI):** none found in §1 → ask for breakpoint names + widths (Rule 0, never invent values).
- **Git hooks — ALWAYS ask** (every stack): "Set up git hooks (pre-commit: secrets + secret files block + lint ·
  commit-msg: commit format + ticket check · pre-push: type-check + tests + audit)?" → options = the profile's hook
  tool (slot 7) · `lefthook` · `pre-commit` framework · **No**.
  - A tool → also ask "Block direct pushes to main/master in pre-push?" (Yes / No), the secret scanner, the commit
    format (detected; none → ask) and the audit level (CI config; none → ask) → run §5c.
  - No → skip §5c completely: install nothing, create no hook files, no `git-hooks.md`, and do **not**
    report missing hooks as an issue / warning anywhere (report, review checklist, security.md).
    Name checks (§5d) still run in `/review-code`.
- **Ponytail — ALWAYS ask** (all stacks) unless already installed or a `--ponytail` / `--no-ponytail` flag is given → §4a.
- **Experience — ALWAYS ask** (every run, one value for the whole team) with AskUserQuestion: "How many years of
  experience does the team have?" Options = the 3 ranges: `0–3 years` · `4–7 years` · `8+ years`. The picked range
  sets the level. Other (typed) → accept one whole number or a range `<a>-<b>` / `<a> to <b>` with a ≤ b (e.g. `3`,
  `3-4`, `3 to 4`); anything else → ask again. Level of a typed answer = from the **lower** number (a borderline answer
  gets the simpler code). Written into `CLAUDE.md` (§0a):
  | Level  | Years | Code Claude writes                                                                                                                                                                                                          |
  | ------ | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Junior | 0–3   | simple, explicit code · small single-purpose functions · no clever one-liners, metaprogramming or patterns the project does not already use · a short "why" comment on non-obvious lines · explain each change step by step |
  | Mid    | 4–7   | the project's existing patterns · comments only on non-obvious logic · a short explanation of the change                                                                                                                    |
  | Senior | 8+    | advanced patterns only where the project already uses them · few comments · a brief change summary                                                                                                                          |
  - The level changes only style, comments and explanation. It never relaxes security, validation, tests, lint, header
    comments (§5g) or project rules.
- **Decision summary — print before generating anything, then wait for "yes":**
  | Decision                                                                                                               | Value              | Source                                                                |
  | ---------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------- |
  | `<decision>`                                                                                                           | `<value>`          | `arg` · `detected: <file path>` (evidence) · `user` · `TODO: confirm` |
  | Rows for every Rule 0 decision, the profile slots per stack (§1a), and the git / hooks / Ponytail / experience answers |
  | (e.g. `Experience                                                                                                      | 3-4 years → Junior | user`).                                                               |
  | Changes requested → update and show again. Only after "yes": §4a, then generate (§5 onward).                           |
- After "yes", write `.claude/review-config.json` (`null` = check off):
  ```json
  {
    "baseBranch": "<branch>",
    "remote": "origin",
    "docsIndex": "docs/README.md",
    "docsDir": "docs/features",
    "saveReports": true,
    "reviewsDir": "docs/code-review",
    "ticketPattern": "<regex or null>",
    "branchPattern": "<pattern or null>",
    "branchTypes": ["<type>"],
    "exemptBranches": ["<branch>"],
    "ignore": ["<dist/build/generated globs found>"]
  }
  ```

## 4. Frontend design rules (only if has UI) → written into `templates/ui-builder.md`

- Values come from profile slot 14 (§1a), each with its Rule 0 source. Accessibility stays in `accessibility.md` — link it, never repeat it.
- **Responsive:**
  - Breakpoints table (name · min-width · source file) from the project's Tailwind config / CSS media queries / theme file.
  - Mobile-first: base styles target the smallest screen; larger breakpoints add styles.
  - Every page / component works at the smallest and the largest recorded breakpoint; no horizontal scroll at the smallest.
  - No breakpoints found → ask in §3 (Rule 0, never invent values).
- **Design tokens:** table (token · value · source file) for colours, spacing, typography, radius, shadow found in the project.
- **Reuse-first component list:** existing UI components (path · purpose) + UI kit + icon set — use them before writing a new one.
- **Page structure:** layout / shell components and where pages and their sections live.
- **States:** loading / empty / error state per request.
- **Copy:** text style found in the existing UI (casing, tone, where text lives).
- **Motion:** durations / easing from the tokens; respect `prefers-reduced-motion`.

## 4a. Ponytail — "write less code" skill (ALWAYS ask, every stack; installs only after the Decision summary "yes", §3)

- What: `DietrichGebert/ponytail` (MIT). Before writing code, Claude reuses existing project code → stdlib →
  native platform/browser features → installed deps, and only then writes new code. Install ONLY the core
  `ponytail` skill. Don't install ponytail-review / ponytail-audit / ponytail-debt / ponytail-help, because
  `/review-code`, `open-issues.md` and `/feature-docs` already cover them.
- Check first (don't ask if found): `.claude/skills/ponytail/` · `~/.claude/skills/ponytail/` ·
  `~/.claude/plugins/**/ponytail*`. Found → status "already installed (<where>)" → go to Integration.
- Missing → ask with AskUserQuestion (in the §3 round): "Install Ponytail? It makes Claude reuse existing code
  and write less new code (fewer libraries, wrappers, abstractions). Security, validation, tests and UI states
  stay required by this project's rules." Options:
  - Yes — this project (recommended): Claude installs it into `.claude/skills/ponytail/`, shared via git.
  - Yes — plugin for all my projects: always-on via hooks, needs Node on PATH; you run 2 commands.
  - No
- Yes — this project → the user's Yes is the install permission. Run:
  `npx -y skills add DietrichGebert/ponytail --skill ponytail --agent claude-code`
  then verify with `ls .claude/skills/ponytail/SKILL.md`. Fails (no npx / no network) → continue the run,
  report it, print the plugin commands as a fallback.
- Yes — plugin → Claude can't run slash commands. Print these two commands, tell the user to send them as TWO
  separate prompts and then start a new session (`/plugin` unknown → update Claude Code first):
  `/plugin marketplace add DietrichGebert/ponytail`
  `/plugin install ponytail@ponytail`
  Don't wait for it. Continue the run, status = "pending — user runs 2 commands". Level: default `full`;
  change it with env `PONYTAIL_DEFAULT_MODE` (lite/full/ultra/off).
- Integration (installed or pending):
  - `code-guidelines/core-skills/SKILL.md` task table → add row: "new feature / new component / new dependency → apply
    `ponytail` skill first".
  - `code-guidelines/core-skills/SKILL.md` and `CLAUDE.md` → add this precedence line verbatim: "Ponytail decides HOW MUCH
    code. It never removes: input validation, authz, security-checklist items, loading/empty/error states,
    accessibility, required tests (§5b), lint/type-check. Conflict → project rules win."
  - `/review-code` never calls Ponytail. Over-engineering ideas go only to "Suggestions (not counted)", never
    to P1–P4 or the register.
- No → install nothing, don't mention Ponytail in any generated file, don't report it as missing.

## 5. Skill `.claude/skills/code-guidelines/core-skills/` (+ `project-specific/` scaffold)

- `SKILL.md` = router only. Frontmatter:
  `name: core-skills` · `description: <Project> (<stack summary>) coding standards. Use whenever
writing, generating, refactoring or fixing code, UI, tests, APIs, security code, commits or releases.`
- Body: first line `Generated by /setup-project-context — do not edit, rewritten on every run. Project rules go in ../project-specific/.` ·
  router line `Then read ../project-specific/SKILL.md — its rules win on conflict, but never weaken security, validation, tests or lint.` ·
  one-line stack summary · **"Docs first" section = §0b workflow steps 1–4** · table **task → template file(s)** · "read ONLY what the task needs" ·
  **Always after writing code**: run `<lint cmd> <changed files>` + `<type-check cmd>` → fix all errors,
  no new warnings · 5–6 non-negotiables found in the code.
- **Template matrix** — `templates/` (each ≤120 lines, rule + ✅/❌ example from THIS codebase). One table: every
  template and when it is created. Content comes from the profile slots (§1a); values keep their Rule 0 source.
  | File                     | Content                                                                                                                                                                                                                                                                              | Create when                                                  |
  | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
  | `<stack>-standards.md`   | profile slot 8 for that stack, as checkable rules                                                                                                                                                                                                                                    | every detected stack (one file per stack)                    |
  | `project-rules.md`       | folder map, naming table, import order, banned patterns table (❌ → ✅); UI-only project → also an **"API client"** section (client module, base URL source, auth header, error mapping); **"Header comment"** section (§5g)                                                         | always                                                       |
  | `lint.md`                | linter + config path, exact lint / fix / type-check commands, key rules, baseline warnings, zero errors, no disable without a reason (syntax of THIS linter); **limits table** (complexity, function length, nesting depth, parameter count, file size, unused code: value + source) | always (no linter + user chose skip → setup `TODO: confirm`) |
  | `security.md`            | validation, escaping, secrets/env, authz, tokens, redirects, uploads, audit command, OWASP map, issues found in §1 · last line links `security-checklist.md`                                                                                                                         | always                                                       |
  | `security-checklist.md`  | **fixed content** — copy §5a verbatim, keep only the C-sections for the DB(s) found in §1                                                                                                                                                                                            | always                                                       |
  | `api-design.md`          | §5e                                                                                                                                                                                                                                                                                  | the project SERVES an API (§5e)                              |
  | `error-handling.md`      | §5f                                                                                                                                                                                                                                                                                  | backend / full-stack: always · UI part only if has UI        |
  | `ui-builder.md`          | §4: responsive (breakpoints table), design tokens table, reuse-first component list, page structure, loading/empty/error states per request, copy, motion (`prefers-reduced-motion`)                                                                                                 | has UI                                                       |
  | `accessibility.md`       | WCAG 2.2 AA: labels, keyboard, focus, contrast, alt, live regions, ARIA last                                                                                                                                                                                                         | has UI                                                       |
  | `project-performance.md` | rendering / memo, lazy load, bundle, data fetching, N+1, caching, async I/O; **large lists** (below)                                                                                                                                                                                 | always                                                       |
  | `testing.md`             | exact commands, naming/location, must-test list (real files), mocking, coverage target (from config / user, else `TODO: confirm`); "not set up" → setup TODO · backend → §5b rules + tree with real module names                                                                     | always                                                       |
  | `git-release.md`         | commit format, branches, semver, changelog, tag/release commands (gh / glab); ticket + branch rules with real examples (§5d)                                                                                                                                                         | always (§5d rules only when a pattern is set)                |
  | `git-hooks.md`           | the 3 hooks + exact commands used, §5c "Best-practice rules", how to verify                                                                                                                                                                                                          | git hooks = Yes (§3)                                         |
- **Large lists** (in `project-performance.md`): lists / tables above the threshold from §3 (source recorded) use virtual
  scroll (UI) and server-side paging (API); the page-size limit itself is owned by `security-checklist.md` (C5 pagination) —
  link it, never restate it.
- **Complexity + dead code:** enforced through the stack's linter (profile slot 2), recorded in `lint.md`. A violation in
  changed lines is a `LINT-1` finding (§6). Detected limits are used as they are; none → §3 proposes values and asks
  before editing lint config. Old violations → Pre-existing. A dead-code / duplication tool is added only if the user agreed
  (§3); its new findings are `LINT-3`.
- In `SKILL.md` task table (router rows, each → template file): any code change → `security.md` + `security-checklist.md` ·
  endpoint / route / contract → `api-design.md` · error / exception / logging → `error-handling.md` · list / table / query
  volume → `project-performance.md` · commit / branch / release → `git-release.md` · new / enhanced / updated functionality →
  `project-rules.md › Header comment` (rows only for templates that exist).
- In `SKILL.md` non-negotiables (backend only): "Every backend change adds/updates tests in the location recorded in `testing.md`".
- **`project-specific/` scaffold** (owned by the project lead; created once, never edited by /setup-project-context):
  - `project-specific/SKILL.md` ≤30 lines. Frontmatter: `name: project-specific` · `description: <Project> rules added by
the project lead. Use together with core-skills when writing, fixing or reviewing code.`
  - Body: note "/setup-project-context never edits this folder" · precedence: "Rules here win over ../core-skills on conflict, but
    never weaken security, validation, tests or lint." · rule format `PRJ-<n> · rule · severity P1–P4 · ✅/❌ example` ·
    empty table `| Task | Template |` (header + separator only). No project rules.
  - `project-specific/templates/.gitkeep` (empty folder kept by git).
  - Exempt from Rule 00 and the §9 content checks.
- **Lock (`core-skills/`)** — the folder is generated; nobody edits it by hand (project rules go in `project-specific/`):
  - Every later run, before deleting: make the files writable again (`find <core-skills> -type f -exec chmod u+w {} +` ·
    Windows `attrib -R <core-skills>\* /S`).
  - After writing: `core-skills/.lock` = one line per file `<sha256>  <path relative to core-skills/>`, sorted by path,
    `.lock` itself excluded; hash the content as committed (LF line endings). Hash tool: `sha256sum` · `shasum -a 256` ·
    the slot 7 runtime's hash function — verified with `--version` first.
  - Then make every file read-only (`find <core-skills> -type f -exec chmod a-w {} +` · Windows `attrib +R <core-skills>\* /S`).
    Files only, never folders — `git pull` must still update them. Git does not store read-only flags, so this protects
    only the machine that ran the command; the pre-commit check (§5c) covers everyone else.
  - Git hooks = No (§3) → no commit check; read-only files + `.lock` only.

## 5b. Backend tests — one recorded layout per stack (STRICT, every backend profile)

- **Layout** = profile slot 5: the idiomatic layout of the stack, or what the project already does (existing tests win).
  Record it with its source (Rule 0). Write ONE layout per stack into `testing.md`, as a tree built from the project's real
  module names. Detect the module root from the code (e.g. a modules folder, Django apps, Laravel `app/`, .NET projects).
- **Node profile layout** (kept as is; other profiles follow the same principle with their own layout): every module
  gets its own `__tests__/` folder **inside the module**. Never put module tests in a root `tests/` or `src/__tests__/`.
  ```
  <module root>/<module>/
  ├── <module>.controller.* · <module>.service.* · <module>.repository.* · <module>.validation.* · <module>.route.*
  └── __tests__/
      ├── <module>.service.test.*       # business logic, repository mocked
      ├── <module>.route.test.*         # API via the HTTP test client: status codes + response shape
      ├── <module>.validation.test.*    # schema accepts valid, rejects invalid
      └── <module>.<feature>.test.*     # focused feature / bug test
  <module root>/../__tests__/helpers/   # ONLY shared helpers (test app, DB setup, factories) — no test files
  ```
- Naming = the project's existing test file naming (slot 5). None yet → propose the runner's convention, mark `proposed — confirm`.
- Runner config must match the layout (jest / vitest `testMatch`, pytest `python_files` / `testpaths`, `phpunit.xml`
  `testsuite` directories, the test project reference in the `.sln`). Doesn't match → show the config change and ask before editing.
- A cross-module flow goes in the module that owns the main behaviour (e.g. an approval flow → the module that owns approvals).
- Every new/changed endpoint or service function → add/update tests in the recorded location in the same change.
- **Every test file must cover** (skip only what doesn't apply) — same list for every stack:
  - Test groups named `<module> › <function | METHOD /path>` (the runner's own grouping); test names `should <result> when <condition>`; Arrange-Act-Assert.
  - Happy path: status code + response body shape + DB state after writes.
  - Validation: missing / wrong type / too long / unknown fields → 400 with error message.
  - Auth: no token → 401 · wrong role/permission → 403 · other user's/tenant's id (IDOR) → 403/404.
  - Not found → 404 · duplicates / conflicts → 409 · empty list · pagination max size.
  - Security: injection strings for the DB in use (§1: `' OR 1=1 --` for SQL, `{"$ne": null}` for document DBs) treated as data · extra fields (e.g. `isAdmin`) ignored.
  - External services (email, SMS, storage, payment) mocked — never called for real.
  - Isolated: own test data, cleanup in the runner's teardown hooks, no dependence on test order.
- Existing tests outside the recorded layout → don't move them automatically; list them in the §9 report and ask to migrate.
- Review (§6): backend change with no test in the recorded location → P3 · test file outside it → P3.

## 5a. Fixed template `templates/security-checklist.md`

- Write the block below **exactly as is** (no rewording), except section C:
  - Keep **only** the C-subsections for the DB(s) detected in §1 (e.g. MySQL → C1 only; MySQL + Redis → C1 + C3).
    Delete the others entirely — no MongoDB / Firebase rules in a MySQL project.
  - Keep C5 whenever at least one DB is in use (not for the frontend-only C4 case). No DB at all (user answered
    "none") → delete all of section C.
  - **Frontend-only project** → delete all of section C (keep C4 only if Firebase / Supabase SDK is in the UI);
    the "Checks applied" line in review reports then shows `Common + Frontend` (no DB sections).
  - Keep the original labels (C1, C3, C5…) even with gaps, so report references stay stable.
  - Under the C heading add one line: `DB in use: <names>` (e.g. `DB in use: MySQL`).
- It is exempt from "project-specific only" and from Rule 00's banned-word list; it stays ≤120 lines.
- The block was updated once so escape hatches cover every profile (raw output, raw SQL / ORM, framework CSRF) and
  C1's example is stack-neutral. Items are never added or removed: `SEC-A1…A17` and `SEC-B1…B15` stay stable.
- Exists already → it is part of `core-skills/`: deleted and written again on every run, no question (Rules for EVERY generated file).

````markdown
# Context-Specific Security Checks

Before finishing any change, identify which layers it touches and run **every** checklist that applies. A full-stack change runs Frontend + Backend + the relevant Database section.

---

### A. If the change touches FRONTEND code (UI components and server-rendered templates)

**URL, query params & routing**

- [ ] Treat all query params, path params, and hash fragments as untrusted input. Validate type, length, and allowed values before use.
- [ ] Never inject query param values into the DOM or a template with raw-output features (`innerHTML`, `dangerouslySetInnerHTML`, `v-html`, `[innerHTML]`, Blade `{!! !!}`, Razor `@Html.Raw`, Django `|safe`), `document.write`, or `eval`.
- [ ] Redirect params (`?next=`, `?returnUrl=`, `?redirect=`) must be checked against an allowlist of internal paths. Reject absolute URLs, `//evil.com`, and `javascript:` schemes.
- [ ] Do not put secrets, tokens, or PII in query strings (they leak via logs, history, and the Referer header).
- [ ] Route guards in the UI are for UX only; the backend must still enforce authorization.

**Rendering & XSS**

- [ ] Rely on framework auto-escaping. Any use of raw HTML or raw template output (see the list above) must go through a sanitizer (e.g. DOMPurify) with a strict config.
- [ ] Validate user-supplied URLs used in `href`/`src` (block `javascript:` and `data:` unless explicitly needed).
- [ ] Add `rel="noopener noreferrer"` to links with `target="_blank"`.

**Forms & input**

- [ ] Client-side validation exists for UX, but assume it can be bypassed; mirror every rule on the backend.
- [ ] File inputs restrict type and size on the client, and the backend re-checks both.

**Storage, tokens & secrets**

- [ ] No API keys, secrets, or private config in frontend code or public env vars (`NEXT_PUBLIC_*`, `VITE_*`, `REACT_APP_*` are visible to everyone).
- [ ] Prefer `HttpOnly`, `Secure`, `SameSite` cookies for auth tokens over `localStorage`/`sessionStorage`.
- [ ] Clear tokens and sensitive state on logout.

**Requests & third parties**

- [ ] State-changing requests are protected against CSRF with SameSite cookies and/or the framework's CSRF mechanism (e.g. Laravel `@csrf`, ASP.NET Core antiforgery, Django `{% csrf_token %}`, Angular XSRF config). Never exempt a route from it without a recorded reason.
- [ ] Third-party scripts are pinned to exact versions and use Subresource Integrity (SRI) where possible.
- [ ] Content-Security-Policy is set and doesn't use `unsafe-inline`/`unsafe-eval` without justification.
- [ ] Don't log sensitive data to the browser console.

---

### B. If the change touches BACKEND code

**Input validation**

- [ ] Validate every input (body, query, params, headers, cookies) with a schema (e.g. Zod, Joi, Pydantic, class-validator). Reject unknown fields.
- [ ] Enforce max lengths, numeric ranges, and enum values. Limit request body size.

**Authentication & authorization**

- [ ] Every endpoint checks authentication unless explicitly public.
- [ ] Every resource access checks ownership/permissions (prevent IDOR: never trust an ID from the client without checking the user can access it).
- [ ] Role/permission checks happen server-side, never based on client-sent flags like `isAdmin`.
- [ ] Tokens: verify signature, expiry, issuer, and audience. Reject `alg: none`. Keep access tokens short-lived.

**Secrets & config**

- [ ] Secrets come from env vars or a secret manager, never hard-coded or committed.
- [ ] `.env` files are in `.gitignore`; an `.env.example` documents required keys without values.
- [ ] Error responses never expose stack traces, SQL errors, or internal paths in production.

**Other**

- [ ] Rate limiting on login, signup, password reset, OTP, and other expensive endpoints.
- [ ] CORS allows only known origins; never `*` together with credentials.
- [ ] Outbound requests built from user input are protected against SSRF (allowlist hosts, block internal IP ranges).
- [ ] Never pass user input to shell commands (`exec`, `system`, `child_process`); if unavoidable, use argument arrays, not string concatenation.
- [ ] Uploaded files: verify type by content (magic bytes), limit size, rename on save, store outside the web root, never execute.
- [ ] Security-relevant actions (login, permission changes, deletes) are written to an audit log without sensitive values.

---

### C. If the change touches the DATABASE — apply the section for the DB in use

**C1. SQL databases (PostgreSQL, MySQL, SQLite, SQL Server)**

- [ ] **Never concatenate or interpolate values into SQL strings.** Always use parameterized queries / prepared statements.

```text
  // ❌ BAD
  query("SELECT * FROM users WHERE email = '" + email + "'")
  // ✅ GOOD
  query("SELECT * FROM users WHERE email = ?", [email])
```

- [ ] Watch for raw-query escape hatches in ORMs (`$queryRawUnsafe`, `sequelize.literal`, `knex.raw`, `DB::raw` / `whereRaw`, `FromSqlRaw` / `ExecuteSqlRaw`, `.raw()`, `.extra()`, `text()` with f-strings). Use their parameterized forms.
- [ ] Dynamic identifiers (column names, `ORDER BY`, table names) can't be parameterized, so map them through a hard-coded allowlist.
- [ ] `LIKE` patterns: escape `%` and `_` in user input.
- [ ] App DB user has least privilege (no `DROP`, `GRANT`, or superuser in production).
- [ ] Migrations don't contain real data or credentials.

**C2. MongoDB / NoSQL document stores**

- [ ] Prevent operator injection: reject objects where a plain value is expected (e.g. `{ "$ne": null }` sent as a password). Cast inputs to expected types or use a sanitizer like `mongo-sanitize`.
- [ ] Never pass user input to `$where`, `mapReduce`, or `$function` (they execute JavaScript).
- [ ] Don't spread request bodies directly into queries or updates (`User.updateOne(filter, req.body)`); pick allowed fields explicitly to prevent mass assignment.

**C3. Redis / key-value stores**

- [ ] Build keys from validated values only; namespace keys per user/tenant.
- [ ] Never pass user input into `EVAL` Lua scripts as code.
- [ ] Redis is not exposed publicly and requires auth/TLS.

**C4. Firebase / Supabase / other BaaS**

- [ ] Security rules or Row Level Security (RLS) are enabled on every table/collection; no "allow read, write: if true".
- [ ] Service-role / admin keys are only used on the server, never shipped to the client.

**C5. All databases**

- [ ] Connection strings live in env vars.
- [ ] Passwords hashed with bcrypt/argon2/scrypt (never MD5/SHA-1, never plain text).
- [ ] Sensitive columns (tokens, PII) are encrypted or hashed where appropriate.
- [ ] Queries are tenant-scoped in multi-tenant apps (always filter by `tenant_id`/`user_id`).
- [ ] Pagination has a max page size to prevent data dumps and DoS.

---

### D. How to report

When a check fails, add it to the review report's P1–P4 findings (category Security / Database) with: file + line, which checklist item (e.g. `C1 – SQL concatenation`), severity, and the fix applied or proposed.
````

## 5c. Git hooks — pre-commit / commit-msg / pre-push (ONLY if user said Yes in §3)

- Goal: catch secrets, broken code and security issues **before** they reach the repo. Hooks are the fast
  first line; CI is the final authority and must run the same checks.
- **Tool** = the one the user picked in §3 (profile slot 7: the ecosystem's tool · `lefthook` · `pre-commit` framework).
  Verify it exists (`--version` / file) or ask before installing it (never install unasked). Every tool gets the SAME three
  hooks and the SAME checks; the spec below is the **Node-ecosystem reference** (Husky + lint-staged) — for any other tool
  write that tool's own config for the same checks. Secret scanner: the one the user picked (secretlint in the
  reference); none picked → `TODO: confirm`.
- **Adapt to THIS project** (values from §1 / §3, Rule 0):
  - Package manager from §1 → `pnpm add -D` / `yarn add -D` / `npm install --save-dev` (Node reference), always with
    `--save-exact` (pin hook tools, no `^`/`latest`). Audit → the profile's slot 6 command.
  - Linter from §1 (Node reference): ESLint → `eslint --max-warnings=0` · oxlint → `oxlint --deny-warnings` · Biome → `biome check`.
    Other stacks → the lint command from `lint.md`. Formatter only if the project already uses it (else drop the
    formatter entries from the staged-files config).
  - pre-push uses the **real** scripts: type-check cmd from §1 (add a script only if missing), test cmd (no tests set up →
    omit the test line, note it), build if type-check doesn't cover it. Audit level: from CI config or the §3 answer;
    none → `TODO: confirm` (the `high` in the reference is an illustration).
  - Commit format: from §1 / §3. commitlint (Node reference) only for Conventional Commits: `"type": "module"` →
    `commitlint.config.js` with `export default`; otherwise `commitlint.config.cjs` with `module.exports`. Existing style
    not Conventional and the user did not choose it → tell the user, skip commitlint.
  - Ticket / branch checks (§5d) → added to pre-commit (branch) and commit-msg (ticket) when a pattern is set.
  - **core-skills lock check (§5 Lock)** → always added to pre-commit: `<runtime> .claude/scripts/check-core-skills-lock.<ext>`.
    Script in the slot 7 runtime (verified with `--version`, no bash-isms). Behaviour:
    1. No staged path under `.claude/skills/code-guidelines/core-skills/` (`git diff --cached --name-only`) → exit 0.
    2. Read the staged `.lock` (`git show :<core-skills>/.lock`); missing → exit 1.
    3. Hash every file under core-skills in the index (`git ls-files` + `git show :<file>`), `.lock` excluded. Any hash
       mismatch, file not in `.lock`, or `.lock` entry without a file → exit 1 with: "core-skills/ is generated by
       /setup-project-context — do not edit it. Put project rules in project-specific/ or re-run /setup-project-context."
    4. Tool error (git / runtime fails) → warn once, exit 0. Never suggest `--no-verify`.
  - Push-block for main/master only if the user said Yes in §3.
  - Monorepo / manifest not at git root → hooks go at git root with `cd <app dir>` before commands.
- Existing `.husky/`, `lefthook.yml`, `.pre-commit-config.yaml` or `lint-staged` config → show it, ask: overwrite / skip / merge (never silently replace).
- **Never commit** during setup or verification; never use or suggest `--no-verify`.
- After setup, verify **without committing**: create `test-secret.txt` with
  `AWS_SECRET_ACCESS_KEY=AKIAIOSFODNN7EXAMPLE` → run the chosen scanner on it (`npx secretlint test-secret.txt` in the
  reference) → must FAIL → delete the file. Run the pre-push commands once and report the result. Print spec §6 so the
  user can try a real blocked commit.

### Spec — Node-ecosystem reference (other tools: same checks, §1a slot 7)

````markdown
### 1. Installation

```bash
npm install --save-dev --save-exact husky lint-staged @commitlint/cli @commitlint/config-conventional secretlint @secretlint/secretlint-rule-preset-recommend
npx husky init
```

`husky init` creates `.husky/pre-commit` and adds `"prepare": "husky"` to `package.json` scripts.

- [ ] `prepare` script exists so hooks install automatically on `npm install` for every developer.
- [ ] Pin exact versions of hook tools in `package.json` (no `^` or `latest`) so everyone runs the same checks.
- [ ] Commit the `.husky/` folder to the repo.

### 2. pre-commit — fast checks on staged files only (target: under ~10 seconds)

`.husky/pre-commit`

```bash
if git diff --cached --name-only | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$'; then
  echo "❌ .env file staged. Remove it: git restore --staged <file>"
  exit 1
fi
npx lint-staged
```

`package.json`

```json
"lint-staged": {
  "*": "secretlint",
  "*.{js,jsx,ts,tsx}": ["eslint --max-warnings=0", "prettier --write"],
  "*.{json,md,css,scss,yml,yaml}": "prettier --write"
}
```

`.secretlintrc.json`

```json
{ "rules": [{ "id": "@secretlint/secretlint-rule-preset-recommend" }] }
```

**Critical (must block the commit):**

- [ ] **Secrets detected** — API keys, private keys, tokens, passwords, connection strings.
- [ ] **`.env` files staged** — any `.env`, `.env.local`, `.env.production` (only `.env.example` is allowed).
- [ ] **Lint errors**, including security lint rules (e.g. `eslint-plugin-security`, `no-eval`, `react/no-danger`).
- [ ] **Debug leftovers** — `debugger`, `console.log` with sensitive data, `.only` in tests.

**Rules:**

- [ ] Only check **staged** files (that's what lint-staged does). Never run the full test suite here — slow hooks get bypassed.
- [ ] Never auto-fix security issues silently; formatting fixes are fine, security findings must fail.

### 3. commit-msg — consistent, auditable history

`.husky/commit-msg`

```bash
npx --no -- commitlint --edit "$1"
```

`commitlint.config.js`

```js
export default { extends: ['@commitlint/config-conventional'] };
```

- [ ] Commits follow Conventional Commits (`feat:`, `fix:`, `security:`, `chore:`…), which makes security fixes easy to find in the audit trail.

### 4. pre-push — heavier checks on the whole project

`.husky/pre-push`

```bash
npm run typecheck
npm test
npm audit --audit-level=high
```

**Critical (must block the push):**

- [ ] **Type errors** (`tsc --noEmit`).
- [ ] **Failing tests**, especially auth, authorization, and input-validation tests.
- [ ] **High/critical dependency vulnerabilities** from `npm audit` (or `pnpm audit` / `yarn npm audit`).
- [ ] **Build fails** — add `npm run build` if build errors aren't caught by typecheck.

**Optional (only if user said Yes):** block direct pushes to `main`/`master` (top of `.husky/pre-push`):

```bash
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" = "main" ] || [ "$branch" = "master" ]; then
  echo "❌ Direct push to $branch is not allowed. Open a PR."
  exit 1
fi
```

### 5. Best-practice rules for the agent

- [ ] **Never use `--no-verify`** to bypass hooks, and never suggest it. If a hook fails, fix the cause.
- [ ] **If a secret was ever committed, rotating it is mandatory.** Removing it from the file is not enough; it's still in git history.
- [ ] **CI must run the same checks** (lint, secret scan, typecheck, tests, audit), because hooks can be skipped locally and don't run on GitHub web edits.
- [ ] Keep pre-commit fast, put slow checks in pre-push, and put the slowest (full scans, e2e) in CI.
- [ ] Hooks must work on all OSes the team uses (avoid bash-only syntax if Windows devs don't use Git Bash/WSL).
- [ ] When a hook blocks something that reveals a real security problem, record it in the review report's P1–P4 findings.

### 6. Quick verification after setup

```bash
echo "AWS_SECRET_ACCESS_KEY=AKIAIOSFODNN7EXAMPLE" > test-secret.txt
git add test-secret.txt && git commit -m "test: secret check"
# ✅ Expected: commit is BLOCKED by secretlint
git restore --staged test-secret.txt && rm test-secret.txt
```
````

## 5d. Ticket + branch name checks (only when a pattern is set; `null` = check off)

- Config keys in `.claude/review-config.json` (written after the §3 "yes"):
  | Key              | Meaning                                                    | Source (Rule 0)                                             |
  | ---------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
  | `ticketPattern`  | regex a commit header must match, `null` = off             | `--ticket-pattern` · detected from `git log` · `user`       |
  | `branchPattern`  | branch-name pattern, `null` = off                          | `--branch-pattern` · detected from `git branch -r` · `user` |
  | `branchTypes`    | allowed values of `{type}`                                 | detected branch prefixes · `user`                           |
  | `exemptBranches` | branches never checked (the project's long-lived branches) | detected · `user`                                           |
- **Syntax.** `ticketPattern` = regex without anchors, portable subset only (`\d`, character classes, groups, `+ * ? {n,m}`, `|`;
  no lookbehind, named groups or flags); it is tested against the 3 evidence headers before it is saved.
  `branchPattern` placeholders: `{ticket}` → `ticketPattern` · `{slug}` → `[a-z0-9]+(-[a-z0-9]+)*` · `{type}` → one of `branchTypes`;
  every other character is literal; a top-level `|` separates alternatives; the whole branch name must match.
- **Hook script** `.claude/scripts/check-git-names.<ext>` — written in the runtime of profile slot 7, verified with `--version`,
  run directly by the hook (no `grep`: `grep -E` has no `\d`; no bash-isms). Behaviour:
  1. Read `<git root>/.claude/review-config.json` (`git rev-parse --show-toplevel`). Key `null` / missing → that check is off.
     Config unreadable → warn once, exit 0 (a tool error never blocks a commit).
  2. `branch` mode (pre-commit): detached HEAD / empty name → exit 0 · name in `exemptBranches` → exit 0 · no match → exit 1.
  3. `commit` mode (commit-msg, message file as argument): remove `\r` (CRLF), header = first non-empty, non-`#` line ·
     header starts with `Merge `, `Revert "`, `fixup!` or `squash!` → exit 0 · no `ticketPattern` match → exit 1.
  4. The error message prints the configured pattern and the offending value. No example is hard-coded; never suggest `--no-verify`.
  - Wiring (in the chosen tool's syntax): pre-commit → `<runtime> .claude/scripts/check-git-names.<ext> branch` ·
    commit-msg → `<runtime> .claude/scripts/check-git-names.<ext> commit "$1"` (or the tool's message-file placeholder).
  - Hooks = No → the script is not created; `/review-code` still checks (below).
  - Reference (Node) — an illustration; port it to the profile's runtime and keep the behaviour above:

```js
#!/usr/bin/env node
// Usage: node .claude/scripts/check-git-names.mjs branch | commit <message file>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fail = (what, value, pattern) => {
  console.error(`${what} "${value}" does not match the configured pattern: ${pattern}`);
  process.exit(1);
};
const [mode, msgFile] = process.argv.slice(2);
let cfg;
try {
  cfg = JSON.parse(
    readFileSync(
      join(git('rev-parse', '--show-toplevel'), '.claude', 'review-config.json'),
      'utf8',
    ),
  );
} catch {
  console.warn('check-git-names: config unreadable, check skipped');
  process.exit(0);
}

if (mode === 'branch' && cfg.branchPattern) {
  let branch = '';
  try {
    branch = git('symbolic-ref', '--short', '-q', 'HEAD');
  } catch {}
  if (!branch || (cfg.exemptBranches ?? []).includes(branch)) process.exit(0);
  const types = (cfg.branchTypes ?? []).map(esc).join('|');
  const parts = {
    '{ticket}': `(?:${cfg.ticketPattern ?? ''})`,
    '{slug}': '[a-z0-9]+(?:-[a-z0-9]+)*',
    '{type}': `(?:${types})`,
  };
  const matches = cfg.branchPattern.split('|').some((alt) =>
    new RegExp(
      '^' +
        alt
          .split(/(\{ticket\}|\{slug\}|\{type\})/)
          .map((p) => parts[p] ?? esc(p))
          .join('') +
        '$',
    ).test(branch),
  );
  if (!matches) fail('Branch', branch, cfg.branchPattern);
}

if (mode === 'commit' && cfg.ticketPattern) {
  const header =
    readFileSync(msgFile, 'utf8')
      .replace(/\r/g, '')
      .split('\n')
      .find((l) => l.trim() && !l.startsWith('#')) ?? '';
  if (/^(Merge |Revert "|fixup!|squash!)/.test(header)) process.exit(0);
  if (!new RegExp(cfg.ticketPattern).test(header)) fail('Commit header', header, cfg.ticketPattern);
}
```

- **`/review-code` checks (§7), even when hooks are off** — two new `REL-n` checks, appended after the existing REL checks
  (next free numbers; on a re-run match by name and keep the existing ID):
  | Check                                                                                                                          | Severity | Register ID           | Location        |
  | ------------------------------------------------------------------------------------------------------------------------------ | -------- | --------------------- | --------------- |
  | Commit header in the reviewed range has no `ticketPattern` match (merge, `Revert "`, `fixup!`, `squash!` exempt)               | P3       | `<short sha> › REL-n` | `commit <sha>`  |
  | Branch name (current branch · MR source branch · `<branch>` argument) does not match `branchPattern` (not in `exemptBranches`) | P4       | `branch › REL-n`      | `branch <name>` |
  - Commits: `git log --no-merges --format='%h %s' <range>`; only commits in the range count (§6a). Branch: checked once per run,
    skipped in `full <branch>` mode (not a diff). Pattern `null` → check skipped.
  - Run the same match as the hook script with `node -e` (same syntax rules above). No `node` → compare by reading and say so
    under Needs verification.
  - Never fixed by `--fix` (history rewrite, §7a).
- `git-release.md` documents both rules: the patterns from config, one ✅ example from real history (a header from `git log`,
  a branch from `git branch -r`) and one ❌ example (the same header without the ticket / the same branch with a wrong type).

## 5e. `templates/api-design.md` (create only if the project SERVES an API — any stack)

- **Create when:** routes / controllers / handlers exist, or an OpenAPI file exists (profile slot 9). UI-only project → no file;
  add an "API client" section to `project-rules.md` instead. Backend with no routes yet → ask. Neither → skip silently.
- **Rule source order**, per rule: (1) the existing code pattern — the majority of routes wins; mixed styles → ask (Rule 0) →
  (2) the user's answer → (3) the baseline below, marked `proposed — confirm`.
- **Baseline** (only where 1 and 2 give nothing): RFC 9110 methods + status codes · RFC 9457 Problem Details for errors ·
  plural kebab-case paths · ISO 8601 dates (UTC) · `Deprecation` + `Sunset` headers (RFC 8594).
- Stack-specific route detection and contract tools come from profile slot 9; an OpenAPI tool is used only if installed (never installed unasked).
- **Sections** (same for every stack): paths & methods · status codes · response shape · errors (this file owns the HTTP error
  body) · pagination / filter / sort · versioning & deprecation · breaking changes · idempotency (only if payments / orders exist
  in the code) · contract (OpenAPI, only if installed).
- **Breaking vs non-breaking** (written into the file, adjusted to the project's client contract):
  - Breaking: remove / rename an endpoint, field or enum value · change a field's type, format or meaning · make an optional
    input required or reject values that were accepted · change a status code, error body, auth requirement, pagination default or default sort.
  - Non-breaking: new endpoint · new optional request field · new response field · new optional header · looser validation.
- Security rules (validation, auth, IDOR, max page size) are **linked** to `security.md` / `security-checklist.md`, never repeated.
- **Rule IDs (fixed):**
  | ID    | Check                                                                                                 | Sev |
  | ----- | ----------------------------------------------------------------------------------------------------- | --- |
  | API-1 | Path naming follows the recorded style                                                                | P4  |
  | API-2 | Method semantics + status codes match the recorded table (+ idempotency key where the section exists) | P3  |
  | API-3 | Response shape + date format match the recorded shape                                                 | P3  |
  | API-4 | Error body uses the recorded error format                                                             | P3  |
  | API-5 | List endpoints use the recorded pagination / filter / sort parameters                                 | P3  |
  | API-6 | New / changed route sits in the recorded versioning scheme                                            | P3  |
  | API-7 | **Breaking change without a new version or deprecation**                                              | P2  |
  | API-8 | Deprecated endpoint sends `Deprecation` + `Sunset` headers                                            | P4  |
  | API-9 | Contract file (OpenAPI) updated with the change (only if one exists)                                  | P3  |

## 5f. `templates/error-handling.md` (backend / full-stack: always · UI part only if has UI)

- **Rule source order:** same as §5e (existing code → user → baseline marked `proposed — confirm`).
- **Baseline:** OWASP Error Handling + Logging cheat sheets · structured logs · ONE central handler · expected errors (4xx)
  vs unexpected errors (5xx).
- Error types, central handler, async rule and logger come from profile slot 10 — recorded from the code, never assumed.
- **Sections:** error types · throwing · central handler · safe user messages · log levels · structured fields · never-log list · UI errors.
  - The HTTP error **body** is owned by `api-design.md` (API-4) — link it. Stack-trace / SQL / path leaks are owned by
    `security-checklist.md` (backend section B) — link it.
  - Never-log list = secrets, tokens, passwords, auth headers, cookies, payment data, PII fields found in the data models.
  - UI errors = render-crash boundary + no raw error text shown to users. Per-request loading / empty / error states stay in `ui-builder.md`.
- **Rule IDs (fixed):**
  | ID    | Check                                                                                       | Sev |
  | ----- | ------------------------------------------------------------------------------------------- | --- |
  | ERR-1 | **Swallowed error** (empty catch, or logged and dropped without handling / rethrow)         | P2  |
  | ERR-2 | **Unhandled async** (the profile's async rule broken: un-awaited, no catch / done-callback) | P2  |
  | ERR-3 | **Secrets / PII in logs** (anything on the never-log list)                                  | P2  |
  | ERR-4 | Throws the project's error type, not a bare string / generic error                          | P3  |
  | ERR-5 | Errors reach the central handler; no ad-hoc error → response mapping in a route             | P3  |
  | ERR-6 | Expected errors → 4xx with the recorded message / code; unexpected → generic 5xx message    | P3  |
  | ERR-7 | Project logger with the recorded level + structured fields                                  | P4  |
  | ERR-8 | UI: render-crash boundary present, no raw error text shown (only if has UI)                 | P3  |

## 5g. Header comment on new / updated functionality (written into `project-rules.md › Header comment`)

- **When:** Claude creates, enhances or updates functionality (incl. bug fixes). Not for pure refactor / formatting /
  typo / lint-only / comment-only changes, tests, config, generated files, migrations.
- **Where:** above each exported / public unit — component, page, class, controller / route handler, service, exported
  function. No header on private helpers. Existing doc comment → add the tags inside it, never a second block.
- **Author:** before every code change run `git config user.name`. Empty → stop and ask; never guess.
- **Tags, in this order:** `@author` · `@maintainer` · `@since` · `@updated` · `@description` (dates `YYYY-MM-DD`):
  | Case                  | @author                 | @maintainer | @since | @updated | @description                     |
  | --------------------- | ----------------------- | ----------- | ------ | -------- | -------------------------------- |
  | New functionality     | git user                | git user    | today  | today    | what it does                     |
  | Update, header exists | keep (never overwrite)  | git user    | keep   | today    | update only if behaviour changed |
  | Update, @author blank | keep blank (never fill) | git user    | keep   | today    | update only if behaviour changed |
  | Update, no header yet | blank                   | git user    | blank  | today    | what it does now                 |
- **Syntax** per language; the project's existing style (§1) wins: JS/TS/PHP/Java/C#/Go → `/** … */` with ` * @tag value`
  lines · Python → docstring · Ruby/shell → `#` lines · Vue/Svelte → inside `<script>` · HTML / Blade / Razor →
  `<!-- -->` / `{{-- --}}` / `@* *@`.
- Never hard-code a real name; examples use `<git user.name>`.
- **Wiring:** `core-skills/SKILL.md` router row (§5) · `CLAUDE.md` Rules for Claude (§0a) · review checklist (§6) · fix mode (§7a).
- **Rule IDs (fixed):**
  | ID    | Check                                      | Sev |
  | ----- | ------------------------------------------ | --- |
  | CMT-1 | Header or tag missing                      | P4  |
  | CMT-2 | `@author` or `@since` overwritten / filled | P3  |
  | CMT-3 | `@maintainer` / `@updated` not updated     | P4  |

## 6. Skill `.claude/skills/project-code-review/`

- Frontmatter: `name: project-code-review` · `description: Review <Project> code against its project
guidelines. Use whenever asked to review, check, audit or verify code, diffs, MRs or PRs in this project.`
- Files: `SKILL.md` (≤60 lines) · `templates/review-checklist.md` · `templates/report-template.md` (= §6b, verbatim) ·
  `scripts/fill-token-usage.mjs` (= §6c, verbatim).
- Workflow: **§6a step 1–2 first** (read register, re-check open issues) → scope = only NEW code (§6a step 3;
  drop lockfiles, deps, build output, config `ignore`) → classify areas
  (table: area → path globs of THIS project) → load matching `../code-guidelines/core-skills/templates/` only
  - `../code-guidelines/project-specific/templates/*` for the touched area
    (table: area → files; **every** review loads `security.md` + `security-checklist.md` and runs
    sections A/B/C that match the touched layers; routes / controllers / OpenAPI → `api-design.md`; catch / throw / logger /
    error handlers → `error-handling.md`; commits + branch → `git-release.md`, only when those templates exist;
    focused review §7b → load / run / check only the focus areas, the rest is "Not checked")
    → run lint + type-check on changed files → check in order: correctness,
    security, API, errors, performance, accessibility, tests, standards, project rules, docs, release → write report (§6b) →
    update register (§6a step 6) →
    **last step:** `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <report path>`
    (fills Token Usage; never estimate tokens by hand; no `node` → leave placeholders, say so).
- Token budget (§Token budget) applies — the skill must say so and list its 4 cheapest-path rules.
- **Severity (P1–P4)** — only verified findings, group duplicates into one finding with several Locations:
  | Level       | Use for                                                                                                                                                                                                                                                                                            |
  | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | P1 Critical | exploitable security hole, leaked secret, data loss / corruption, crash in main flow, type-check / build error                                                                                                                                                                                     |
  | P2 High     | functional bug, lint gate fails (errors or new warnings over baseline, incl. complexity / size / unused-code limits), missing authz / validation, a11y blocker, ❌ missing requirement, unversioned breaking API change (`API-7`), swallowed error / unhandled async / secrets in logs (`ERR-1…3`) |
  | P3 Medium   | guideline / standards breach, missing test or test outside the recorded layout (§5b), missing loading / empty / error state, disable without reason, ⚠️ partial requirement, commit without ticket (§5d), `@author` / `@since` overwritten or filled (`CMT-2`)                                     |
  | P4 Low      | naming, copy, small refactor, out-of-scope change to confirm, branch-name mismatch (§5d), header comment / tag missing or `@maintainer` / `@updated` not updated (`CMT-1`, `CMT-3`), nice-to-have                                                                                                  |
- **Verdict:** any P1 → `❌ Changes requested` · any P2 / P3 → `⚠️ Approve after fixes` · only P4 / none → `✅ Approve`.
- Baseline lint warnings (record count from §1) are not findings unless the change touches those lines.
- Never edit code during a review; only fix mode (`--fix-all` / `--fix <IDs>`, §7a) changes code. Never copy secrets / tokens / PII into the report — mask them (`sk_****`, `j***@x.com`).
- `templates/review-checklist.md` — yes/no checks per area, **every check has a fixed rule ID + fixed severity**
  (point to guideline files, don't copy them):
  | Prefix                                                                           | Area                                                                           | Example                                  |
  | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------- |
  | `SEC-<A\|B><n>`                                                                  | security-checklist.md sections A / B, items numbered in order (A1…A17, B1…B15) | `SEC-A3` redirect allowlist → P2         |
  | `C<k>-<n>`                                                                       | security-checklist.md section C (kept sub-sections only)                       | `C1-1` SQL concatenation → P1            |
  | `COR-n` · `PERF-n` · `A11Y-n` · `TST-n` · `STD-n` · `LINT-n` · `DOC-n` · `REL-n` | other areas, from THIS project's templates                                     | `STD-4` validate at route → P3           |
  | `API-n`                                                                          | `api-design.md` — fixed table in §5e (`API-1…9`), only if that template exists | `API-7` unversioned breaking change → P2 |
  | `ERR-n`                                                                          | `error-handling.md` — fixed table in §5f (`ERR-1…8`)                           | `ERR-1` swallowed error → P2             |
  | `CMT-n`                                                                          | header comment — fixed table in §5g (`CMT-1…3`)                                | `CMT-2` @author overwritten → P3         |
  | `PRJ-n`                                                                          | `project-specific/` rules — ID + severity set by the project lead              | `PRJ-<n>` → its own severity             |
  - `LINT-1` = lint gate fails (P2; complexity / function length / nesting / params / file size / unused-code violations in
    changed lines are reported here) · `LINT-2` = type-check / build error (P1) · `LINT-3` = optional dead-code / duplication
    tool reports a new finding in changed code (P3, only if the user agreed) · `TST-1` = new code without test (P3).
  - New checks added later — large-list rule (`PERF-n`), commit-ticket and branch-name rules (`REL-n`, §5d) — take the next free
    number of their prefix, appended after the existing checks so no number shifts.
  - IDs never change or get reused once generated (new checks get the next free number). Re-run → match a check by name and keep its ID.
- **Finding rules (stable output):**
  - A finding counts only if it maps to a rule ID AND quotes the exact line as Evidence. No rule → "Suggestions"
    (not counted, no severity). Can't quote the line → drop it.
  - A `project-specific/` rule counts only if the project lead gave it a `PRJ-<n>` ID + severity; otherwise → "Suggestions".
  - Severity = the rule's fixed severity (raise only for a proven exploit / data loss, and say why).
  - Only lines changed in the reviewed range can produce findings. Problems in untouched code →
    **Pre-existing** section (not counted in P1–P4, not in verdict, not added to the register). This holds for every new
    rule (API, ERR, LINT limits, REL name checks): new rules apply to new / changed code only.
  - Location may be `commit <sha>` or `branch <name>` for the §5d checks (no file involved).
  - Lint / type-check / test / audit output are the source of truth for `LINT-*` — same code, same result.

## 6a. Issue register + incremental review (stops "new random issues every run")

- Register = `docs/code-review/open-issues.md` (§6d) — the review's memory, committed to git, shared by the team.
  Issue ID = `<file stem> › <rule ID>` — **no line numbers**, so it survives code moves.
  Same rule twice in one file → add a short suffix: `<file stem> › <rule ID> › <function name>`.
  No file involved (§5d) → commit: `<short sha> › <rule ID>` · branch: `branch › <rule ID>`. A commit that is no longer
  an ancestor of HEAD (rebased away) → `➖ gone` at the next re-check.

1. **Read the register** (missing → create from §6d, first review of the branch runs as a full review).
2. **Re-check every `open` issue for this branch** at its last location (read ±20 lines; moved → grep the
   evidence line once). Status → `✅ fixed` · `⚠️ partly fixed` · `❌ still open` · `➖ gone` (code deleted).
   `accepted` issues → skip, never re-report.
3. **Review only new code:** last report for the same target has `Head: <sha>` and that sha is an ancestor of HEAD →
   review `<sha>..HEAD` (+ uncommitted). No previous report / rebased (not an ancestor) / `--full-recheck` →
   full range `BASE...HEAD`. Same issue found again in new code → keep its ID (Carried over), don't add a new one.
4. Label every finding: **New** · **Carried over** (ID already in register). Report counts = still open + new.
5. Write the report with `Head: <current sha>` in the header + `Previous findings` section (§6b).
6. **Update the register:** fixed → `fixed` + date · still open → bump `Last checked` · gone → `gone` ·
   new → add row `open`. Never delete rows (history). Then fill tokens + `docs/README.md` row (§7).

- `--accept <ID> "<reason>"` → set that row to `accepted` + reason + date, no review run. Accepted issues are
  reported only in the register, never as findings again (until the user sets them back to `open`).
- **Focused review (§7b):** step 2 re-checks only open issues whose rule is in the focus (others untouched, no
  `Last checked` bump). Step 3 baseline = last report for the same target whose `Focus` covers the current focus
  (`all` covers everything) — a focused report never shortens a later full review.
- Large diff in several runs: report header lists `Covered folders`; next run with the same Head continues with
  the folders not yet covered (fixed order: risk tier — auth, security, DB, API, payments — then alphabetical).

## 6d. `docs/code-review/open-issues.md` (create if missing; one table, newest first)

- The sample row below illustrates the format only. The generated file starts with an **empty table** — no sample row (Rule 00).

```markdown
# Open issues — code review register

Maintained by `/review-code`. Edit `Status` to `accepted` (+ reason) to stop an issue being reported.
Status: open · fixed · accepted · gone

| ID                      | Rule  | Sev | Title                              | Location                                  | Branch        | Status | First seen | Last checked | Note |
| ----------------------- | ----- | --- | ---------------------------------- | ----------------------------------------- | ------------- | ------ | ---------- | ------------ | ---- |
| auth.controller › STD-4 | STD-4 | P3  | Validates in controller, not route | `src/modules/auth/auth.controller.ts:119` | feature/reset | open   | 2026-10-09 | 2026-10-09   |      |
```

## 6b. `templates/report-template.md` (write verbatim; `<…>` filled per review)

- Rules for filling: P1/P2 findings use all fields (Rule, Category, Locations, Evidence, Problem, Impact, Fix);
  P3/P4 use Rule, Category, Locations, Evidence, Fix. Every finding title carries its register ID + New / Carried over. Evidence ≤5 lines. Fix = concrete change (+ snippet if useful).
  Empty severity → `None.` · Optional sections (marked) → omit when not applicable.
  Categories: Security · Correctness · API · Error handling · Performance · Accessibility · Testing · Standards ·
  Formatting / Lint · Database · Docs · Release. A Location may be `commit <sha>` or `branch <name>` (§5d findings).

````markdown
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
| Covered folders | <all / list — only when a large diff was split>                                          |
| Reviewed files  | <n> (<n> JS/TS …) <· skipped n (lockfiles, generated…)>                                  |
| Review date     | <YYYY-MM-DD>                                                                             |
| Reviewer        | Claude Code (project-code-review)                                                        |

**Verdict:** <✅ Approve / ⚠️ Approve after fixes / ❌ Changes requested> <(focus: <areas>) — only when Focus ≠ all>

Not checked (focus): <other areas — omit this line when Focus = all>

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

#### [P2-1] <title> — `<ID>` · <New / Carried over>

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

#### [P3-1] <title> — `<ID>` · <New / Carried over>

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
````

## 6c. `scripts/fill-token-usage.mjs` (write verbatim — fills the Token Usage table)

- Usage: `node fill-token-usage.mjs --report <path> [--current-agent] [--transcript <path>] [--whole-session]`
  (default = main session since the last user prompt + subagents in that window).

```js
#!/usr/bin/env node
/**
 * Fills the Token Usage placeholders of a review report from the Claude Code session transcript.
 *
 * Usage: node fill-token-usage.mjs --report <path> [--current-agent] [--transcript <path>] [--whole-session]
 *   default          main session from the last real user prompt, plus subagent entries in that window
 *   --current-agent  only the newest subagent transcript (the forked review), whole file
 *   --whole-session  the whole main transcript plus every subagent transcript
 *   --transcript     use this .jsonl instead of locating one
 * Transcripts: <CLAUDE_CONFIG_DIR or ~/.claude>/projects/<slug>/<session>.jsonl, subagents in
 * <session>/subagents/*.jsonl. Input = input + cache_creation + cache_read; total = input + output.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const PLACEHOLDERS = ['input_tokens', 'cache_read_tokens', 'output_tokens', 'total_tokens'];
const FIELDS = [
  'input_tokens',
  'cache_creation_input_tokens',
  'cache_read_input_tokens',
  'output_tokens',
];

const parseArgs = (argv) => {
  const opts = { report: null, transcript: null, currentAgent: false, wholeSession: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--report') opts.report = argv[++i];
    else if (arg === '--transcript') opts.transcript = argv[++i];
    else if (arg === '--current-agent') opts.currentAgent = true;
    else if (arg === '--whole-session') opts.wholeSession = true;
  }
  return opts;
};

const slugify = (path) => path.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();

const gitRoot = () => {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      timeout: 10_000,
    }).trim();
  } catch {
    return null;
  }
};

const newestFile = (dir, filter = (f) => f.endsWith('.jsonl')) => {
  try {
    return (
      readdirSync(dir)
        .filter(filter)
        .map((f) => join(dir, f))
        .map((p) => [p, statSync(p).mtimeMs])
        .sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    );
  } catch {
    return null;
  }
};

// The session's project folder is named after the launch directory; try the cwd, its parents and the repo root.
const findProjectDir = () => {
  const projects = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  if (!existsSync(projects)) return null;
  const entries = new Map(
    readdirSync(projects).map((name) => [name.toLowerCase(), join(projects, name)]),
  );
  const candidates = [];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    candidates.push(dir);
    if (dirname(dir) === dir) break;
  }
  const root = gitRoot();
  if (root) candidates.unshift(root);
  for (const dir of candidates) {
    const hit = entries.get(slugify(dir));
    if (hit) return hit;
  }
  return null;
};

const readJsonl = (path) =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });

const isRealPrompt = (e) => {
  if (e.type !== 'user' || e.isMeta || e.isSidechain || e.toolUseResult || e.isCompactSummary)
    return false;
  const content = e.message?.content;
  if (typeof content === 'string') return content.trim().length > 0;
  return (
    Array.isArray(content) &&
    content.some((c) => c.type === 'text') &&
    !content.some((c) => c.type === 'tool_result')
  );
};

// De-duplicate by message id (streamed entries repeat it) and keep the max of each field.
const collectUsage = (entries, usageById) => {
  for (const e of entries) {
    const usage = e.type === 'assistant' ? e.message?.usage : null;
    if (!usage) continue;
    const id = e.message?.id ?? e.uuid;
    const prev = usageById.get(id) ?? {};
    usageById.set(
      id,
      Object.fromEntries(FIELDS.map((f) => [f, Math.max(prev[f] ?? 0, usage[f] ?? 0)])),
    );
  }
  return usageById;
};

const subagentFiles = (sessionFile) => {
  const dir = join(dirname(sessionFile), basename(sessionFile, '.jsonl'), 'subagents');
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith('.jsonl'))
      .map((f) => join(dir, f));
  } catch {
    return [];
  }
};

const newestSubagent = (projectDir) => {
  try {
    return (
      readdirSync(projectDir)
        .map((name) => join(projectDir, name, 'subagents'))
        .filter((dir) => existsSync(dir))
        .map((dir) => newestFile(dir))
        .filter(Boolean)
        .map((p) => [p, statSync(p).mtimeMs])
        .sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    );
  } catch {
    return null;
  }
};

const measure = (opts) => {
  const projectDir = opts.transcript ? null : findProjectDir();
  if (opts.currentAgent) {
    const file = opts.transcript ?? (projectDir && newestSubagent(projectDir));
    if (!file || !existsSync(file)) return null;
    return { source: file, mode: 'current-agent', usage: collectUsage(readJsonl(file), new Map()) };
  }
  const session = opts.transcript ?? (projectDir && newestFile(projectDir));
  if (!session || !existsSync(session)) return null;
  const main = readJsonl(session);
  const usage = new Map();
  if (opts.wholeSession) {
    collectUsage(main, usage);
    subagentFiles(session).forEach((f) => collectUsage(readJsonl(f), usage));
    return { source: session, mode: 'whole-session', usage };
  }
  const startIdx = main.findLastIndex(isRealPrompt);
  const start = startIdx >= 0 ? Date.parse(main[startIdx].timestamp) || 0 : 0;
  collectUsage(main.slice(Math.max(startIdx, 0)), usage);
  subagentFiles(session).forEach((f) =>
    collectUsage(
      readJsonl(f).filter((e) => (Date.parse(e.timestamp) || 0) >= start),
      usage,
    ),
  );
  return { source: session, mode: 'since-last-prompt', usage };
};

const main = () => {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.report || !existsSync(opts.report)) {
    console.log(
      JSON.stringify({
        updated: false,
        error: `Report not found: ${opts.report ?? '(missing --report)'}`,
      }),
    );
    return 1;
  }
  const text = readFileSync(opts.report, 'utf8');
  if (!PLACEHOLDERS.some((p) => text.includes(`{{${p}}}`))) {
    console.log(JSON.stringify({ updated: false, report: opts.report, reason: 'no placeholders' }));
    return 0;
  }
  const result = measure(opts);
  let values;
  let summary;
  if (!result || !result.usage.size) {
    values = Object.fromEntries(PLACEHOLDERS.map((p) => [p, 'Not available']));
    summary = { available: false };
  } else {
    const sum = (f) => [...result.usage.values()].reduce((s, u) => s + (u[f] ?? 0), 0);
    const input =
      sum('input_tokens') + sum('cache_creation_input_tokens') + sum('cache_read_input_tokens');
    const cacheRead = sum('cache_read_input_tokens');
    const output = sum('output_tokens');
    const fmt = (n) => n.toLocaleString('en-US');
    values = {
      input_tokens: fmt(input),
      cache_read_tokens: fmt(cacheRead),
      output_tokens: fmt(output),
      total_tokens: fmt(input + output),
    };
    summary = {
      available: true,
      source: result.source,
      mode: result.mode,
      messages: result.usage.size,
      input,
      cacheRead,
      output,
      total: input + output,
    };
  }
  writeFileSync(
    opts.report,
    text.replace(
      /\{\{(input_tokens|cache_read_tokens|output_tokens|total_tokens)\}\}/g,
      (_, key) => values[key],
    ),
  );
  console.log(JSON.stringify({ updated: true, report: opts.report, ...summary }));
  return 0;
};

process.exitCode = main();
```

## 7. Command `.claude/commands/review-code.md`

- Frontmatter: description + `argument-hint: "[focus areas] [files/folders... | MR-number | branch | full <branch> [paths]] [--focus areas] [--only folder] [--base branch] [--full-recheck] [--accept <ID> \"reason\"] [--fix-all | --fix <IDs>] [--report path]"`
- `--fix-all` / `--fix <IDs>` → fix mode (§7a): fixes findings from the saved report, runs no new review.
- Focus (§7b): leading focus keywords or `--focus <areas>` → review only those areas, in any mode below. No focus → all areas.
- **Issue register + incremental review (§6a) in every mode:** read `docs/code-review/open-issues.md` →
  re-check open issues → review only `<last Head>..HEAD` when the last report's Head is an ancestor →
  label New / Carried over → update the register.
  - `--full-recheck` → ignore the last Head, review the full range again (register still used).
  - `--accept <ID> "reason"` → only mark that register row `accepted` (+ reason, date); no review.
  - `full <branch>` mode → always full range; still re-checks and updates the register.
- Base: `--base` → config `baseBranch` → origin/HEAD → development/develop/main/master.
  Remote = config `remote`; exists → `git fetch <remote> --prune`, `BASE=<remote>/<base>`;
  no remote → local `<base>` (say so); base has no commits → review staged + unstaged files fully.
- Modes (always three-dot `BASE...X`):
  - empty → `BASE...HEAD` + uncommitted + untracked
  - paths → same `-- <paths>`; no changes → review files fully
  - number → (focused review §7b → skip the description question, no Requirement coverage)
    **first ask for a description** (AskUserQuestion: No description — standard review ·
    Use the MR/PR's own description via `glab mr view` / `gh pr view --json title,body` · Other = typed):
    - none → MR/PR diff vs ITS target: `glab mr diff` → `gh pr diff` → fetch
      `merge-requests/<n>/head` or `pull/<n>/head` (current behaviour, unchanged)
    - description given → fetch MR head to `mr-<n>`, review `BASE...mr-<n>` with **BASE = resolved base
      branch** (not the MR's target); split description into R1, R2… → each ✅ done / ⚠️ partial / ❌ missing
      - list out-of-scope changes; ❌ → P2 · ⚠️ → P3 · out-of-scope → P4; fill the report's optional
        `Requirement coverage` section (§6b)
  - branch → `BASE...<remote>/<branch>`
  - `full <branch> [paths]` → `git ls-tree -r --name-only` + `git show <branch>:<file>`
  - `--only <folder>` → filter any mode
- **Name checks (§5d):** when `ticketPattern` / `branchPattern` is set, check the branch name and the commit headers in the
  reviewed range with the two `REL-n` rules, even when git hooks are off. `full <branch>` mode → no branch check.
- Skip lockfiles, dependency folders, build output, coverage, generated files, binaries (profile slot 13), config `ignore`.
- Token budget (§Token budget): whole run < 100k tokens. Diff > ~40k tokens or full mode → highest-risk folders
  first, rest under Needs verification with `--only` commands. >300 files → show plan, ask.
- Use `project-code-review` skill + `templates/report-template.md` (§6b format, P1–P4, verdict rules).
- **Always save MD report** (unless `saveReports: false`): `<reviewsDir>/<YYYY-MM-DD>-<HHmm>-<target>.md`
  (default `docs/code-review/`; target = branch / `mr-<n>` / `full-<branch>` / first path, `/` → `-`;
  focused review adds `-<focus>`, e.g. `2026-10-29-1430-mr-42-security.md`).
  Create folder if missing · never overwrite (add `-2`) · every verified finding, no cap.
- **Last step:** `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <path>` →
  fills Token Usage. Chat = verdict + P1–P4 counts + fixed / still open / new + top 3 + total tokens + report path.
- Then add a row at the top of the **Code reviews** table in `docs/README.md` (date, target, verdict,
  P1/P2/P3/P4, fixed / open / new, total tokens, link); create `docs/README.md` per §0b if missing.
  Focused review → Target cell `mr-42 · security` (same columns).
- Examples section (13 lines; include `--full-recheck`, `--accept "<register ID>" "<reason>"`, `--fix-all`, `--fix P2-1,P3-4`,
  `security`, `a11y src/components`, `security,perf 42`). Use a real register ID / path / branch from THIS project; none yet →
  keep the `<…>` placeholder (Rule 00).

## 7a. Fix mode — `/review-code --fix-all` · `/review-code --fix <IDs>` (write into `review-code.md`)

- Fixes findings from a saved report — **runs no new review**. Code is edited only when one of these flags is given.
- Selectors (comma or space separated; `--fix-P2-1` also accepted):
  | Selector                   | Fixes                                    |
  | -------------------------- | ---------------------------------------- |
  | `--fix-all`                | every P1–P4 finding in the report        |
  | `--fix P2-1,P3-4`          | those report finding numbers             |
  | `--fix P1` / `--fix P1,P2` | every finding of that severity           |
  | `--fix "<register ID>"`    | that register ID (stable across reports) |
  - Never fixed: Suggestions, Pre-existing, `accepted` register rows, ❌ missing requirements (new feature work →
    tell the user to implement it separately), commit / branch name findings (§5d — fixing means rewriting history or
    renaming a branch; tell the user the command). Unknown ID → list the valid IDs from the report, stop.
- Report: `--report <path>` → else newest report in `reviewsDir` for the target (same target naming as §7: no arg =
  current branch, `mr-<n>`, `<branch>`, `full-<branch>`). None → "Run `/review-code` first", stop.
  No P1–P4 findings → "Nothing to fix", stop.
- Stale code: report `Head` ≠ HEAD → re-locate each finding by grepping its Evidence line; not found →
  ⏭ skipped "code changed — re-run `/review-code`".
- Plan first: print one table (finding · ID · file · one-line fix). Ask once (one AskUserQuestion, batched) only for
  risky fixes: DB schema / migration · public API contract or response shape (incl. every `API-7` fix) · add / upgrade / remove a dependency
  (incl. the audit tool's auto-fix) · delete a file · one finding touching > 5 files · **any change to UI or business logic**
  (see guard below). No → skip it. Everything else → proceed without asking (the flag is the permission).
- **No-side-effect guard (STRICT)** — a fix must not change UI or business logic:
  - Business logic: for every valid input the result stays identical — same return values, calculations, status /
    workflow transitions, DB writes, API response shape + status codes, permissions for legitimate users.
    Security / validation fixes may only reject invalid or malicious input.
  - UI: no change to rendered output — markup structure, classNames / styles, layout, text / copy, routes,
    component props / events. UI findings (a11y, missing state) → add only what the rule names (e.g. `aria-label`,
    `alt`, a loading / error branch) with no visual change to the existing states.
  - Before editing, classify each fix: `none` / `UI` / `business logic`. Not `none` → goes into the risky-fix question
    with the exact behaviour change; No or unclear → ⏭ skipped "changes UI / business logic".
  - After each fix: check its `git diff` hunks — any line changed outside the finding's location, or a behaviour change
    not approved → undo that fix → ❌ failed.
  - Tests are the proof: run the touched modules' tests **before** fixing (baseline) and after. A test that passed before
    must still pass. Never edit or delete an existing test assertion to make it pass — only add new tests.
- Fix P1 → P4, one finding at a time:
  - Read only the location ±30 lines (never whole files); apply the report's **Fix** following `code-guidelines/core-skills` + `project-specific`
    - `security-checklist.md` (+ the Ponytail precedence line, if installed). Several findings in one file → edit once.
  - Smallest change that resolves the rule — no unrelated refactors, renames or formatting.
  - `LINT-*` → run the linter's own fix command (recorded in `lint.md`) on the listed files first, then fix the rest by hand.
  - `CMT-*` → use the commit author of those lines (`git blame`), never fill a blank `@author`.
  - Backend P1 / P2 Security or Correctness fix → add / update a regression test in the test location recorded in §5b.
- Verify once after all fixes: lint + type-check on changed files, tests for touched modules (compare with the baseline;
  UI snapshot / e2e tests too, if the project has them). A failure caused by a fix → correct it once; still failing → undo only that fix's own edits (never `git checkout` / `git stash` — they
  discard the user's uncommitted work) → ❌ failed.
- Record:
  - Append once to the end of the report (don't rewrite it):
    ```markdown
    ## Fix log — <YYYY-MM-DD HH:mm>

    | Finding                                                                                                                          | ID              | Result                           | Impact                                           | Files         | Note                  |
    | -------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------------------- | ------------------------------------------------ | ------------- | --------------------- |
    | P2-1                                                                                                                             | `<register ID>` | ✅ fixed / ⏭ skipped / ❌ failed | none / UI (approved) / business logic (approved) | `<file:line>` | <reason if not fixed> |
    | Checks: lint <pass/fail> · type-check <pass/fail> · tests <pass/fail/not run> (baseline <n> passing → now <n> passing)           |
    | Tokens (fix run): {{input_tokens}} input ({{cache_read_tokens}} cache reads) · {{output_tokens}} output · {{total_tokens}} total |
    ```
  - Register (§6d): fixed rows stay `open` with Note `fix applied <date> — confirm with /review-code`; the next
    review's re-check (§6a) sets `fixed`. Skipped / failed rows → unchanged.
  - **Last step:** `node .claude/skills/project-code-review/scripts/fill-token-usage.mjs --report <path>` (fills the Fix log tokens).
- Chat: ✅ fixed n · ⏭ skipped n · ❌ failed n · changed files · check results · fixes with Impact ≠ none (approved) · total tokens · next step `/review-code`
  (incremental, confirms the fixes) · suggested commit `fix: resolve review findings P2-1, P3-4`. Never commit.
- Token budget (§Token budget): whole fix run < 100k. Many findings → fix P1 / P2 first, stop before the budget,
  print the `--fix <IDs>` command for the rest.
- `--focus <areas>` with `--fix-all` / `--fix P1…` → fix only findings whose rule is in those areas (§7b table).

## 7b. Focus mode — `/review-code <area>[,<area>] [target]` (write into `review-code.md` + `project-code-review/SKILL.md`)

- Review only the named areas, on any target: current branch, paths, MR/PR number, branch, `full <branch> [paths]`.
  No focus → all areas (default, unchanged).
  ```
  /review-code security                     # current branch vs base, security only
  /review-code a11y src/components          # accessibility in these paths
  /review-code security,perf 42             # MR/PR !42
  /review-code security feature/login       # another branch
  /review-code accessibility full develop   # whole branch
  /review-code --focus "error handling" src/api
  ```
- Parsing: leading words (comma or space separated) that match a keyword below = focus; `--focus <areas>` is the
  explicit form. Word matches a keyword AND an existing path / branch → ask once (AskUserQuestion). Other words keep
  their §7 meaning. Unknown quoted text after `--focus` = free-text focus.
  | Keywords                | Rule IDs                                                     | Templates loaded                                             |
  | ----------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
  | `security`, `sec`       | `SEC-*`, `C*-*`                                              | `security.md`, `security-checklist.md`                       |
  | `database`, `db`        | `C*-*`                                                       | `security-checklist.md` (section C)                          |
  | `accessibility`, `a11y` | `A11Y-*`                                                     | `accessibility.md` — no UI → "no UI, nothing to check", stop |
  | `performance`, `perf`   | `PERF-*`                                                     | `project-performance.md`                                     |
  | `correctness`, `bugs`   | `COR-*`                                                      | `<stack>-standards.md`                                       |
  | `tests`, `testing`      | `TST-*`                                                      | `testing.md`                                                 |
  | `standards`, `style`    | `STD-*`                                                      | `project-rules.md`, `<stack>-standards.md`                   |
  | `lint`                  | `LINT-*`                                                     | `lint.md`                                                    |
  | `docs` · `release`      | `DOC-*` · `REL-*`                                            | – · `git-release.md`                                         |
  | `"<free text>"`         | rule IDs whose area matches the text; the rest → Suggestions | closest templates                                            |
- Rules:
  - Load only the focus templates; lint + type-check run only for focus `lint` / `correctness` (or all).
  - Only focus rule IDs become findings and count in P1–P4 / verdict. Don't look for other areas.
  - Verdict carries the scope: `⚠️ Approve after fixes (focus: security)`; report fills `Focus` + `Not checked (focus)` (§6b).
  - Register: focus-scoped re-check + baseline (§6a). MR/PR number → no description question, no Requirement coverage
    (chat: "requirement check skipped (focused review)").
  - Report name + `docs/README.md` row get the focus (§7). Chat output same as §7, plus the focus.

## 8. Command `.claude/commands/feature-docs.md`

- Frontmatter: description + `argument-hint: "[feature | paths | MR-number | branch] [--new | --enhance] [--base branch]"`
- Source: same base/modes as `/review-code` + `git log` / MR description for the "why".
  Feature name → grep code for its files (feature folder, API, routes, constants).
- Doc exists in `docsDir` → ENHANCE, else NEW; flags override. Several features → ask.
- NEW `<docsDir>/<feature>.md`: `Updated: <date>`, Overview, Why, How it works (mermaid if 3+ parts),
  Usage, Configuration, API/Interfaces, Files, Security, Testing, Limitations, Changelog. Drop empty sections.
- ENHANCE: edit only affected sections, remove outdated text, `## Migration` if breaking,
  update `Updated:`, add Changelog line.
- Rules: only facts from code, unknown → `TODO:`, no secrets (env vars by name only), ≤120 lines per doc
  (split + link). Update the **Features** table in root `docs/README.md` (create per §0b if missing) — no
  separate index inside `docs/features/`. Don't commit; suggest `docs(<feature>): add|update`.
- Docs live only in `docs/features/` (config `docsDir`); never write docs into `.claude/` or `src/`.
- Examples section (5 lines, real feature names / paths of THIS project; Rule 00).

## 8a. Write `CLAUDE.md` + `.claudeignore` (per §0a) + `docs/` (per §0b)

- Now that all skills/commands exist, create the missing files (or merge) exactly as §0a describes. The `CLAUDE.md`
  Skills / Commands rows list only what was generated in this run (incl. `core-skills` + `project-specific`, `api-design.md` / `error-handling.md` /
  `git-hooks.md` when created).
- Create `docs/README.md`, `docs/features/`, `docs/code-review/` + `open-issues.md` (§6d) if missing (§0b). Old reports in
  `.claude/review-code/` → ask to move them to `docs/code-review/` and list them in the index.

## 9. Validate + report

- `CLAUDE.md` ≤ 120 lines (`wc -l`) → else shorten; every skill + command it lists exists on disk.
- `docs/README.md` exists with Features + Code reviews tables; config `docsDir` / `reviewsDir` point inside `docs/`;
  docs-first section present in `code-guidelines/core-skills/SKILL.md` and `CLAUDE.md`.
- `.claudeignore` present; every secret file of profile slot 12 (not the example file) covered; deny rules in `.claude/settings.json` parse as JSON.
- `wc -l` every generated file → any >120 → shorten (SKILL.md ≤60). Tokens per skill (chars ÷ 4) < 100k;
  print each skill's size. Grep for rules duplicated across templates → keep one, link the rest.
- `review-checklist.md`: every check has a unique rule ID + severity (§6); `docs/code-review/open-issues.md` exists (§6d);
  `review-code.md` has §6a flow + `--full-recheck` / `--accept` + fix mode `--fix-all` / `--fix <IDs>` with the no-side-effect guard (§7a)
  - focus mode with the §7b keyword table.
- `report-template.md` matches §6b (P1–P4, Head / Range, Focus + Not checked, Previous findings, 4 token placeholders); `scripts/fill-token-usage.mjs` matches §6c and
  `node --check` passes.
- Frontmatter present: `name` + `description` in each SKILL.md, `description` + `argument-hint` in commands.
- JSON config parses.
- `security-checklist.md` exists, matches §5a, and contains only the C-sections for the detected DB(s)
  (frontend-only: no section C, unless Firebase / Supabase SDK → C4).
- Skill folders: `code-guidelines/core-skills/` was rewritten; `code-guidelines/project-specific/` and `project-code-review/`
  are unchanged if they already existed (report them as "kept"). `project-specific/SKILL.md` ≤30 lines with frontmatter +
  `templates/.gitkeep`; it is skipped by the Rule 00 greps and the content checks.
- Header comment (§5g): `project-rules.md` has the "Header comment" section; `review-checklist.md` has `CMT-1…3`; no real
  name hard-coded.
- Experience (§3): `CLAUDE.md` has the Experience row (answer + level + that level's rules) and the Rules for Claude line;
  Decision summary source = `user`.
- Lock (§5): `core-skills/.lock` lists every core-skills file (not itself) and every hash matches; every core-skills file is
  read-only (`ls -l` · `attrib`). Git hooks = Yes → pre-commit runs `check-core-skills-lock.<ext>`; it runs
  (`<runtime> --version`) and exits 0 with nothing staged.
- Git hooks = Yes: the chosen tool's config defines pre-commit, commit-msg and pre-push; hook tools pinned (no `^` / `latest`);
  Node reference: `.husky/{pre-commit,commit-msg,pre-push}` exist + `prepare` script present; the scanner test FAILED as
  expected. Patterns set → `.claude/scripts/check-git-names.<ext>` exists, runs (`<runtime> --version`) and passes a quick
  check against the 3 evidence headers / branches. Hooks = No: nothing hook-related created or reported (name checks still run in `/review-code`).
- Stack profiles: every detected stack has all 14 slots filled (§1a) — each with a Rule 0 source; generic fallback → listed
  as "generic fallback" with its `TODO: confirm` slots.
- Decisions: every row of the Decision summary has a source (`arg` · `detected: <path>` · `user` · `TODO: confirm`); no value without one.
- `review-config.json` has `ticketPattern`, `branchPattern`, `branchTypes`, `exemptBranches` (`null` = off) and parses.
- `api-design.md` exists only if the project serves an API (§5e) with `API-1…9`; `error-handling.md` exists for backends (§5f)
  with `ERR-1…8` (`ERR-8` only with UI); `review-checklist.md` lists them with the fixed severities; `code-guidelines/core-skills/SKILL.md`
  has task rows for the templates that exist and stays ≤60 lines.
- Rule 00 greps, on the generated files **except** verbatim ones (`security-checklist.md`, `report-template.md`, the §5c spec in
  `git-hooks.md`, `fill-token-usage.mjs`) and `code-guidelines/project-specific/`: banned words (`properly`, `appropriate`, `consider`, `where possible`, `as needed`,
  `best practices`, `etc.`) and spec example strings (`PROJ-`, `auth.controller`, `src/modules/user`, `feature/reset`) → any hit → fix it.
  Also: JS/TS snippets in files of non-JS stacks → fix; every command in generated files runs or is `TODO: confirm`; every path exists.
- Ponytail = Yes (project): `.claude/skills/ponytail/SKILL.md` exists · plugin: status "pending" + 2 commands
  printed · precedence line present in `code-guidelines/core-skills/SKILL.md` and `CLAUDE.md`. Ponytail = No: nothing
  created or reported.
- Backend: `testing.md` has the §5b rules + the recorded layout; the runner config matches that layout (Node reference: `testMatch` covers `**/__tests__/**`); list tests outside the layout to migrate.
- Print: the **Decision summary** (§3, final values) · table file | lines | ~tokens (incl. `CLAUDE.md`: created / merged / skipped) · stack(s) + profile (detailed / generic fallback + its `TODO: confirm` slots) · linter · test runner · DB(s) + C-sections kept ·
  complexity limits used (value + source) · ticket / branch patterns (or "off") · API template (created / skipped) · error template (created) ·
  git hooks (yes: tool + hooks + packages added / no: skipped) · base branch (+ "change in
  `.claude/review-config.json` or pass `--base`") · skill folders: `core-skills` (rewritten) · `project-specific` (created / kept) ·
  `project-code-review` (created / kept) · `git config user.name` (set / empty) · experience (answer → level) ·
  core-skills lock (read-only + `.lock`; pre-commit check yes / no) ·
  Ponytail (project / plugin pending / already installed / skipped / failed) · deviations from this spec ·
  issues found (e.g. a secret file tracked).
- Next steps: `/review-code`, `/review-code full <base>`, `/review-code security` (focused), `/review-code --fix-all` (after a review), `/feature-docs <feature>`.
