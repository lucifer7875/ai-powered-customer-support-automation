# UI builder

Accessibility rules live in [accessibility.md](accessibility.md).

## Responsive
| Name | Min width | Source |
| --- | --- | --- |
| (base) | 0 | mobile-first base styles |
| `sm` | 40rem (640px) | Tailwind v4 default, `node_modules/tailwindcss/theme.css` (no override in `app/styles/app.css`) |
| `md` | 48rem (768px) | same; `useIsMobile()` switches below 768px (`app/shared/hooks/use-mobile.ts`) |
| `lg` | 64rem (1024px) | same |
| `xl` | 80rem (1280px) | same |
| `2xl` | 96rem (1536px) | same |
- Write base classes for the smallest screen and add larger breakpoints on top.
  ✅ `className="flex flex-1 ... p-4 md:p-6"` (`_admin.tsx`)
  ❌ `className="p-6 max-md:p-4"`
- Check every page at 360px and at `2xl`; no horizontal page scroll at 360px (wide tables scroll inside `DataTable`).

## Design tokens (`app/styles/app.css`)
| Token | Value (light) | Use |
| --- | --- | --- |
| `--brand` / `--primary` / `--ring` | `oklch(0.546 0.245 262.881)` | brand blue, primary buttons, focus ring |
| `--background` / `--foreground` | `oklch(1 0 0)` / `oklch(0.145 0 0)` | page |
| `--muted-foreground` | `oklch(0.556 0 0)` | secondary text |
| `--accent` | `oklch(0.97 0.014 254.604)` | hover, empty-state icon tile |
| `--destructive` | `oklch(0.577 0.245 27.325)` | errors, delete |
| `--chart-1…5` | blue, orange, amber, greys | Recharts series |
| `--radius` | `0.625rem` (`rounded-sm…4xl` derived) | corners |
| `--font-sans` / `--font-heading` | `'Geist Variable', sans-serif` | text |
| `--ease-soft` | `cubic-bezier(0.22, 1, 0.36, 1)` | motion |
- Dark mode = `.dark` on `<html>` with its own values; use tokens only, never raw colours.
  ✅ `className="rounded-2xl bg-accent text-foreground"`
  ❌ `className="bg-[#EEF4FF] text-gray-900"`

## Reuse first
| Need | Use | Path |
| --- | --- | --- |
| page title + actions | `PageHeader` | `app/shared/components/page-header.tsx` |
| list | `DataTable` + `ListToolbar` / `FilterSelect` + `ListShell` + `useTableState` | `app/shared/components/` |
| empty view | `EmptyState` | `empty-state.tsx` |
| create / edit drawer | `EntitySheet` | `entity-sheet.tsx` |
| confirm destructive action | `ConfirmDialog` | `confirm-dialog.tsx` |
| form fields | `TextField`, `NumberField`, `TextareaField`, `SwitchField`, `SelectField`, `TagsField`, `CheckListField`, `ImageField` | `form-fields.tsx` |
| form / field messages | `FormAlert`, `FieldMessage`, `Reveal`, `RequiredMark` | `reveal.tsx`, `required-mark.tsx` |
| upload / crop | `FileUpload`, `ImageCropDialog`, `useImageUpload` | `file-upload.tsx`, `image-crop-dialog.tsx` |
| password | `PasswordInput`, `PasswordChecklist` | `password-*.tsx` |
| status / person | `StatusBadge`, `ActiveBadge`, `UserAvatar` | `status-badge.tsx`, `user-avatar.tsx` |
| 404 / status page | `StatusScreen`, `NotFound` | `status-screen.tsx` |
| dashboard widget | `DashboardCard` | `modules/dashboard/components/dashboard-card.tsx` |
| primitives | shadcn `ui/*` (button, dialog, sheet, select, tabs, tooltip, skeleton, spinner, chart...) | `app/shared/components/ui/` |
| icons | `lucide-react` | dependency |
- Check this table before writing a component.
  ✅ `<EmptyState icon={Users} title="No users yet" description="Invite someone to start." />`
  ❌ a new `no-results.tsx` with its own icon tile

## Page structure
- Shell = `app/routes/_admin.tsx` (sidebar + sticky header + breadcrumb); pages render in its padded content area.
- A page = `PageHeader` then sections stacked with `space-y-6`; dashboard widgets in `grid gap-4 xl:grid-cols-3`.
  ✅ `<div className="space-y-6"><PageHeader title="Dashboard" ... />`

## States
| Request state | Render |
| --- | --- |
| loading list | `DataTable loading` (skeleton rows) |
| loading page | `useNavigation().state === 'loading'`; app boot = `HydrateFallback` |
| empty | `EmptyState` with reason + next action |
| error | `DataTable error` + `onRetry`, form `FormAlert`, action `toastError` |
- Every request has all three branches.
  ✅ `empty={{ icon: Users, title: 'No users yet', description: 'Invite someone to start.' }}`
  ❌ `{data && <KpiCards ... />}` with no loading or error branch for a real request

## Copy
- Sentence case, short, second person; messages say what to do next.
  ✅ `"Can't reach the server. Check your connection and try again."`
  ❌ `"ERROR: Network Failure"`
- Shared copy in `shared/constants/messages.ts`; no em dash.

## Motion
- Use `--ease-soft`, `animate-page-in` (200ms), `--default-transition-duration` (200ms); add `motion-reduce:animate-none` to looping animations.
  ✅ `className="animate-pulse text-3xl motion-reduce:animate-none"`
  ❌ `animate-spin` decoration without a reduced-motion variant
