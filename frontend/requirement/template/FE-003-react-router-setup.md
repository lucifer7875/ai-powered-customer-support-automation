# FE-003: React Router shell, routes and API client

| Field           | Value                      |
| --------------- | -------------------------- |
| Ticket ID       | FE-003                     |
| Area            | Frontend                   |
| Plan day / date | Day 5 / 18-Dec-2026        |
| Phase           | Week 1: Setup & Foundation |
| Milestone       | M1: Foundation ready       |
| Priority        | High                       |
| Estimate        | 8 h                        |
| Actual          | -                          |
| Owner           | Hardik Rajput              |
| Status          | Not Started                |
| Depends on      | FE-001                     |
| Blocks          | FE-004, FE-008, FE-009     |

## Source (POC plan)

- **Task:** React Router frontend setup
- **Details:** Vite + React Router; root layout with sidebar; routes /tickets, /tickets/new, /tickets/:id, /kb, /dashboard; API client (fetch/axios); loaders/actions for data.
- **Deliverable:** Frontend shell with working navigation

## Goal

The sidebar shell with every route reachable and a typed API client ready for data screens.

## Requirements

1. Rename app identity in `app/shared/constants/app.ts` (name, title) for the support POC; `homePath` `/tickets`.
2. Route files (flat routes, inside `_admin` shell), each a one-line re-export of a module page:
   - `_admin._index.tsx` -> redirect to `/tickets`
   - `_admin.tickets._index.tsx`, `_admin.tickets.new.tsx`, `_admin.tickets.$id.tsx`
   - `_admin.kb.tsx`, `_admin.dashboard.tsx`
3. Modules: `app/modules/tickets/`, `app/modules/kb/`, `app/modules/dashboard/` (replace the starter sample dashboard later in FE-009).
4. Sidebar (`shared/constants/nav.ts`): Tickets, New ticket, Knowledge base, Dashboard with lucide icons.
5. Every route has `handle: { breadcrumb }` and `meta()` page title.
6. API client `app/shared/lib/api.ts`: `apiGet`, `apiPost`, `apiPut`, `apiDelete` using `API_URL`; non-2xx -> throw `ApiError(code, message, field_errors, request_id)`.
7. Types for the API contract in `app/shared/lib/api-types.ts` (enums + response shapes).
8. Enum labels and tones in `app/shared/constants/status.ts` (replace the example enum).
9. Placeholder pages show page header and an empty state until their tickets land.

## UI states

- Route error boundary shows `StatusScreen` with retry.

## Technical notes

- Use `clientLoader` / `clientAction` (SPA, `ssr: false`).

## Out of scope

- Real data screens (FE-004 onwards).

## Acceptance criteria

- [ ] All 5 routes reachable from the sidebar; `/` redirects to `/tickets`.
- [ ] Breadcrumbs and tab titles correct on every route.
- [ ] `ApiError` thrown with server `code`, `message`, `field_errors` on a failed request.
- [ ] Lint and typecheck clean.

## Test plan

- Vitest: routes render with `renderRoutes`; api client maps an MSW error response to `ApiError`.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] Status and actual hours updated in the POC plan sheet
