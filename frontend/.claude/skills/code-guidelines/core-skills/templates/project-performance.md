# Performance

## Rendering
- Memoise derived arrays / objects passed to heavy children (tables, charts) with `useMemo`.
  ✅ `const tableColumns = useMemo(() => (onRowClick ? passRowClicks(columns) : columns), [columns, onRowClick]);`
  ❌ `columns={columns.map(...)}` inline in the `DataTable` props
- Define column arrays at module level in `hooks/use-column.tsx`, not inside the page component.
  ✅ `export const userColumns: TableColumn<UserRow>[] = [` (README › Integrate your API)
  ❌ `const columns = [ ... ]` re-created on every render of the page
- Keep a stable `key` per list item (`keyField="id"`), never the array index for server rows.

## Data fetching
- Load page data in the route `clientLoader` (runs before render, re-runs on URL change); no fetch-in-`useEffect` chains.
  ✅ `export async function clientLoader({ request }: { request: Request }) {`
  ❌ `useEffect(() => { fetch(...).then(setRows); }, [page]);`
- Debounce search input before it touches the URL / API with `useDebounce` (300ms default) via `ListToolbar`.
  ✅ `const debounced = useDebounce(draft);` (`list-toolbar.tsx`)
  ❌ `onChange={(e) => table.setSearch(e.target.value)}`
- Request once per page, never once per row (no N+1 calls from table cells).
  ❌ a `cell` renderer that calls `fetch` for each row's owner name

## Large lists
- Threshold: lists that can exceed **100 rows** (`user`, matches the largest page-size option) use `DataTable` server paging (`paginationServer`, `sortServer`); client-only lists over 100 rows need virtualisation.
  ✅ `paginationServer` + `paginationTotalRows={total}` (`data-table.tsx`)
  ❌ fetching every record and passing 2,000 `rows` to the table
- Page sizes are limited to `[10, 20, 50, 100]` in `use-table-state.ts`; the server's maximum page size is enforced in the backend repo.

## Bundle and lazy loading
- Routes split per file automatically; import heavy libraries (Recharts, `react-easy-crop`) only from the module / component that uses them.
  ✅ Recharts imported in `modules/dashboard/components/trend-chart.tsx`
  ❌ importing `recharts` in `app/root.tsx` or `app/shared/constants/*`
- Known build note: the dashboard chunk is over 500 kB (Recharts + shared UI); tune `build.rolldownOptions.output.codeSplitting` in `vite.config.ts` before adding more heavy deps to one route.
- Add no dependency for what the platform or an installed package does (`Intl`, `date-fns`, `radix-ui`).
  ✅ `new Intl.NumberFormat(locale, { style: 'currency', currency })` (`format.ts`)
  ❌ adding a currency-formatting package

## Caching
- No client cache library is installed; React Router revalidates loaders on navigation. Call `useRevalidator().revalidate()` after mutations instead of manual refetch state.
  ✅ `onRetry={() => void revalidate()}`

## Assets
- Fonts load once via `@fontsource-variable/geist` in `app.css`; images go through `fileSrc(url)` and carry `width` / `height` or an aspect class to avoid layout shift.
