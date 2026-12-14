# Security (frontend SPA)

The server enforces access to its own data; UI checks are UX only. Checklist IDs: `security-checklist.md` (`SEC-A*`, `SEC-B*`).

## Input validation
- Validate every URL param before use (type, length, allowed values).
  ✅ `const valid = !!from && !!to && ISO_DAY.test(from) && ISO_DAY.test(to) && from <= to;` (`use-dashboard-range.ts`)
  ✅ `sortField && SORT_FIELD.test(sortField)` (`use-table-state.ts`)
  ❌ ``fetch(`${API_URL}/api/v1/users?sort=${params.get('sort')}`)`` with no check
- Mirror server rules in RHF `rules`; never treat them as the only check.
  ✅ `maxLength: { value: 254, message: validationMessages.emailTooLong },`
  ❌ a field with no `maxLength` whose server limit is 254

## Escaping / XSS
- Render user data as JSX text; no `dangerouslySetInnerHTML` / `innerHTML` with user data.
  ✅ `<p className="max-w-sm text-sm text-muted-foreground">{description}</p>`
  ❌ `<div dangerouslySetInnerHTML={{ __html: row.notes }} />`
- Known exception: `app/shared/components/ui/chart.tsx:86` writes CSS from developer `ChartConfig` (not user input); never pass server / user values into `ChartConfig` colours.
- Allow only `http(s):` or relative user URLs in `href` / `src`; add `rel="noopener noreferrer"` to `target="_blank"`.
  ✅ `fileSrc(url)` → `${API_URL}${url}` for server file paths
  ❌ `<a href={row.website}>` with an unchecked value (`javascript:` runs)

## Secrets and env
- `.env` holds public values only (`VITE_*` is bundled into the browser build); secrets live in the backend.
  ✅ `VITE_API_URL=` in `.env.example`
  ❌ `VITE_STRIPE_SECRET_KEY=sk_****`
- Read `import.meta.env` only in `app/shared/lib/`; never commit `.env` (gitignored, blocked by `.husky/pre-commit`).

## Auth and tokens
- Send cookies with `credentials: 'include'`; never store tokens in JS (`localStorage`, `sessionStorage`, module variables).
  ✅ `xhr.withCredentials = true;` (`upload.ts`)
  ❌ `localStorage.setItem('token', body.token)`
- Route guards in the UI hide screens only; the API must still return 401 / 403.

## Redirects
- A `?next=` / `?returnUrl=` value must start with a single `/` and match an internal route before `navigate()`.
  ✅ `const next = raw?.startsWith('/') && !raw.startsWith('//') ? raw : APP.homePath;` (proposed - confirm)
  ❌ `navigate(params.get('next')!)`

## Uploads
- Check type, size and pixels before upload with `use-image-upload` / `lib/image.ts` + `IMAGE_RULES`; the server re-checks.
  ✅ `<ImageField ... purpose="BANNER" />` (checks `APP.uploadMaxSizeMb`)
  ❌ `<input type="file">` posting straight to the API

## Errors
- Show stack traces only in dev.
  ✅ `} else if (import.meta.env.DEV && error instanceof Error) {` (`root.tsx`)
  ❌ `<pre>{error.stack}</pre>` in production

## Dependency audit
- `npm audit --audit-level=high` must pass (run by `.husky/pre-push` when the push touches `frontend/`); new dependencies are pinned and added only after asking.

## OWASP map
| OWASP Top 10 | Where it applies here |
| --- | --- |
| A01 Broken access control | UI guards are UX only; API enforces |
| A02 Cryptographic failures | no secrets in `VITE_*`; cookies not JS tokens |
| A03 Injection / XSS | JSX escaping, no raw HTML, URL scheme checks |
| A05 Security misconfiguration | CSP / headers set by the host serving `build/client` (TODO: confirm host) |
| A06 Vulnerable components | `npm audit --audit-level=high` in pre-push |
| A08 Integrity failures | third-party scripts pinned + SRI |

## Found during setup (2026-12-14)
- No tracked secrets: `frontend/` is not committed yet, only `.env.example` exists, `.env*` is ignored (`git check-ignore -v .env` → `frontend/.gitignore:9`), denied in `.claude/settings.json` and blocked by `.husky/pre-commit`.
- `npm audit --audit-level=high` passes; 2 moderate advisories remain (below the gate).

Run every applicable item of [security-checklist.md](security-checklist.md) before finishing a change.
