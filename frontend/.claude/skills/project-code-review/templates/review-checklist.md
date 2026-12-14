# Review checklist

Each check: fixed rule ID + fixed severity. Guideline text lives in `../../code-guidelines/core-skills/templates/<file>`; IDs never change or get reused. Only lines changed in the reviewed range produce findings. `PRJ-<n>` rules come from `../../code-guidelines/project-specific/` with their own severity.

## Security (`security-checklist.md`, frontend-only: sections A, B, D; no section C)

| ID         | Check (checklist item, in order)                                                                                                                | Sev      |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| SEC-A1     | URL / path / hash params validated (type, length, allowed values)                                                                               | P2       |
| SEC-A2     | No param value into raw HTML, `document.write`, `eval`                                                                                          | P1       |
| SEC-A3     | Redirect params checked against an internal-path allowlist                                                                                      | P2       |
| SEC-A4     | No secrets, tokens, PII in query strings                                                                                                        | P2       |
| SEC-A5     | UI route guards not treated as authorization                                                                                                    | P3       |
| SEC-A6     | Raw HTML only through a sanitizer                                                                                                               | P1       |
| SEC-A7     | User URLs in `href` / `src` block `javascript:` / `data:`                                                                                       | P2       |
| SEC-A8     | `target="_blank"` has `rel="noopener noreferrer"`                                                                                               | P3       |
| SEC-A9     | Client validation mirrors the server, not replaces it                                                                                           | P3       |
| SEC-A10    | File inputs restrict type and size                                                                                                              | P3       |
| SEC-A11    | No secrets in code or `VITE_*` env                                                                                                              | P1       |
| SEC-A12    | Auth tokens in httpOnly cookies, not web storage                                                                                                | P2       |
| SEC-A13    | Tokens / sensitive state cleared on logout                                                                                                      | P3       |
| SEC-A14    | State-changing requests CSRF-protected (SameSite / token)                                                                                       | P2       |
| SEC-A15    | Third-party scripts pinned + SRI                                                                                                                | P3       |
| SEC-A16    | CSP without `unsafe-inline` / `unsafe-eval`                                                                                                     | P3       |
| SEC-A17    | No sensitive data in the browser console                                                                                                        | P2       |
| SEC-B1…B15 | Section B items in order (B1 P2, B2 P3, B3–B7 P1, B8–B9 P2, B10 P3, B11–B12 P2, B13–B14 P1, B15 P3); only if backend code is added to this repo | per item |

## Errors (`error-handling.md`)

| ID    | Check                                                                                                    | Sev |
| ----- | -------------------------------------------------------------------------------------------------------- | --- |
| ERR-1 | Swallowed error (empty catch, or logged and dropped)                                                     | P2  |
| ERR-2 | Unhandled async (un-awaited promise, no catch / `toastError`)                                            | P2  |
| ERR-3 | Secrets / PII in console, toast or error text (never-log list)                                           | P2  |
| ERR-4 | Throws `ApiError` / `UploadError`, not a string / bare `Error`                                           | P3  |
| ERR-5 | Errors go through `ErrorBoundary` / `parseError` / `applyFieldErrors` / `toastError` / `DataTable error` | P3  |
| ERR-6 | Expected errors show the server message by `code`; unexpected show `errorMessages.generic`               | P3  |
| ERR-7 | No `console.*` logging in committed code (no UI logger)                                                  | P4  |
| ERR-8 | Render-crash boundary present, no raw error text / stack in production                                   | P3  |

## Correctness (`react-standards.md`)

| ID    | Check                                                                                              | Sev |
| ----- | -------------------------------------------------------------------------------------------------- | --- |
| COR-1 | Behaviour matches the feature doc / request; no logic bug                                          | P2  |
| COR-2 | Hook rules: no derived state via `useEffect` + `setState`, deps complete or disabled with a reason | P2  |
| COR-3 | No business calculation (price, total, rate) in the UI; missing endpoint raised                    | P2  |

## Standards (`project-rules.md`, `react-standards.md`, `ui-builder.md`)

