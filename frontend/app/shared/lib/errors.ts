import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';

import { errorMessages } from '~/shared/constants/messages';

export interface ParsedError {
  code: string;
  message: string;
  fieldErrors: Record<string, string>;
  requestId?: string;
}

/**
 * Error your API client throws for a failed response: build it from the server's error body so
 * screens can branch on `code` and map `fieldErrors` onto form fields.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code = 'INTERNAL',
    readonly fieldErrors: Record<string, string> = {},
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** `fetch` rejects with a TypeError when the request never reached the server. */
const isNetworkError = (error: unknown): boolean =>
  error instanceof TypeError && /fetch|network|load failed/i.test(error.message);

/** Any thrown value → code, message, `fieldErrors`, `requestId` for display. */
export function parseError(error: unknown): ParsedError {
  if (error instanceof ApiError) {
    return {
      code: error.code,
      message: error.message || errorMessages.generic,
      fieldErrors: error.fieldErrors,
      requestId: error.requestId,
    };
  }
  if (isNetworkError(error)) {
    return { code: 'NETWORK', message: errorMessages.network, fieldErrors: {} };
  }
  if (error instanceof Error && error.message) {
    return { code: 'INTERNAL', message: error.message, fieldErrors: {} };
  }
  return { code: 'INTERNAL', message: errorMessages.generic, fieldErrors: {} };
}

/** Maps server `fieldErrors` onto known form fields; returns true when at least one was applied. */
export function applyFieldErrors<T extends FieldValues>(
  fieldErrors: Record<string, string>,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): boolean {
  let applied = false;
  for (const field of fields) {
    const message = fieldErrors[field];
    if (message) {
      setError(field, { type: 'server', message });
      applied = true;
    }
  }
  return applied;
}

export function toastError(error: unknown): void {
  const { message, requestId } = parseError(error);
  toast.error(message, { description: requestId ? `Request ID: ${requestId}` : undefined });
}
