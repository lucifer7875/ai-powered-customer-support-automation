# CLAUDE.md

## Project

- Admin SPA for the support automation POC (React Router + Vite starter). **Frontend only**; talks to
  the auth-service and ticket-service through the Vite `/api` proxy. Login screens under `_auth`, the
  signed-in shell under `_admin` (landing page `/dashboard`).
- README.md explains architecture, folder map, how to add routes / modules / API calls and theming.

## Tech stack

| Concern   | Choice                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Framework | React 19 · React Router 8.5.1 framework mode, `ssr: false` · Vite 8 · Node 24 (≥ 22.22), ESM             |
| Language  | TypeScript 6, `strict`, `verbatimModuleSyntax`, alias `~/*` → `app/*`                                    |
| UI        | Tailwind CSS v4 + shadcn/ui (`radix-nova`, Radix) · lucide-react · react-data-table-component · Recharts |
| Forms     | React Hook Form `rules` (no Zod) + presets in `app/shared/lib/validation.ts`                             |
| Tests     | Vitest 5 + React Testing Library + MSW 3 (jsdom)                                                         |
| Quality   | ESLint 10 (flat) · Prettier 3 · Husky + lint-staged + commitlint + secretlint                            |

## Experience

- 0–3 years → Junior: simple, explicit code · small single-purpose functions · no clever one-liners, metaprogramming
  or patterns the project does not already use · a short "why" comment on non-obvious lines · explain each change
  step by step.

## Commands

| Purpose       | Command                                                                             |
| ------------- | ----------------------------------------------------------------------------------- |
| install       | `npm install` (also installs Husky hooks)                                           |
| dev           | `npm run dev`                                                                       |
| build / serve | `npm run build` / `npm start`                                                       |
| lint / fix    | `npm run lint` · `npx eslint --max-warnings=0 <files>` / `npx eslint --fix <files>` |
| format        | `npm run format` · check `npx prettier --check <files>`                             |
| type-check    | `npm run typecheck` (react-router typegen + tsc)                                    |
| test          | `npm test` · one file `npx vitest run <file>`                                       |
| audit         | `npm audit --audit-level=high`                                                      |

## Folder map

```
app/root.tsx · app/routes.ts (flatRoutes) · app/routes/ (route files) · app/styles/app.css
app/modules/<module>/{pages/,components/,hooks/use-column.tsx,constants.ts}
# modules/auth/ = login, forgot / reset / change password (session helpers in shared/lib/auth.ts)
app/shared/{components/ui/,components/,lib/,hooks/,constants/,test/}
```

New screen → `modules/<m>/pages/` + a one-line re-export file in `app/routes/` (file-based routing, flat-route names)

- nav in `shared/constants/nav.ts`, route `handle` type in `shared/constants/route-handle.ts`.

## Conventions

- No em dash (U+2014) anywhere in the repo: code, comments, UI copy, docs, commits. Use a hyphen `-`, comma, colon, parentheses or two sentences instead.
- Modules expose only `pages/`, re-exported from `app/routes/`; no cross-module imports. Shared code goes to `app/shared/`.
- API calls: route `clientLoader` / `apiGet|Post|Put|Delete` (`shared/lib/api.ts`, cookies + one refresh-and-retry on 401); throw `ApiError` and show errors via `parseError` / `applyFieldErrors` / `toastError` (`shared/lib/errors.ts`).
- Rights: page right in `handle.permission`, buttons / nav via `useAuth().can(...)`. UI checks are UX only; the backend enforces (401 / 403).
- No business calculations in the UI (prices, totals, rates): display server values.
- Every route has `handle: { breadcrumb }`; list page/sort/filters live in URL search params.
- Lists: shared `DataTable` + module `use-column` hook; status labels / tones via `shared/constants/status.ts`.
- App name, paths, locale, currency, time zone: `shared/constants/app.ts`. Formatting via `shared/lib/format.ts`.
- Files kebab-case, components PascalCase, hooks `useXxx`; Prettier: semicolons, single quotes, width 100.

## Env & secrets

- `.env` (gitignored) from `.env.example`: `VITE_API_URL` (keep empty to use the dev proxy), `AUTH_API_PROXY`, `TICKET_API_PROXY`; public values only, never secrets.
- Read `import.meta.env.VITE_*` only in `app/shared/lib/`. Never commit `.env`; Claude is denied reading it.
- Auth: httpOnly cookies only (`credentials: 'include'`); never store tokens in JS. Redirect params go through `safeRedirectPath`.

## Database

- None: frontend only. DB security lives in the backend repo.

## Testing

- Tests next to the code as `*.test.ts(x)` under `app/` (only those run); HTTP mocked with MSW
  (`app/shared/test/server.ts`), routes rendered with `renderRoutes` (`app/shared/test/render.tsx`).

## Git

- Git root = parent folder (`frontend/` + `backend/`). Base branch `main`. Conventional Commits (commitlint).
  Branch per change, named `{type}/{slug}` (feat, fix, chore, docs, refactor, test); no ticket check.
- Husky (`prepare`: `cd .. && husky frontend/.husky`): pre-commit (`.env` block, branch name, core-skills lock,
  secretlint, ESLint, Prettier) · commit-msg (commitlint) · pre-push (blocks main/master; typecheck, test, audit
  high when `frontend/` changed). Each hook also runs the backend `pre-commit` framework. Config: `.claude/review-config.json`.

## Skills

| Skill                              | Use                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `code-guidelines/core-skills`      | when writing code (generated + locked, rewritten by `/setup-project-context`) |
| `code-guidelines/project-specific` | project lead's rules; win on conflict                                         |
| `project-code-review`              | when reviewing                                                                |
| `ponytail`                         | reuse before writing new code                                                 |

## Slash commands

- `/review-code`: review vs `main`; focus `/review-code <area> [target]`; MR/PR number asks for a
  description (requirement coverage); fix mode `--fix-all` / `--fix <IDs>`.
- `/feature-docs <feature>`: create / update `docs/features/<feature>.md`.
- `/setup-project-context`: regenerate this toolkit.

## Docs

- `docs/README.md` = index of all docs · feature docs `docs/features/` · review reports `docs/code-review/`
  (register `open-issues.md`).
- Docs first: read `docs/README.md` + the feature doc before a change; after new / enhanced functionality ask
  whether to run `/feature-docs <feature>`.

## Rules for Claude

- Read `docs/README.md` + the feature doc before changing code.
- Before coding read `.claude/skills/code-guidelines/core-skills/SKILL.md`, then
  `.claude/skills/code-guidelines/project-specific/SKILL.md`.
- Header comment on new / updated functionality (`git config user.name`; `project-rules.md › Header comment`).
- Write code for the Experience level above; it never relaxes security, validation, tests, lint, header
  comments or project rules.
- Never edit `core-skills/` (generated + locked); project rules go in `code-guidelines/project-specific/`.
- Run the security checklist (`core-skills/templates/security-checklist.md`) on every change.
- Read README.md before structural changes; follow the module / shared split above.
- After changes run lint + type-check on changed files; fix errors, no new warnings.
- Never commit, never use `--no-verify`.
- Keep input validation, loading / empty / error states, accessibility and tests.
- Missing server endpoint → stop and raise it; don't invent client-side business rules.
- Ponytail decides HOW MUCH code. It never removes: input validation, authz, security-checklist items, loading/empty/error states, accessibility, required tests (§5b), lint/type-check. Conflict → project rules win.