| ID     | Check                                                                                                | Sev |
| ------ | ---------------------------------------------------------------------------------------------------- | --- |
| STD-1  | Page in `modules/<m>/pages/` + one-line re-export in `app/routes/`                                   | P3  |
| STD-2  | No cross-module import; shared code in `app/shared/`                                                 | P3  |
| STD-3  | Route exports `handle: { breadcrumb }` + `meta()` with `pageTitle()`                                 | P3  |
| STD-4  | List page / sort / search / filters in URL (`useTableState`)                                         | P3  |
| STD-5  | Lists use `DataTable` + module `hooks/use-column.tsx`; status labels / tones from `status.ts`        | P3  |
| STD-6  | `import.meta.env` read only in `app/shared/lib/`                                                     | P3  |
| STD-7  | Formatting via `shared/lib/format.ts`; locale / currency / time zone from `APP`                      | P3  |
| STD-8  | Naming: kebab-case files, PascalCase components, `useXxx` hooks                                      | P4  |
| STD-9  | No em dash (U+2014) in changed lines                                                                 | P4  |
| STD-10 | Forms use `form-fields.tsx` + `validation.ts` presets; no schema library                             | P3  |
| STD-11 | API calls via `clientLoader` / `fetch` + `API_URL` + `credentials: 'include'`, `ApiError` on failure | P3  |
| STD-12 | Theme tokens, no raw colours                                                                         | P4  |
| STD-13 | Import order + `import type`                                                                         | P4  |
| STD-14 | Loading / empty / error state for every request                                                      | P3  |
| STD-15 | Reuse-first: no duplicate of a component listed in `ui-builder.md › Reuse first`                     | P4  |

## Lint (`lint.md`)

| ID     | Check                                                                                              | Sev |
| ------ | -------------------------------------------------------------------------------------------------- | --- |
| LINT-1 | `npx eslint --max-warnings=0 <changed files>` passes (incl. complexity / size limits, unused vars) | P2  |
| LINT-2 | `npm run typecheck` passes                                                                         | P1  |
| LINT-3 | reserved: dead-code / duplication tool (not set up)                                                | –   |
| LINT-4 | `eslint-disable` without a reason, or a disabled limit rule                                        | P3  |
| LINT-5 | `npx prettier --check <changed files>` passes                                                      | P4  |

## Tests (`testing.md`)

| ID    | Check                                                                  | Sev |
| ----- | ---------------------------------------------------------------------- | --- |
| TST-1 | New / changed code has a test                                          | P3  |
| TST-2 | Test sits next to the code as `*.test.ts(x)` under `app/`              | P3  |
| TST-3 | HTTP mocked with MSW `server.use`, no hand-mocked `fetch` / real calls | P3  |
| TST-4 | Names `<module> › <unit>` + `should <result> when <condition>`         | P4  |
| TST-5 | No existing assertion weakened or deleted                              | P2  |
| TST-6 | No `.only` / `.skip` committed                                         | P3  |

## Accessibility (`accessibility.md`)

| ID     | Check                                                                    | Sev |
| ------ | ------------------------------------------------------------------------ | --- |
| A11Y-1 | Controls labelled; errors wired with `aria-invalid` / `aria-describedby` | P2  |
| A11Y-2 | Icon-only buttons / inputs have `aria-label`                             | P2  |
| A11Y-3 | Keyboard reachable: native / Radix elements, no clickable `div`          | P2  |
| A11Y-4 | Decorative icons `aria-hidden`, images have `alt`                        | P3  |
| A11Y-5 | Contrast 4.5:1 (3:1 large / UI); meaning not by colour alone             | P3  |
| A11Y-6 | Loading / async status announced (`aria-busy`, live region)              | P3  |
| A11Y-7 | Motion respects `prefers-reduced-motion`                                 | P3  |
| A11Y-8 | Native element before ARIA                                               | P4  |

## Performance (`project-performance.md`)

| ID     | Check                                                                      | Sev |
| ------ | -------------------------------------------------------------------------- | --- |
| PERF-1 | Page data in `clientLoader`, no fetch-in-effect chains or per-row requests | P3  |
| PERF-2 | Columns at module level / derived props memoised                           | P4  |
| PERF-3 | Heavy libraries imported only where used                                   | P3  |
| PERF-4 | Search input debounced (`useDebounce` / `ListToolbar`)                     | P3  |
| PERF-5 | Lists over 100 rows paged server-side or virtualised                       | P3  |

## Docs and release (`git-release.md`)

| ID    | Check                                                                                   | Sev |
| ----- | --------------------------------------------------------------------------------------- | --- |
| DOC-1 | Behaviour change has its `docs/features/` doc updated (or the user declined)            | P4  |
| DOC-2 | README / CLAUDE.md commands and folder map still true after structural changes          | P4  |
| REL-1 | Commit headers follow Conventional Commits                                              | P3  |
| REL-2 | Commit header matches `ticketPattern` (off while `null`)                                | P3  |
| REL-3 | Branch name matches `branchPattern` `{type}/{slug}` (exempt: development, main, master) | P4  |

## Header comment (`project-rules.md › Header comment`)

| ID    | Check                                                | Sev |
| ----- | ---------------------------------------------------- | --- |
| CMT-1 | Header or tag missing on new / updated exported unit | P4  |
| CMT-2 | `@author` or `@since` overwritten / filled           | P3  |
| CMT-3 | `@maintainer` / `@updated` not updated               | P4  |
