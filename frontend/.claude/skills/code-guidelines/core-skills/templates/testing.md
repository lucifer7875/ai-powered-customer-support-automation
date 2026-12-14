# Testing

## Commands
| Purpose | Command |
| --- | --- |
| all tests | `npm test` (`vitest run --passWithNoTests`) |
| one file | `npx vitest run <file>` |
| watch | `npx vitest <file>` |
Baseline 2026-12-14: 10 files, 59 tests, all passing. Coverage target: `TODO: confirm` (no coverage config).

## Setup (`vitest.config.ts`, `vitest.setup.ts`)
- jsdom, `globals: true`, `testTimeout: 15_000`, `include: ['app/**/*.{test,spec}.{ts,tsx}']`.
- `vitest.setup.ts` starts the MSW `server` with `onUnhandledFrame: 'error'`, resets handlers and runs `cleanup` after each test, and polyfills `matchMedia`, `ResizeObserver`, pointer capture, `scrollIntoView`, `URL.createObjectURL`.

## Location and naming
- Put tests next to the code as `<file>.test.ts(x)` under `app/`; files elsewhere never run.
  ✅ `app/shared/lib/errors.ts` + `app/shared/lib/errors.test.ts`
  ❌ `tests/errors.test.ts` or `app/__tests__/errors.test.ts`
- Name groups `<module or folder> › <unit>` and tests `should <result> when <condition>`; Arrange-Act-Assert.
  ✅ `describe('errors › parseError', () => {` + `it('should report a failed fetch as a network error', () => {`
  ❌ `describe('test', () => { it('works', ...) })`
- Route files are ignored by `flatRoutes` when named `*.test.*` (`app/routes.ts`), so route tests can sit in `app/routes/`.
  ✅ `app/routes/_admin.test.tsx`

## Rendering
- Render routes with `renderRoutes(routes, initialEntry)` from `app/shared/test/render.tsx` (memory router + `TooltipProvider`); use its `user` for interactions.
  ✅ `return renderRoutes([{ path: '/', Component: ShellWithUrl, children: [...] }], entry);`
  ❌ `render(<Dashboard />)` with no router (hooks like `useSearchParams` throw)
- Query by role / label / text, the way users find things; `data-testid` only for non-visible output.
  ✅ `await screen.findByRole('heading', { name: 'Dashboard' })`
  ❌ `container.querySelector('.text-2xl')`

## Mocking
- Mock HTTP with MSW per test via `server.use(...)`; never call a real API, never mock `fetch` by hand.
  ✅ `server.use(http.get('*/api/v1/users', () => HttpResponse.json({ items: [], total: 0 })))`
  ❌ `vi.spyOn(globalThis, 'fetch').mockResolvedValue(...)`
- An unhandled request fails the test (`onUnhandledFrame: 'error'`); add a handler instead of loosening it.

## Must test (new or changed code)
| Code | Test covers |
| --- | --- |
| page in `modules/<m>/pages/` | renders data, empty state, error state + retry, URL params drive the request |
| list page | page / sort / search update the URL (`useTableState`), page resets to 1 on search |
| form | required + max-length messages, `showFirstError` order, server `fieldErrors` mapped via `applyFieldErrors`, `FormAlert` for other errors |
| `shared/lib/*` helper | every branch (`errors.test.ts`, `format.test.ts`, `validation.test.ts`, `image.test.ts`) |
| `shared/components/*` | a11y wiring (label, `aria-invalid`), interactions (`form-fields.test.tsx`, `data-table.test.tsx`, `file-upload.test.tsx`) |
| URL-param parsing | invalid values fall back (`use-dashboard-range.ts` `ISO_DAY`, `use-table-state.ts` `SORT_FIELD`) |
| route wiring | breadcrumb, nav active state (`_admin.test.tsx`) |

## Rules
- Every new / changed exported unit gets or updates a test in the same change.
- Never delete or weaken an existing assertion to make a test pass; never commit `.only` / `.skip`.
  ✅ adding `it('should ...')` for a new branch
  ❌ changing `toHaveTextContent('Revenue')` to `toBeTruthy()`
