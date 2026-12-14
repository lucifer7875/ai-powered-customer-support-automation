# Error handling (UI part)

Frontend only: no server logger. Rule IDs `ERR-1…8` are defined in `project-code-review/templates/review-checklist.md`. Stack-trace leaks: `security-checklist.md` (A, B). HTTP error body: owned by the backend; this app reads `{ message, code, fieldErrors, requestId }`.

## Error types
| Type | Where | Use for |
| --- | --- | --- |
| `ApiError(message, code, fieldErrors, requestId)` | `app/shared/lib/errors.ts` | every failed API response |
| `UploadError` | `app/shared/lib/upload.ts` | failed `uploadFile` XHR |
| `TypeError` from `fetch` | browser | no connection; `parseError` maps it to code `NETWORK` |
| route error response | React Router | thrown from `clientLoader`, shown by `ErrorBoundary` |

## Throwing
- Throw `ApiError` for non-2xx responses, never a string or a bare `Error`.
  ✅ `if (!res.ok) throw new ApiError(body.message ?? res.statusText, body.code, body.fieldErrors);`
  ❌ `throw 'Request failed';`
- Never swallow an error: every `catch` shows it, maps it, or rethrows.
  ✅ `} catch (error) { const parsed = parseError(error); ... setServerError(parsed.message); }`
  ❌ `} catch { /* ignore */ }` around a save
- Only parse fallbacks may ignore: a `catch` around `JSON.parse` of an error body keeps the default.
  ✅ `} catch { // non-JSON error page }` in `upload.ts` (falls back to `'Upload failed. Try again.'`)
- Await or `void` every promise; handle rejections of fire-and-forget calls.
  ✅ `onRetry={() => void revalidate()}`
  ❌ `onClick={() => saveUser(input)}` with no `catch` / `toastError`

## Central handlers
| Error | Handler |
| --- | --- |
| loader / render crash | `ErrorBoundary` in `app/root.tsx` (404 for unknown URLs, details only in dev) |
| form submit | `parseError` → `applyFieldErrors(fieldErrors, setError, fields)` → else `setServerError` (`FormAlert` / `EntitySheet serverError`) |
| one-off action (delete, toggle) | `toastError(error)` (message + request ID) |
| list query | `DataTable` `error` + `onRetry` (renders `errorMessages.couldNotLoad`) |
- Map errors through these handlers, never ad hoc per screen.
  ✅ `toastError(error);`
  ❌ `toast.error(String(error));`

## Safe user messages
- Show `parseError(error).message`; fallback copy comes from `errorMessages` (`shared/constants/messages.ts`).
- Branch on `parseError(error).code`, never on message text.
  ✅ `if (parsed.code === 'CONFLICT')`
  ❌ `if (parsed.message.includes('already exists'))`
- Show the `requestId` (support reference), never raw error objects or stacks.
  ✅ ``description: requestId ? `Request ID: ${requestId}` : undefined``
  ❌ `toast.error(JSON.stringify(error))`

## Logging
- No `console.*` in committed code; the UI has no logger (`TODO: confirm` if a browser error service is added).
- Never-log list (console, toast, error text, URLs): passwords, tokens, cookies, auth headers, uploaded file contents, email / phone of other users.
  ✅ `PASSWORD_RULES` checks run locally and print only rule labels
  ❌ `console.log('login', { email, password })`

## UI errors
- Render crashes reach `root.tsx` `ErrorBoundary`; production shows `'An unexpected error occurred.'` only.
- Per-request loading / empty / error states: `ui-builder.md › States`.
