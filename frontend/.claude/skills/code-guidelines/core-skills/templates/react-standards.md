# React standards (React 19 · React Router 8.5.1 SPA · TypeScript strict)

Applies to `app/**/*.{ts,tsx}`. Examples come from this repo.

## Components
- Export one PascalCase component per kebab-case file; module-only components go in `app/modules/<m>/components/`.
  ✅ `app/shared/components/empty-state.tsx` → `export function EmptyState({`
  ❌ `app/shared/components/EmptyState.tsx` with `export default function emptyState()`
- Type props inline or with an exported `interface <Name>Props`; never `any`.
  ✅ `export interface DataTableProps<T> { columns: TableColumn<T>[]; rows: T[];`
  ❌ `export function DataTable(props: any) {`
- Keep each component inside `lint.md › Limits`; extract sub-parts into local functions.
  ✅ `function LoadingRows() {` extracted inside `data-table.tsx`
  ❌ one 140-line component (`ImageCropDialog`, pre-existing warning)
- Build app components from `app/shared/components/ui/` primitives; add primitives with `npx shadcn@latest add <component>`.
  ✅ `import { Button } from '~/shared/components/ui/button';`
  ❌ `<button className="rounded bg-blue-600 px-3">` in a page

## Hooks
- Name hooks `useXxx` and put them in the module `hooks/` or `app/shared/hooks/`.
  ✅ `export function useDashboardRange() {` in `modules/dashboard/hooks/use-dashboard-range.ts`
  ❌ `export function dashboardRange() {` calling `useSearchParams` inside a component file
- Compute derived values with `useMemo` or inline, never `useEffect` + `setState`.
  ✅ `const data = useMemo(() => sampleDashboardStats(range), [range]);`
  ❌ `useEffect(() => setData(sampleDashboardStats(range)), [range]);`
- A `react-hooks/exhaustive-deps` disable needs a reason comment on the line above (`lint.md › Disables`).

## State homes
| State | Home | Source |
| --- | --- | --- |
| list page / pageSize / sort / search / filters | URL via `useTableState()` | `app/shared/hooks/use-table-state.ts` |
| dashboard range | URL `?range=&from=&to=` via `useDashboardRange()` | `modules/dashboard/hooks/use-dashboard-range.ts` |
| form values + errors | React Hook Form `useForm` | `app/shared/components/form-fields.tsx` |
| server data | route `clientLoader` → `useLoaderData` | README › Integrate your API |
| UI-only toggles (open, visible) | `useState` in the component | `password-input.tsx` |
- Keep list state in the URL, never in `useState`.
  ✅ `const table = useTableState();` then `onPageChange={table.setPage}`
  ❌ `const [page, setPage] = useState(1);` in a list page

## Forms
- Render fields with `form-fields.tsx` components plus RHF `control` + `rules`; add no schema library (no Zod).
  ✅ `<TextField control={control} name="email" label="Email" rules={rules.email} />`
  ❌ `<input {...register('email', { pattern: /@/ })} />`
- Take rule presets from `app/shared/lib/validation.ts` (`rules`, `maxChars`, `matchesField`).
  ✅ `maxLength: maxChars(72),`
  ❌ `maxLength: { value: 72, message: 'Too long' },`
- Submit with `handleSubmit(onValid, showFirstError({ clearErrors }, order))`; map server errors with `applyFieldErrors`.
  ✅ `}, showFirstError({ clearErrors }, ['name', 'email']));`
  ❌ `handleSubmit(onValid)` that shows every field error at once

## Routing
- Put a new screen in `app/modules/<m>/pages/` plus a one-line re-export in `app/routes/` (flat-route name).
  ✅ `export { default, handle, meta } from '~/modules/dashboard/pages/dashboard';`
  ❌ page JSX written directly in `app/routes/_admin.users.tsx`
- Export `handle: RouteHandle` with `breadcrumb` and `meta()` using `pageTitle()` from every page.
  ✅ `export const handle: RouteHandle = { breadcrumb: 'Dashboard' };`
  ❌ a page with no `handle` (breadcrumb renders empty)
- Add sidebar entries to `NAV_ITEMS` / `FOOTER_NAV_ITEMS` in `app/shared/constants/nav.ts`.
- Link internally with `<Link viewTransition>` from `react-router`, never `<a href>`.
  ✅ `<Link to={APP.homePath} viewTransition>`
  ❌ `<a href="/">Home</a>`

## Data
- Load server data in the route `clientLoader`; contract in `project-rules.md › API client`.
- Display server values; never calculate prices, totals or rates in the UI.
  ✅ `formatCurrencyCompact(stats.kpis.revenue.value)`
  ❌ `formatCurrency(row.price * row.qty * (1 + taxRate))`

## TypeScript
- Import types with `import type` or inline `type` (`verbatimModuleSyntax`).
  ✅ `import type { RouteHandle } from '~/shared/constants/route-handle';`
  ❌ `import { RouteHandle } from '~/shared/constants/route-handle';`
- Map server enums with `Record<Enum, ...>` label + tone maps in `app/shared/constants/status.ts`.
  ✅ `export const RECORD_STATUS_LABEL: Record<RecordStatus, string> = {`
  ❌ `{status === 'ACTIVE' ? 'Active' : 'Inactive'}` inline in a cell
