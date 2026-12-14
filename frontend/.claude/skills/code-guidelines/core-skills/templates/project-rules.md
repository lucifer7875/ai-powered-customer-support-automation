# Project rules

## Folder map
| Path | Holds | New code goes here when |
| --- | --- | --- |
| `app/routes/` | one-line route re-exports (`flatRoutes`, `*.test.*` ignored) | adding a URL |
| `app/routes/_admin.tsx` | app shell (sidebar, breadcrumb, page fade) | changing the shell |
| `app/modules/<m>/pages/` | screens exporting `default`, `handle`, `meta`, `clientLoader` | adding a screen |
| `app/modules/<m>/components/` | components used by one module | only this module uses it |
| `app/modules/<m>/hooks/` | module hooks; list columns in `hooks/use-column.tsx` | module state / columns |
| `app/modules/<m>/constants.ts` | module types + constants | module enums, presets |
| `app/shared/components/ui/` | shadcn primitives (generated) | `npx shadcn@latest add <c>` only |
| `app/shared/components/` | app components (`DataTable`, `EntitySheet`, `form-fields`) | a second module needs it |
| `app/shared/{hooks,lib,constants}/` | hooks, helpers + env access, app constants | shared logic |
| `app/shared/test/` | MSW `server`, `renderRoutes` | test helpers |
| `modules/auth/` | empty `.gitkeep` placeholders | adding sign-in |

## Naming
| Thing | Style | Example |
| --- | --- | --- |
| file | kebab-case | `list-toolbar.tsx` |
| component | PascalCase | `ListToolbar` |
| hook | `useXxx` in `use-xxx.ts(x)` | `useTableState` in `use-table-state.ts` |
| constant map | UPPER_SNAKE | `RECORD_STATUS_LABEL`, `NAV_ITEMS` |
| route file | flat-route name | `_admin._index.tsx`, `_admin.users.$id.tsx` |
| test | `<file>.test.ts(x)` next to the code | `errors.test.ts` |

## Imports
- Order: external packages, blank line, `~/` alias imports, blank line, relative imports, then CSS.
- Use `~/` across folders and relative paths inside one module; never import another module.
  ✅ `import { PageHeader } from '~/shared/components/page-header';` then `import { KpiCards } from '../components/kpi-cards';`
  ❌ `import { KpiCards } from '~/modules/dashboard/components/kpi-cards';` from `modules/users/`

## Banned patterns
| ❌ Banned | ✅ Use instead |
| --- | --- |
| em dash U+2014 in code, comments, copy, docs, commits | hyphen, comma, colon or two sentences |
| `import.meta.env.VITE_*` outside `app/shared/lib/` | `import { API_URL } from '~/shared/lib/upload';` |
| `if (error.message.includes('taken'))` | `if (parseError(error).code === 'CONFLICT')` |
| `toLocaleString('en-US')`, hard-coded `'USD'` / time zone | `formatCurrency`, `formatNumber`, `formatDateTime` from `shared/lib/format.ts` (`APP` settings) |
| raw colours `bg-blue-600`, `#155DFC` | tokens `bg-primary`, `text-muted-foreground`, `bg-chart-2` |
| inline status text `'Active'` | `RECORD_STATUS_LABEL[row.status]` + `StatusBadge` tone |
| `console.log` | remove it; user feedback via `toast` / `toastError` |
| tokens in `localStorage` / `sessionStorage` | httpOnly cookies + `credentials: 'include'` |
| client-side price / total / rate maths | value from the server; missing endpoint: stop and raise it |
| repeated validation / error strings | `validationMessages`, `errorMessages` in `shared/constants/messages.ts` |

## API client
- No API client library: route `clientLoader` + `fetch`. Base URL = `API_URL` from `app/shared/lib/upload.ts` (`VITE_API_URL`, else same origin).
- Auth = cookies only: pass `credentials: 'include'` (XHR: `xhr.withCredentials = true`); never an `Authorization` header built from JS-stored tokens.
- Error mapping: non-2xx → `throw new ApiError(body.message ?? res.statusText, body.code, body.fieldErrors)`.
  ✅ `if (!res.ok) throw new ApiError(body.message ?? res.statusText, body.code, body.fieldErrors);`
  ❌ `if (!res.ok) return [];`
- Uploads use `uploadFile(file, purpose, onProgress)`; file URLs use `fileSrc(url)`.
- Expected server shapes: list `{ items, total }`, error `{ message, code, fieldErrors, requestId }` (README › Integrate your API).

## Header comment
- When: Claude creates, enhances or updates functionality (incl. bug fixes). Not for refactor / formatting / typo / lint-only / comment-only changes, tests, config, generated `ui/` primitives.
- Where: above each exported unit (component, page, hook, exported function). No header on private helpers. An existing `/** ... */` comment gets the tags added inside it; never a second block.
- Author: run `git config user.name` before the change; empty: stop and ask, never guess.
- Tags in this order, dates `YYYY-MM-DD`:
  | Case | @author | @maintainer | @since | @updated | @description |
  | --- | --- | --- | --- | --- | --- |
  | New functionality | git user | git user | today | today | what it does |
  | Update, header exists | keep | git user | keep | today | update only if behaviour changed |
  | Update, `@author` blank | keep blank | git user | keep | today | update only if behaviour changed |
  | Update, no header yet | blank | git user | blank | today | what it does now |
- Syntax (existing JSDoc style, `/** ... */` with ` * @tag value`):
  ✅ `/**` · ` * @author <git user.name>` · ` * @maintainer <git user.name>` · ` * @since 2026-12-10` · ` * @updated 2026-12-10` · ` * @description Empty data view: reason + optional next action.` · ` */`
  ❌ `/** Empty data view */` above a new exported component (tags missing), or `@author` replaced on an update
