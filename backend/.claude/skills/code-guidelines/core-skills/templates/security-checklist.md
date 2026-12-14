# Context-Specific Security Checks

Before finishing any change, identify which layers it touches and run **every** checklist that applies. A full-stack change runs Frontend + Backend + the relevant Database section.

---

### A. If the change touches FRONTEND code (UI components and server-rendered templates)

**URL, query params & routing**
- [ ] Treat all query params, path params, and hash fragments as untrusted input. Validate type, length, and allowed values before use.
- [ ] Never inject query param values into the DOM or a template with raw-output features (`innerHTML`, `dangerouslySetInnerHTML`, `v-html`, `[innerHTML]`, Blade `{!! !!}`, Razor `@Html.Raw`, Django `|safe`), `document.write`, or `eval`.
- [ ] Redirect params (`?next=`, `?returnUrl=`, `?redirect=`) must be checked against an allowlist of internal paths. Reject absolute URLs, `//evil.com`, and `javascript:` schemes.
- [ ] Do not put secrets, tokens, or PII in query strings (they leak via logs, history, and the Referer header).
- [ ] Route guards in the UI are for UX only; the backend must still enforce authorization.

**Rendering & XSS**
- [ ] Rely on framework auto-escaping. Any use of raw HTML or raw template output (see the list above) must go through a sanitizer (e.g. DOMPurify) with a strict config.
- [ ] Validate user-supplied URLs used in `href`/`src` (block `javascript:` and `data:` unless explicitly needed).
- [ ] Add `rel="noopener noreferrer"` to links with `target="_blank"`.

**Forms & input**
- [ ] Client-side validation exists for UX, but assume it can be bypassed; mirror every rule on the backend.
- [ ] File inputs restrict type and size on the client, and the backend re-checks both.

**Storage, tokens & secrets**
- [ ] No API keys, secrets, or private config in frontend code or public env vars (`NEXT_PUBLIC_*`, `VITE_*`, `REACT_APP_*` are visible to everyone).
- [ ] Prefer `HttpOnly`, `Secure`, `SameSite` cookies for auth tokens over `localStorage`/`sessionStorage`.
- [ ] Clear tokens and sensitive state on logout.

**Requests & third parties**
- [ ] State-changing requests are protected against CSRF with SameSite cookies and/or the framework's CSRF mechanism (e.g. Laravel `@csrf`, ASP.NET Core antiforgery, Django `{% csrf_token %}`, Angular XSRF config). Never exempt a route from it without a recorded reason.
- [ ] Third-party scripts are pinned to exact versions and use Subresource Integrity (SRI) where possible.
- [ ] Content-Security-Policy is set and doesn't use `unsafe-inline`/`unsafe-eval` without justification.
- [ ] Don't log sensitive data to the browser console.

---

### B. If the change touches BACKEND code

**Input validation**
- [ ] Validate every input (body, query, params, headers, cookies) with a schema (e.g. Zod, Joi, Pydantic, class-validator). Reject unknown fields.
- [ ] Enforce max lengths, numeric ranges, and enum values. Limit request body size.

**Authentication & authorization**
- [ ] Every endpoint checks authentication unless explicitly public.
- [ ] Every resource access checks ownership/permissions (prevent IDOR: never trust an ID from the client without checking the user can access it).
- [ ] Role/permission checks happen server-side, never based on client-sent flags like `isAdmin`.
- [ ] Tokens: verify signature, expiry, issuer, and audience. Reject `alg: none`. Keep access tokens short-lived.

**Secrets & config**
- [ ] Secrets come from env vars or a secret manager, never hard-coded or committed.
- [ ] `.env` files are in `.gitignore`; an `.env.example` documents required keys without values.
- [ ] Error responses never expose stack traces, SQL errors, or internal paths in production.

**Other**
- [ ] Rate limiting on login, signup, password reset, OTP, and other expensive endpoints.
- [ ] CORS allows only known origins; never `*` together with credentials.
- [ ] Outbound requests built from user input are protected against SSRF (allowlist hosts, block internal IP ranges).
- [ ] Never pass user input to shell commands (`exec`, `system`, `child_process`); if unavoidable, use argument arrays, not string concatenation.
- [ ] Uploaded files: verify type by content (magic bytes), limit size, rename on save, store outside the web root, never execute.
- [ ] Security-relevant actions (login, permission changes, deletes) are written to an audit log without sensitive values.

---

### C. If the change touches the DATABASE — apply the section for the DB in use

DB in use: PostgreSQL

**C1. SQL databases (PostgreSQL, MySQL, SQLite, SQL Server)**
- [ ] **Never concatenate or interpolate values into SQL strings.** Always use parameterized queries / prepared statements.
```text
  // ❌ BAD
  query("SELECT * FROM users WHERE email = '" + email + "'")
  // ✅ GOOD
  query("SELECT * FROM users WHERE email = ?", [email])
```
- [ ] Watch for raw-query escape hatches in ORMs (`$queryRawUnsafe`, `sequelize.literal`, `knex.raw`, `DB::raw` / `whereRaw`, `FromSqlRaw` / `ExecuteSqlRaw`, `.raw()`, `.extra()`, `text()` with f-strings). Use their parameterized forms.
- [ ] Dynamic identifiers (column names, `ORDER BY`, table names) can't be parameterized, so map them through a hard-coded allowlist.
- [ ] `LIKE` patterns: escape `%` and `_` in user input.
- [ ] App DB user has least privilege (no `DROP`, `GRANT`, or superuser in production).
- [ ] Migrations don't contain real data or credentials.

**C5. All databases**
- [ ] Connection strings live in env vars.
- [ ] Passwords hashed with bcrypt/argon2/scrypt (never MD5/SHA-1, never plain text).
- [ ] Sensitive columns (tokens, PII) are encrypted or hashed where appropriate.
- [ ] Queries are tenant-scoped in multi-tenant apps (always filter by `tenant_id`/`user_id`).
- [ ] Pagination has a max page size to prevent data dumps and DoS.

---

### D. How to report

When a check fails, add it to the review report's P1–P4 findings (category Security / Database) with: file + line, which checklist item (e.g. `C1 – SQL concatenation`), severity, and the fix applied or proposed.
