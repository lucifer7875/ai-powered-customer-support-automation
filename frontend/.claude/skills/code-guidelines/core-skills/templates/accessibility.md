# Accessibility (WCAG 2.2 AA)

## Labels
- Every form control has a visible label tied by `htmlFor` / `id`; use the `form-fields.tsx` components, which wire it.
  ✅ `<FieldLabel htmlFor={id}>{label}</FieldLabel>` (`form-fields.tsx` `Shell`)
  ❌ `<Input placeholder="Email" />` with no label
- Errors and hints are linked with `aria-invalid` + `aria-describedby` (`${id}-error`, `${id}-desc`).
  ✅ ``<FieldMessage id={`${id}-error`} message={error} />``
  ❌ a red `<p>` under the input with no `id` reference
- Icon-only buttons and inputs without visible text get `aria-label`.
  ✅ `aria-label="Show password"` + `aria-pressed={visible}` (`password-input.tsx`)
  ❌ `<Button size="icon"><X /></Button>`

## Keyboard and focus
- Interactive things are `<button>`, `<a>` / `<Link>` or Radix primitives; never `onClick` on a `<div>`.
  ✅ `<Button type="button" variant="ghost" size="icon" onClick={...}>`
  ❌ `<div onClick={openRow}>`
- Focus stays visible (`outline-ring/50` base style, `--ring`); never remove outlines without a replacement.
  ❌ `className="outline-none focus:outline-none"` with no `focus-visible:` style
- Dialogs, sheets and menus use the shadcn `ui/` primitives (focus trap + Escape built in).
  ✅ `ConfirmDialog` built on `ui/alert-dialog.tsx`

## Contrast and colour
- Text contrast is at least 4.5:1 (3:1 for large text and UI parts); white on `--brand` is 5.2:1 (`app.css`).
- Never show meaning by colour alone; pair it with text or an icon.
  ✅ `<span className="sr-only"> compared with the previous period</span>` with the delta arrow (`kpi-cards.tsx`)
  ❌ a red / green number with no sign or text

## Images and icons
- Decorative icons get `aria-hidden`; informative images get `alt` text.
  ✅ `<Icon className="size-6" aria-hidden />` (`empty-state.tsx`)
  ❌ `<img src={fileSrc(url)} />`

## Live regions and status
- Loading areas set `aria-busy="true"` + `aria-label`; async messages use `role="status"` / `role="alert"` (sonner toasts announce).
  ✅ `<div className="w-full space-y-2 p-4" aria-busy="true" aria-label="Loading">`
  ❌ a spinner with no text or label
- Lists of state announce each item state in text.
  ✅ `<span className="sr-only">{rule.met ? '(met)' : '(not met)'}</span>` (`password-checklist.tsx`)

## Structure
- One `h1` per page via `PageHeader`; landmarks: sidebar `nav`, breadcrumb `nav aria-label="breadcrumb"`, `main`.
- `<html lang="en">` stays set in `root.tsx`.

## Motion
- Respect `prefers-reduced-motion` (global rule in `app.css`; `motion-reduce:` on looping animations).

## ARIA last
- Use native elements first; add ARIA only when no native element fits.
  ✅ `<ul aria-label="Password requirements">`
  ❌ `<div role="button" tabIndex={0}>` instead of `<button>`
