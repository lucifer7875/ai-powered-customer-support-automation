---
description: Create or update the feature doc in docs/features/ for a feature, paths, MR/PR or branch, and keep docs/README.md current.
argument-hint: '[feature | paths | MR-number | branch] [--new | --enhance] [--base branch]'
---

Arguments: $ARGUMENTS

## Source

- Base and modes: same as `/review-code` (`.claude/commands/review-code.md › Setup / Modes`), base from `.claude/review-config.json` (`main`).
- The "why": `git log` messages of the range / the MR/PR description.
- Feature name → grep the code: `app/modules/<feature>/`, its route files in `app/routes/`, `NAV_ITEMS` entry, constants, shared components it uses.
- Several features match → ask which one (AskUserQuestion).

## Mode

- `docs/features/<feature>.md` exists → ENHANCE, else NEW; `--new` / `--enhance` override.
- NEW: write `docs/features/<feature>.md` with `Updated: <YYYY-MM-DD>`, then Overview, Why, How it works (mermaid when 3+ parts interact), Usage, Configuration, API / Interfaces, Files, Security, Testing, Limitations, Changelog. Drop empty sections.
- ENHANCE: edit only the affected sections, remove outdated text, add `## Migration` for breaking changes (URL params, props, route paths, expected API shape), bump `Updated:`, add a Changelog line.

## Rules

- Only facts from the code; unknown → `TODO:`. No secrets: env vars by name only (`VITE_API_URL`).
- ≤120 lines per doc; split into `docs/features/<feature>-<part>.md` and link them.
- No em dash (U+2014); use hyphens, commas or colons.
- Update the **Features** table in `docs/README.md` (Feature · Doc · Updated · Summary); create `docs/README.md` from the project template if missing. No separate index in `docs/features/`.
- Docs live only in `docs/features/`; never in `.claude/` or `app/`.
- Token budget: whole run < 100k tokens; `git diff --stat` first, read only needed ranges, never a file twice.
- Don't commit; suggest `docs(<feature>): add` or `docs(<feature>): update`.

## Examples

```
/feature-docs dashboard                        # app/modules/dashboard (KPIs, trend chart, range picker)
/feature-docs data-table                       # app/shared/components/data-table.tsx + use-table-state
/feature-docs app/shared/components/file-upload.tsx app/shared/lib/upload.ts
/feature-docs errors --enhance                 # app/shared/lib/errors.ts
/feature-docs 42                               # from MR/PR 42
```
