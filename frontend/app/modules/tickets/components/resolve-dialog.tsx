import { useForm } from 'react-hook-form';

import { ConfirmDialog } from '~/shared/components/confirm-dialog';
import { TextareaField } from '~/shared/components/form-fields';
import { validationMessages } from '~/shared/constants/messages';
import { applyFieldErrors } from '~/shared/lib/errors';
import type { ParsedError } from '~/shared/lib/errors';

import { RESOLVE_MESSAGE_MAX } from '../constants';

interface ResolveForm {
  message: string;
}

const MESSAGE_RULES = {
  validate: (value: string) =>
    value.trim().length <= RESOLVE_MESSAGE_MAX || validationMessages.maxLength(RESOLVE_MESSAGE_MAX),
};

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-22
 * @updated 2026-12-22
 * @description Mark a ticket resolved; the customer is emailed. With `withMessage` (escalated or
 * rejected tickets, which have no approved AI reply) the reviewer may write a message: when filled
 * it is emailed, when empty the customer gets a short "resolved" email. A server
 * `field_errors.message` shows on the field; the dialog closes only on success.
 */
export function ResolveDialog({
  open,
  onOpenChange,
  busy,
  withMessage,
  onResolve,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  withMessage: boolean;
  /** Sends the optional message; resolves to null on success or the server error. */
  onResolve: (message?: string) => Promise<ParsedError | null>;
}) {
  const form = useForm<ResolveForm>({ defaultValues: { message: '' } });

  async function submit({ message }: ResolveForm) {
    const text = message.trim();
    const error = await onResolve(text === '' ? undefined : text);
    if (error) {
      applyFieldErrors(error.fieldErrors, form.setError, ['message']);
      return;
    }
    form.reset();
    onOpenChange(false);
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Mark this ticket resolved?"
      description={
        withMessage
          ? 'Write a message to email it to the customer. Leave it empty to send a short "your request is resolved" email.'
          : 'The customer gets a short "your request is resolved" email.'
      }
      confirmLabel="Mark resolved"
      busy={busy}
      onConfirm={() => void form.handleSubmit(submit)()}
    >
      {withMessage && (
        <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)}>
          <TextareaField
            control={form.control}
            name="message"
            label="Message to the customer (optional)"
            rows={5}
            maxLength={RESOLVE_MESSAGE_MAX}
            rules={MESSAGE_RULES}
          />
        </form>
      )}
    </ConfirmDialog>
  );
}
