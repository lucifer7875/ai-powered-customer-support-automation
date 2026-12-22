# SupportDesk frontend

Admin SPA for the AI customer support automation POC, built on the React Router + Vite starter:
React 19, React Router 8 **framework mode** (SPA, `ssr: false`), Vite 8, TypeScript, Tailwind CSS
v4 + shadcn/ui, React Hook Form, Vitest + MSW.

Opening the app sends you to `/login` when there is no session. After login you land on the
dashboard (`/dashboard`, real numbers from `GET /api/analytics/summary`); the sidebar and buttons
show only what your role's rights allow. Login, forgot / reset / change password live in
`modules/auth`; the session is two httpOnly cookies set by the auth service.

## Contents

- [Screens](#screens)
- [Architecture](#architecture)
- [Folder structure](#folder-structure)
- [Reusable modules](#reusable-modules)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Commands](#commands)
- [Add a component](#add-a-component)
- [Add a route or module](#add-a-route-or-module)
- [Integrate your API](#integrate-your-api)
- [Themes, branding and providers](#themes-branding-and-providers)
- [Conventions](#conventions)
- [Limitations](#limitations)

## Screens

| Path | Screen | Right | Main API calls |
| --- | --- | --- | --- |
| `/login`, `/forgot-password`, `/reset-password` | Sign in and password reset | none | `POST /api/auth/login`, `/forgot-password`, `/reset-password` |
| `/dashboard` | KPI cards and charts for a date range | `dashboard.view` | `GET /api/analytics/summary` |
| `/tickets` | Ticket list with search, filters, sort and paging | `tickets.view` | `GET /api/tickets` |
| `/tickets/new` | Create a ticket (starts the AI run) | `tickets.create` | `POST /api/tickets` |
| `/tickets/:id` | Detail: live AI steps, classification, sources, draft, approve / edit / reject / resolve, Retry AI | `tickets.view` (+ `tickets.review`) | `GET /api/tickets/{id}`, `GET .../status`, `POST .../approve`, `/reject`, `/resolve`, `/rerun` |
| `/kb` | Knowledge base articles: add, edit, delete (`?article=<id>` opens one) | `kb.view` | `GET/POST/PUT/DELETE /api/kb/articles` |
| `/users` | Users: list, add, edit, delete | `users.view` | `/api/users` |
| `/roles`, `/roles/:id` | Roles and their rights grid | `roles.view` | `/api/roles`, `/api/permissions` |
| `/account/password` | Change your own password | signed in | `POST /api/auth/change-password` |

Feature docs with the details: `docs/features/` (index in `docs/README.md`).

## Architecture

| Concern   | Choice                                                                                       |
| --------- | -------------------------------------------------------------------------------------------- |
| Framework | React 19 · React Router 8.5.1 framework mode, `ssr: false` (SPA) · Vite 8 · Node ≥ 22.22, ESM |
| Language  | TypeScript 6, `strict`, `verbatimModuleSyntax`, alias `~/*` → `app/*`                        |
| UI        | Tailwind CSS v4 + shadcn/ui (`radix-nova`, Radix) · lucide-react · react-data-table-component · Recharts |
| Forms     | React Hook Form `rules` (no schema library) + presets in `app/shared/lib/validation.ts`      |
| Tests     | Vitest 5 + React Testing Library + MSW 3 (jsdom)                                             |
| Quality   | ESLint 10 (flat) · Prettier 3 · Husky + lint-staged + commitlint + secretlint                |

How it fits together:

- **Routing** is file based (`app/routes.ts` → `flatRoutes`). Files in `app/routes/` are thin:
  each one re-exports a page from a module.
- **Layout**: `_admin.tsx` is a pathless layout route, the app shell (collapsible sidebar, topbar
  with breadcrumb and user menu, page fade on navigation). Every `_admin.*` route renders inside
  it. Its `clientLoader` loads the signed-in user (`GET /api/auth/me`) or redirects to `/login`;
  it also makes pages render in the browser only, so the build prerenders the brand splash
  (`HydrateFallback`). `_auth.tsx` is the second layout: the split-screen frame of the login
  screens.
- **Modules** (`app/modules/<module>/`) own one feature: `pages/`, `components/`, `hooks/`
  and `constants.ts`. Modules never import from each
  other; anything shared goes into `app/shared/`.
- **Shared** (`app/shared/`) holds the UI kit, app-level components, hooks, helpers, constants and
  test helpers.
- **Errors**: `root.tsx` has the app `ErrorBoundary` (404 for unknown URLs, details in dev).

## Folder structure

```text
frontend/
├── app/
│   ├── root.tsx                # <html> Layout, providers (Tooltip, Toaster), HydrateFallback, ErrorBoundary
│   ├── routes.ts               # flatRoutes(): every file in app/routes/ is a route
│   ├── routes/
│   │   ├── _admin.tsx          # app shell (sidebar + breadcrumb) + ErrorBoundary inside the shell
│   │   ├── _admin._index.tsx   # "/" → redirect to APP.homePath (/dashboard)
│   │   ├── _admin.tickets._index.tsx · _admin.tickets.new.tsx · _admin.tickets.$id.tsx
│   │   ├── _admin.kb.tsx · _admin.dashboard.tsx · _admin.account.password.tsx
│   │   ├── _admin.users.tsx · _admin.roles._index.tsx · _admin.roles.$id.tsx
│   │   └── _auth.tsx · _auth.login.tsx · _auth.forgot-password.tsx · _auth.reset-password.tsx
│   ├── modules/
│   │   ├── auth/               # login, forgot / reset / change password, split-screen auth layout
│   │   ├── tickets/            # ticket list, create form, detail with live AI steps and review actions
│   │   ├── kb/                 # knowledge base articles: list, add / edit sheet, delete
│   │   ├── dashboard/          # /dashboard: KPI cards, count bar charts, URL-bound range picker
│   │   ├── users/              # /users: list with filters, add / edit sheet, delete
│   │   └── roles/              # /roles: fixed roles, Edit opens the rights grid
│   ├── shared/
│   │   ├── components/ui/      # shadcn primitives (button, dialog, sheet, select, sidebar, chart, …)
│   │   ├── components/         # app components (DataTable, EntitySheet, form fields, FileUpload, …)
│   │   ├── constants/          # app.ts, nav.ts, route-handle.ts, status.ts, messages.ts, image-rules.ts
│   │   ├── hooks/              # use-table-state, use-delete-confirm, use-auth, use-debounce, use-image-upload, use-mobile, use-reduced-motion
│   │   ├── lib/                # api (client, refresh-and-retry), auth (session helpers), list-params, api-types, errors, format, validation, upload, image, utils
│   │   └── test/               # MSW server + renderRoutes helper
│   └── styles/app.css          # Tailwind v4 + theme tokens + motion
├── public/favicon.svg · public/logo.svg   # SupportDesk mark (Teal Harbor)
├── components.json · react-router.config.ts · vite.config.ts · vitest.config.ts · vitest.setup.ts
├── tsconfig.json · eslint.config.js · .prettierrc · commitlint.config.js · .secretlintrc.json
├── .env.example · .husky/ · .claude/settings.json · CLAUDE.md
└── package.json
```

### Session and rights

- **Cookies only.** Login sets `access_token` and `refresh_token` as httpOnly cookies; JS never
  sees a token. Every request sends `credentials: 'include'`.
- **One origin.** `vite.config.ts` proxies `/api/auth`, `/api/users`, `/api/roles` and
  `/api/permissions` to the auth service and every other `/api` path to the ticket service, so the
  cookies are first-party.
- **Refresh.** On a 401, `api.ts` calls `POST /api/auth/refresh` once (shared by parallel
  requests) and retries the request. If that fails, the shell sends you to
  `/login?redirectTo=<page>`; after login you go back (internal paths only, `safeRedirectPath`).
- **Guard.** The `_admin` `clientLoader` loads `GET /api/auth/me`. `useAuth()` gives `user` and
  `can(permission)`. A page's right is `handle.permission`; without it you see "No access".
  Nav items and buttons are hidden by right. These checks are for UX only: the services enforce
  every right (401 / 403).

## Reusable modules

| Area          | Files                                                                         | What you get                                                                                     |
| ------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Configuration | `shared/constants/app.ts`                                                     | App name, title, home path, locale, currency, time zone, year start month, upload size limit     |
| Layout        | `app-sidebar`, `app-breadcrumb`, `page-header`, `status-screen`, `routes/_admin.tsx` | Collapsible sidebar from `NAV_ITEMS`, breadcrumb from route `handle`, page header, 404 screen |
| Lists         | `data-table`, `list-toolbar`, `list-shell`, `empty-state`, `use-table-state`  | Server-paged / sorted table, debounced search, URL-bound page / sort / filters                   |
| Forms         | `form-fields`, `entity-sheet`, `confirm-dialog`, `reveal`, `lib/validation`   | Text, number, textarea, switch, select, tags, checklist, image fields; drawer form; confirm      |
| Errors        | `shared/lib/errors.ts`, `shared/constants/messages.ts`                        | `ApiError`, `parseError`, `applyFieldErrors` (server field errors → form), `toastError`, copy    |
| Uploads       | `file-upload`, `image-crop-dialog`, `use-image-upload`, `lib/upload`, `image` | Image checks (type, size, pixels, ratio), crop, upload with progress                             |
| Passwords     | `password-input`, `password-checklist`, `PASSWORD_RULES`                      | Show / hide input, live strength checklist, matching RHF rule                                    |
| Formatting    | `shared/lib/format.ts`                                                        | Currency, number, percent, relative time, `dd MMM yyyy, hh:mm a` in the app time zone            |
| Status        | `status-badge`, `user-avatar`, `shared/constants/status.ts`                   | Tone-based badges, one label / tone map per enum, image-or-initials avatar                       |
| Dashboard     | `modules/dashboard`                                                           | `DashboardCard`, KPI cards, count bar charts with sr-only tables, URL-bound `RangePicker`        |
| Test helpers  | `shared/test/server.ts`, `shared/test/render.tsx`, `vitest.setup.ts`          | MSW server for HTTP mocks, `renderRoutes` with the app providers, jsdom polyfills                |

## Setup

Requires Node ≥ 22.22 (Node 24 recommended).

The easiest way is the whole stack from the repo root: `docker compose up --build` (see the root
`README.md`); the app is then on http://localhost:5173. To run only the frontend on your machine:

```bash
cd frontend
npm install                 # also installs the Husky hooks (git root is the parent folder)
cp .env.example .env        # keep VITE_API_URL empty so the dev proxy is used
npm run dev                 # http://localhost:5173 (services on :8001 and :8000)
```

The proxy targets default to `http://localhost:8001` (auth) and `http://localhost:8000`
(tickets). Override them with the shell variables `AUTH_API_PROXY` and `TICKET_API_PROXY`; Docker
Compose sets them to the service names. After a change to `vite.config.ts`, rebuild the container
(`docker compose up -d --build frontend`).

## Environment variables

| Variable | Where it is read | Default | Meaning |
| --- | --- | --- | --- |
| `VITE_API_URL` | `.env`, bundled into the app | empty | API base. Keep it empty: the browser calls its own origin and the dev proxy forwards `/api` |
| `AUTH_API_PROXY` | shell / Docker env, `vite.config.ts` | `http://localhost:8001` | Where the proxy sends `/api/auth`, `/api/users`, `/api/roles`, `/api/permissions` |
| `TICKET_API_PROXY` | shell / Docker env, `vite.config.ts` | `http://localhost:8000` | Where the proxy sends every other `/api` path (tickets, KB, analytics) |

`.env` holds public client config only (it is bundled into the browser build): never put secrets
there. `.env` is gitignored and Claude is denied reading it (`.claude/settings.json`).

## Commands

| Purpose       | Command                                                                           |
| ------------- | --------------------------------------------------------------------------------- |
| install       | `npm install` (also installs Husky hooks in a git repo)                           |
| dev           | `npm run dev`                                                                     |
| build / serve | `npm run build` (→ `build/client`, SPA `index.html`) / `npm start` (vite preview) |
| type-check    | `npm run typecheck` (react-router typegen + tsc)                                  |
| lint / fix    | `npm run lint` · `npx eslint --fix <files>`                                       |
| format        | `npm run format` · check `npx prettier --check .`                                 |
| test          | `npm test` · one file `npx vitest run <file>`                                     |
| audit         | `npm audit --audit-level=high`                                                    |

Git hooks (`.husky/`): pre-commit blocks staged `.env` files and runs secretlint, ESLint and
Prettier on staged files; commit-msg enforces Conventional Commits; pre-push blocks direct pushes
to `main` / `master` and runs typecheck, tests and `npm audit`.

## Add a component

- **shadcn primitive**: `npx shadcn@latest add <component>`. `components.json` already points
  `ui` at `~/shared/components/ui` and `utils` at `~/shared/lib/utils`.
- **App-level shared component**: a kebab-case file in `app/shared/components/` exporting a
  PascalCase component, built from the `ui/` primitives and theme tokens (`bg-primary`,
  `text-muted-foreground`, …) rather than raw colours.
- **Module-only component**: `app/modules/<module>/components/`. Move it to `shared/` once a
  second module needs it.

## Add a route or module

Example: a `users` list at `/users`.

1. Create `app/modules/users/{pages,components,hooks}/` and `constants.ts`.
2. Write the page. Every page exports `handle` (breadcrumb) and `meta`:

   ```tsx
   // app/modules/users/pages/users-list.tsx
   import { pageTitle } from '~/shared/constants/app';
   import type { RouteHandle } from '~/shared/constants/route-handle';

   export const handle: RouteHandle = { breadcrumb: 'Users' };

   export function meta() {
     return [{ title: pageTitle('Users') }];
   }

   export default function UsersPage() {
     /* … */
   }
   ```

3. Add a one-line route file. Its name sets the URL (`_admin.` = inside the app shell, `.` = `/`,
   `$id` = param, `_index` = index):

   ```ts
   // app/routes/_admin.users._index.tsx   →  /users
   export { default, clientLoader, handle, meta } from '~/modules/users/pages/users-list';
   ```

4. Add the sidebar entry in `app/shared/constants/nav.ts` (or `FOOTER_NAV_ITEMS`):

   ```ts
   { label: 'Users', to: '/users', icon: Users },
   ```

For a detail page, `handle.parent` adds the list crumb:
`{ breadcrumb: 'User', parent: { label: 'Users', to: '/users' } }`. To show a 404 inside the
shell for unknown URLs, add `app/routes/_admin.$.tsx` rendering `<NotFound />` from
`~/shared/components/status-screen`. A page outside the shell (e.g. a sign-in screen) gets its own
pathless layout file, such as `_auth.tsx` + `_auth.login.tsx`.

## Integrate your API

`app/shared/lib/api.ts` is the API client: `apiGet`, `apiPost`, `apiPut`, `apiDelete` call
`${API_URL}<path>` with `fetch` (cookies included) and throw `ApiError` (server `code`, `message`,
`field_errors`, `request_id`) for any non-2xx response. A 401 triggers one session refresh and one
retry (see [Session and rights](#session-and-rights)). `API_URL` is `VITE_API_URL`, or the app's
own origin when empty (the normal case here). Response types live in `app/shared/lib/api-types.ts` and mirror the server JSON (snake_case).

### Load data with a route `clientLoader`

React Router runs `clientLoader` before rendering and again when the URL changes, so list state
from `useTableState` (page, sort, search in the URL) refetches automatically. Throw `ApiError` for
failed responses so screens can show the server's message, code and field errors.

```tsx
// app/modules/users/pages/users-list.tsx
import { Users } from 'lucide-react';
import { useLoaderData, useNavigation, useRevalidator } from 'react-router';

import { DataTable } from '~/shared/components/data-table';
import { ListToolbar } from '~/shared/components/list-toolbar';
import { PageHeader } from '~/shared/components/page-header';
import { useTableState } from '~/shared/hooks/use-table-state';
import { apiGet } from '~/shared/lib/api';
import type { Page } from '~/shared/lib/api-types';

import { userColumns, type UserRow } from '../hooks/use-column';

export async function clientLoader({ request }: { request: Request }) {
  const { searchParams } = new URL(request.url); // ?page=&page_size=&sort=&order=&q=
  // Throws ApiError for a failed response; the shell ErrorBoundary shows it with "Try again".
  return apiGet<Page<UserRow>>('/api/users', Object.fromEntries(searchParams), request.signal);
}

export default function UsersPage() {
  const page = useLoaderData<typeof clientLoader>();
  const table = useTableState();
  const loading = useNavigation().state === 'loading';
  const { revalidate } = useRevalidator();

  return (
    <section>
      <PageHeader title="Users" description="People with access." />
      <ListToolbar
        key={table.state.search}
        search={table.state.search}
        onSearch={table.setSearch}
        placeholder="Search users"
      />
      <DataTable
        columns={userColumns}
        rows={page.items}
        total={page.total}
        loading={loading}
        onRetry={() => void revalidate()}
        page={table.state.page}
        pageSize={table.state.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        onSort={table.setSort}
        empty={{ icon: Users, title: 'No users yet', description: 'Invite someone to start.' }}
      />
    </section>
  );
}
```

Columns live in the module's `hooks/use-column.tsx`:

```tsx
import type { TableColumn } from '~/shared/components/data-table';

export interface UserRow {
  id: string;
  name: string;
  email: string;
}

export const userColumns: TableColumn<UserRow>[] = [
  { id: 'name', name: 'Name', sortable: true, sortField: 'name', cell: (r) => r.name },
  { id: 'email', name: 'Email', selector: (r) => r.email },
];
```

Fetching in the component instead (for example with a data library) works the same way:
`DataTable` takes `loading`, `error` (rendered with `parseError(error).message`) and `onRetry`.

### Forms and server errors

Form fields take React Hook Form's `control` plus `rules`, and render the label, required mark and
error with the right ARIA wiring. On submit errors, map the server's `fieldErrors` onto fields and
show anything else as a form-level message:

```tsx
const onSubmit = handleSubmit(async (input) => {
  try {
    await saveUser(input); // your fetch wrapper; throws ApiError on a failed response
    toast.success('User saved');
  } catch (error) {
    const parsed = parseError(error); // { code, message, fieldErrors, requestId }
    if (!applyFieldErrors(parsed.fieldErrors, setError, ['name', 'email'])) {
      setServerError(parsed.message); // shown by <FormAlert> / EntitySheet `serverError`
    }
  }
}, showFirstError({ clearErrors }, ['name', 'email']));

<TextField control={control} name="email" label="Email" rules={rules.email} />;
```

For one-off actions (delete, toggle), `toastError(error)` shows the message and request ID.
Branch on `parseError(error).code`, never on message text. A failed `fetch` (no connection) comes
back as code `NETWORK` with a friendly message.

### Uploads

`uploadFile(file, purpose, onProgress)` posts multipart data to `${API_URL}/api/v1/uploads` with
cookies and expects `{ id, name, mime, size, url }` back. `fileSrc(url)` turns a stored file URL
into an absolute `src`. `<FileUpload purpose="IMAGE" … />` or `<ImageField … purpose="BANNER" />`
adds checks, cropping and progress. Purposes and their size / ratio rules live in
`app/shared/constants/image-rules.ts`, and the size limit is `APP.uploadMaxSizeMb`; keep both in
step with your server.

### List params

`useTableState` keeps list state in the URL as `page`, `pageSize`, `sort`, `dir`, `q` plus filters. The
API expects `page`, `page_size`, `sort`, `order`, `q`, so a list loader converts them with
`toListParams(searchParams, ['role_id', 'is_active'])` (`app/shared/lib/list-params.ts`); only the
filters you name are sent. Delete with confirmation on a list: `useDeleteConfirm(pathOf, message)`
(`app/shared/hooks/use-delete-confirm.ts`) with `ConfirmDialog`.

### Dashboard data

The dashboard `clientLoader` (`modules/dashboard/pages/dashboard.tsx`) calls
`GET /api/analytics/summary?from=&to=` for the range in the URL (`?range=&from=&to=`); the widgets
only format the server's numbers.

## Themes, branding and providers

- **App identity**: `app/shared/constants/app.ts` (`APP.wordmarkStart` / `wordmarkEnd` drive the
  "SupportDesk" wordmark in `BrandLogo`; `APP.title` drives page titles via `pageTitle()`). The
  mark is inline SVG in `shared/components/brand-logo.tsx` and in `public/favicon.svg` /
  `public/logo.svg`.
- **Colours**: Teal Harbor palette (brand `#0F766E`, slate neutrals) in `app/styles/app.css`. The
  auth panel gradient uses `--auth-from`, `--auth-via`, `--auth-to`. Change `--brand` (and the brand-tinted `--accent`,
  `--sidebar-accent`, `--chart-1`) in `:root` and `.dark`, and adjust `--primary-foreground` if
  contrast needs it. Components only use tokens (`bg-primary`, `text-muted-foreground`,
  `bg-chart-2`, …), so nothing else changes. Dark mode is class-based (`.dark` on `<html>`).
- **Motion**: `--ease-soft`, `animate-page-in`, `animate-float`, `animate-bob`,
  `animate-gradient-drift`, `animate-shake` (wrong password), `animate-pop` in `@theme`.
  Everything stops under `prefers-reduced-motion`. Page changes cross-fade with View Transitions
  (`<Link viewTransition>`).
- **Fonts**: Geist Variable via `@fontsource-variable/geist`; change `--font-sans` /
  `--font-heading`.
- **Providers**: `app/root.tsx` wraps the app in `TooltipProvider` and the `Toaster` (sonner). Add
  global providers (data library client, theme switcher, auth context) there, and in
  `app/shared/test/render.tsx` so tests get them too.

## Conventions

- Files kebab-case, components PascalCase, hooks `useXxx`. Prettier: semicolons, single quotes,
  width 100, trailing commas.
- Imports use the `~/` alias across folders and relative paths inside a module.
- Every route has `handle: { breadcrumb }`; list page / sort / filters live in the URL.
- Read `import.meta.env.VITE_*` only in `app/shared/lib/`.
- No business calculations in the UI (prices, totals, rates): display server values.
- Copy for validation and errors goes in `shared/constants/messages.ts` when more than one screen
  uses it.
- Tests sit next to the code as `*.test.ts(x)` under `app/`; HTTP is mocked with MSW
  (`server.use(http.get('*/api/v1/users', () => HttpResponse.json({ items: [], total: 0 })))`).
- No em dash (U+2014) in code, copy or docs.

## Limitations

- **Dev proxy only.** `npm start` (vite preview) and a static host have no `/api` proxy; a
  production deploy needs a reverse proxy with the same path split.
- The dashboard route chunk is the largest (Recharts). If `npm run build` ever warns about a
  chunk over 500 kB, tune `build.rolldownOptions.output.codeSplitting` in `vite.config.ts`.
