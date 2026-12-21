import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { toast } from 'sonner';

import { apiPost } from '~/shared/lib/api';
import type { TicketDetail } from '~/shared/lib/api-types';
import { type ParsedError, parseError, toastError } from '~/shared/lib/errors';

export type TicketAction = 'approve' | 'reject' | 'resolve';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Sends a review action (`POST /api/tickets/{id}/<action>`, FE-007), then reloads the
 * page data. Returns null on success, or the parsed error so a form can show `fieldErrors`.
 * `INVALID_STATUS_TRANSITION` (someone else acted first) shows a toast and reloads the ticket.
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
      if (parsed.code === 'INVALID_STATUS_TRANSITION') await revalidate();
      return parsed;
    } finally {
      setBusy(null);
    }
  }

  return { send, busy };
}
