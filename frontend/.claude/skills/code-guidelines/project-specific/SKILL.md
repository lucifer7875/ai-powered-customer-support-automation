---
name: project-specific
description: react-router-vite-library rules added by the project lead. Use together with core-skills when writing, fixing or reviewing code, and for UI/UX design decisions (UI/UX Pro Max, configured for this stack).
---

# Project-specific rules

/create-skill never edits this folder. The project lead owns it.

Rules here win over ../core-skills on conflict, but never weaken security, validation, tests or lint.

## Rule format

`PRJ-<n>` · rule (one checkable sentence) · severity P1-P4 · ✅/❌ example from this repo.
A rule counts in `/review-code` only when it has a `PRJ-<n>` ID and a severity.

## Task to template

| Task                                                                                  | Template                                                                                   |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| new page / screen layout, visual direction, dashboard design                          | `templates/ui-ux-pro-max/` via [UI/UX Pro Max](#uiux-pro-max) (after core `ui-builder.md`) |
| UX of a form, table, dialog, nav, loading / empty / error state                       | UI/UX Pro Max `--domain ux` + `--stack shadcn` / `--stack react`                           |
| chart choice for the dashboard                                                        | UI/UX Pro Max `--domain chart`, built with Recharts                                        |
| UI review / pre-delivery check                                                        | `templates/ui-ux-pro-max/references/quick-reference.md` §1-§3                              |
| API call, `clientLoader` / `clientAction`, API types, MSW mock, error `code` handling | `templates/api-contract.md`                                                                |
| AI run progress, polling, step tracker, "Retry AI"                                    | `templates/live-updates.md` + `templates/api-contract.md`                                  |
| new dependency, icon, font, UI component                                              | [Rules](#rules) PRJ-1 to PRJ-3                                                             |

## UI/UX Pro Max

Vendored copy of [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) v2.15.0 in
`templates/ui-ux-pro-max/` (see `SOURCE.md`). Python 3 stdlib only, offline. Do not edit files in that folder.
Its results are recommendations: this file, core-skills and the code in this repo win on every conflict.

**Run from `frontend/`:**

```bash
UIUX=.claude/skills/code-guidelines/project-specific/templates/ui-ux-pro-max/scripts/search.py
python3 $UIUX "<2-5 words>" --domain ux -n 3
```

**Our packages mapped to the tool**

| Our package (package.json)           | Query with                    | Notes                                                            |
| ------------------------------------ | ----------------------------- | ---------------------------------------------------------------- |
| `react` 19                           | `--stack react`               | rendering, state, error boundaries                               |
| `react-router` 8 (SPA, `ssr: false`) | `--stack react`               | ignore `nextjs` / SSR / RSC advice                               |
| `shadcn` + `radix-ui` (`radix-nova`) | `--stack shadcn`              | components in `app/shared/components/ui/`                        |
| `tailwindcss` v4                     | `--stack html-tailwind`       | v4 `@theme` tokens in `app/styles/app.css`, no `tailwind.config` |
| `react-hook-form` (`rules`, no Zod)  | `--domain ux` (forms)         | ignore Zod / schema-resolver advice                              |
| `react-data-table-component`         | `--domain ux` (tables)        | ignore TanStack Table advice: use shared `DataTable`             |
| `recharts`                           | `--domain chart`              | build via `ui/chart.tsx`, colours `--chart-1…5`                  |
| `lucide-react`                       | `--domain icons` (rules only) | map Phosphor / Heroicons names to the Lucide equivalent          |
| `sonner`                             | `--domain ux` (feedback)      | toasts via `toastError` in `shared/lib/errors.ts`                |
| `tw-animate-css`                     | `--domain ux` (animation)     | no GSAP installed: skip `--domain gsap` and `--motion`           |

**Which mode to use**

| Need                                    | Command                                                                                  |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| new page layout pattern (once per page) | `python3 $UIUX "support ticket admin dashboard" --design-system --density 8 -f markdown` |
| one UX concern                          | `python3 $UIUX "inline validation error near field" --domain ux -n 3`                    |
| component implementation                | `python3 $UIUX "dialog form focus" --stack shadcn -n 3`                                  |
| chart type                              | `python3 $UIUX "category comparison bar" --domain chart -n 2`                            |

**Take from the output:** layout pattern and sections, density and spacing, UX / accessibility rules,
chart type and a11y fallback, anti-patterns, the pre-delivery checklist.

**Never take from the output (project wins):**

- Colours, hex values, `--color-*` tokens, style name (for example "Dark Mode (OLED)"): keep the `oklch` tokens in
  `app/styles/app.css` and light + `.dark` support.
- Fonts or Google Fonts `@import` / CDN links: keep Geist (`@fontsource-variable/geist`).
- Icon libraries (`@phosphor-icons/react`, `@heroicons/react`): use `lucide-react` only.
- New dependencies (TanStack Table, GSAP, Zod, Framer Motion...): none without asking; apply `ponytail` first.
- Landing / marketing patterns (`--domain landing`), native app rules (`--domain web`, React Native, Flutter...).

**Workflow for a new screen** (for example `/tickets/:id`)

1. Read core `templates/ui-builder.md` + `templates/accessibility.md` and the "Reuse first" table.
2. `--design-system ... --density 8` once for the layout pattern; take only the items listed above.
3. One `--domain ux` query per concern (form errors, live region, confirm dialog...), then `--stack shadcn`.
4. Build with existing shared components and tokens.
5. Before delivery: walk `references/quick-reference.md` §1-§3 (accessibility, touch, performance).

**Limits**

- Keep queries generic (product type + UI terms); never put customer data, ticket text or secrets in a query.
- `--persist` / `--preview` / `--output-dir` write files: use only when the user asks, with
  `--output-dir docs/design-system`; never `--force` without the user's OK.
- Read the vendored `SKILL.md` or `references/*.md` only for the section a task needs (token budget).
- No result after one narrower retry: say so and fall back to core `ui-builder.md`; never invent a match.

## Rules

UI/UX Pro Max (and any other generator) suggests libraries and assets this project does not use. These rules hold.

PRJ-1 · Import icons only from `lucide-react`; no other icon package and no hand-written SVG icon set. · P3
✅ `import { LayoutDashboard, type LucideIcon } from 'lucide-react';` (app/shared/constants/nav.ts)
❌ `import { List } from '@phosphor-icons/react';`

PRJ-2 · Load fonts only from the installed `@fontsource-variable/geist` (`app/styles/app.css`); no font CDN `<link>` / `@import` and no new font family. · P3
✅ `@import '@fontsource-variable/geist';` (app/styles/app.css)
❌ `@import url('https://fonts.googleapis.com/css2?family=Fira+Sans');`

PRJ-3 · Add no new UI package (components, table, chart, icons, animation, fonts, styling) to `package.json` without the project lead's OK; build with `app/shared/components/` and the installed packages. · P3
✅ `import ReactDataTable, { type TableColumn } from 'react-data-table-component';` (app/shared/components/data-table.tsx, reused as `DataTable`)
❌ `npm install @tanstack/react-table` for the ticket list
