# Lint, format, type-check

## Tools
| Tool | Config | Notes |
| --- | --- | --- |
| ESLint 10 (flat) | `eslint.config.js` | `js.configs.recommended`, `tseslint.configs.recommended`, `reactHooks.configs.flat.recommended`; ignores `build`, `.react-router`, `node_modules`, `coverage` |
| Prettier 3 | `.prettierrc`, `.prettierignore` | `semi: true`, `singleQuote: true`, `printWidth: 100`, `trailingComma: "all"` |
| TypeScript 6 | `tsconfig.json` | `strict`, `verbatimModuleSyntax`, `noEmit`, alias `~/*` |

## Commands
| Purpose | Command |
| --- | --- |
| lint changed files (gate) | `npx eslint --max-warnings=0 <files>` |
| lint fix | `npx eslint --fix <files>` |
| lint all | `npm run lint` |
| format check / write | `npx prettier --check <files>` / `npx prettier --write <files>` |
| type-check | `npm run typecheck` (`react-router typegen && tsc`) |

- Run lint on changed files only and keep the first 60 lines: `npx eslint --max-warnings=0 <files> | head -60`.
- Zero errors and zero new warnings on changed files; lint-staged enforces `--max-warnings=0` on commit.
  ✅ `✖ 0 problems` for the touched files
  ❌ committing a file that adds a `max-lines-per-function` warning

## Limits (ESLint, `warn`, files `app/**/*.{ts,tsx}`, excluding `app/shared/components/ui/**`)
| Limit | Rule | Value | Source |
| --- | --- | --- | --- |
| cyclomatic complexity | `complexity` | 10 | `user` → `eslint.config.js` |
| nesting depth | `max-depth` | 4 | `user` → `eslint.config.js` |
| parameters | `max-params` | 4 | `user` → `eslint.config.js` |
| function length | `max-lines-per-function` | 80 (skip blank + comments) | `user` → `eslint.config.js` |
| file size | `max-lines` | 300 (skip blank + comments) | `user` → `eslint.config.js` |
| unused code | `@typescript-eslint/no-unused-vars` | error (recommended preset) | `eslint.config.js` |
- A limit warning on a changed line is a lint gate failure; split the function / file.
  ✅ `function Shell({ id, label, ... })` extracted from the field components in `form-fields.tsx`
  ❌ adding 30 lines to `ImageCropDialog` (already 142 lines)

## Baseline (2026-12-14, `npx eslint .`)
0 errors, 8 warnings, all pre-existing (not findings unless the change touches those lines):
| File | Warning |
| --- | --- |
| `app/modules/dashboard/components/trend-chart.tsx:37` | `TrendChart` 87 lines |
| `app/shared/components/file-upload.tsx:21` | `FileUpload` 91 lines, complexity 12 |
| `app/shared/components/form-fields.tsx` | file 498 lines; `TagsField` 82 lines |
| `app/shared/components/image-crop-dialog.tsx:21` | `ImageCropDialog` 142 lines, complexity 17 |
| `app/shared/hooks/use-image-upload.tsx:14` | `useImageUpload` 85 lines |
Type-check baseline: clean.

## Disables
- Disable one rule on one line with the reason on the line above or after `--`.
  ✅ `// Only push settled typing; ...` then `// eslint-disable-next-line react-hooks/exhaustive-deps` (`list-toolbar.tsx`)
  ❌ `/* eslint-disable */` at the top of a file
- Never disable `complexity` / `max-*` limits; refactor instead.
