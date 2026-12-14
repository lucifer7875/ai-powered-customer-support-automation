# FE-014: Brand theme, colours and logo

| Field           | Value                                                     |
| --------------- | --------------------------------------------------------- |
| Ticket ID       | FE-014                                                    |
| Area            | Frontend                                                  |
| Plan day / date | Not in the plan sheet (auth extension, added 14-Dec-2026) |
| Phase           | Auth extension                                            |
| Milestone       | M1b: Auth ready                                           |
| Priority        | High                                                      |
| Estimate        | 4 h                                                       |
| Actual          | -                                                         |
| Owner           | Hardik Rajput                                             |
| Status          | Done                                                      |
| Depends on      | FE-003                                                    |
| Blocks          | FE-015                                                    |

## Source

- **Task:** Brand theme, colours and logo
- **Details:** Scope change requested by Hardik on 14-Dec-2026: login, change / forgot / reset password with
  animated screens, users and roles with predefined rights, a richer look with its own colours and logo.
- **Deliverable:** The app has its own colour theme (light + dark) and a logo used in the sidebar, login and favicon

## Goal

A richer, recognisable look for the whole admin app before the auth screens are built on it.

## Requirements

1. Colour direction from UI/UX Pro Max (`--design-system "support ticket admin dashboard"`): show Hardik 2 options
   (swatches + one sample screen), apply the chosen one.
2. Tokens only, in `app/styles/app.css` (`oklch`), for light and `.dark`: primary, accent, sidebar, chart colours,
   gradients used by the auth panel. WCAG AA contrast for text and focus rings.
3. Logo: SVG mark + wordmark (`public/logo.svg`, `public/favicon.svg`, `BrandLogo` component) used in the sidebar,
   the auth screens and the loading splash. App name stays "SupportDesk" unless Hardik picks another.
4. Sidebar, header and page header restyled with the new tokens (no layout change).

## Technical notes

- PRJ-1 to PRJ-3: lucide-react icons only, Geist font only, no new UI package.
- No raw colour classes in components (`bg-primary`, never `bg-[#...]`).

## Out of scope

- Auth screens (FE-015). Theme switcher UI (dark mode follows the existing `.dark` class).

## Acceptance criteria

- [ ] Hardik picked one of the 2 options; tokens applied in light and dark.
- [ ] Logo shows in the sidebar (expanded + collapsed), splash and favicon.
- [ ] Contrast AA on text, badges and focus rings in both modes.

## Test plan

- Existing tests pass; manual check of every page in light and dark at 360px and desktop.

## Changed during build

- Picked option A "Teal Harbor" (brand `#0F766E`, slate neutrals, dark-mode primary `#2DD4BF`) from 2 options on a
  design canvas; logo = mark + "SupportDesk" wordmark (`APP.wordmarkStart` / `wordmarkEnd`).
- Auth gradient tokens `--auth-from`, `--auth-via`, `--auth-to`; every token pair checked for WCAG AA in light and
  dark (white on each gradient stop >= 4.5:1).
- `brand-wordmark.tsx` replaced by `BrandLogo` (with an `inverse` look for the auth panel).

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added and passing; `npm run lint` and `npm run typecheck` clean
- [ ] Status and actual hours updated in the POC plan sheet
