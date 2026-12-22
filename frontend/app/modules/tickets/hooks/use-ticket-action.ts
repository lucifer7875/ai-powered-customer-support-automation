import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { toast } from 'sonner';

import { apiPost } from '~/shared/lib/api';
import type { TicketDetail } from '~/shared/lib/api-types';
import { type ParsedError, parseError, toastError } from '~/shared/lib/errors';

export type TicketAction = 'approve' | 'reject' | 'resolve' | 'rerun';

/** Someone else acted first, or the AI state changed: show the toast and reload the ticket. */
const STALE_CODES = ['INVALID_STATUS_TRANSITION', 'RERUN_NOT_ALLOWED'];

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-22
 * @description Sends a review action or "Retry AI" (`POST /api/tickets/{id}/<action>`, FE-007,
 * FE-010), then reloads the page data. Returns null on success, or the parsed error so a form can show `fieldErrors`.
 * `INVALID_STATUS_TRANSITION` / `RERUN_NOT_ALLOWED` (someone else acted first) show a toast and
 * reload the ticket.
 */
export function useTicketAction(ticketId: number) {
  const { revalidate } = useRevalidator();
  const [busy, setBusy] = useState<TicketAction | null>(null);

  async function send(
    action: TicketAction,
    body: unknown,
    successMessage: string,
  ): Promise<ParsedError | null> {
    setBusy(action);
    try {
      await apiPost<TicketDetail>(`/api/tickets/${ticketId}/${action}`, body);
      toast.success(successMessage);
      await revalidate();
      return null;
    } catch (error) {
      const parsed = parseError(error);
      if (Object.keys(parsed.fieldErrors).length === 0) toastError(error);
      if (STALE_CODES.includes(parsed.code)) await revalidate();
      return parsed;
    } finally {
      setBusy(null);
    }
  }

  return { send, busy };
}
