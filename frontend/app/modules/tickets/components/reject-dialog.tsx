import { useForm } from 'react-hook-form';

import { ConfirmDialog } from '~/shared/components/confirm-dialog';
import { TextareaField } from '~/shared/components/form-fields';
import { validationMessages } from '~/shared/constants/messages';
import { applyFieldErrors } from '~/shared/lib/errors';
import type { ParsedError } from '~/shared/lib/errors';

import { REJECT_REASON } from '../constants';

interface RejectForm {
  reason: string;
}

const REASON_RULES = {
  validate: (value: string) => {
    const length = value.trim().length;
    return (
      (length >= REJECT_REASON.min && length <= REJECT_REASON.max) ||
      validationMessages.lengthBetween(REJECT_REASON.min, REJECT_REASON.max)
    );
  },
};

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Reject the AI draft with a reason of 5-500 characters (FE-007). A server
 * `field_errors.reason` shows on the field; the dialog closes only on success.
 */
export function RejectDialog({
  open,
  onOpenChange,
  busy,
  onReject,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  /** Sends the reason; resolves to null on success or the server error. */
  onReject: (reason: string) => Promise<ParsedError | null>;
}) {
  const form = useForm<RejectForm>({ defaultValues: { reason: '' } });

  async function submit({ reason }: RejectForm) {
    const error = await onReject(reason.trim());
    if (error) {
      applyFieldErrors(error.fieldErrors, form.setError, ['reason']);
      return;
    }
    form.reset();
    onOpenChange(false);
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Reject this draft?"
      description="The reply is not sent. Tell the team what was wrong with it."
      confirmLabel="Reject draft"
      destructive
      busy={busy}
      onConfirm={() => void form.handleSubmit(submit)()}
    >
      <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)}>
        <TextareaField
          control={form.control}
          name="reason"
          label="Reason"
          rows={3}
          maxLength={REJECT_REASON.max}
          rules={REASON_RULES}
          required
        />
      </form>
    </ConfirmDialog>
  );
}
