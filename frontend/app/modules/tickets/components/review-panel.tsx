import { Check, Pencil, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { ConfirmDialog } from '~/shared/components/confirm-dialog';
import { TextareaField } from '~/shared/components/form-fields';
import { StatusBadge } from '~/shared/components/status-badge';
import { Button } from '~/shared/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/shared/components/ui/card';
import { Spinner } from '~/shared/components/ui/spinner';
import { validationMessages } from '~/shared/constants/messages';
import { useAuth } from '~/shared/hooks/use-auth';
import type { TicketDetail, TicketReply } from '~/shared/lib/api-types';
import { applyFieldErrors } from '~/shared/lib/errors';

import { REPLY_MAX, reviewActions } from '../constants';
import { useTicketAction } from '../hooks/use-ticket-action';
import { RejectDialog } from './reject-dialog';
import { ResolveDialog } from './resolve-dialog';

type Dialog = 'approve' | 'reject' | 'resolve' | null;

/** The sent text once approved, else the AI draft; plus what the reviewer did. */
function ReplyText({ reply }: { reply: TicketReply }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {reply.review_action === 'APPROVED' && <StatusBadge label="Approved" tone="success" />}
        {reply.review_action === 'REJECTED' && <StatusBadge label="Rejected" tone="danger" />}
        {reply.edited && <StatusBadge label="Edited" tone="neutral" />}
      </div>
      <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
        {reply.final_body ?? reply.draft_body}
      </p>
      {reply.reject_reason && (
        <p className="text-sm text-muted-foreground">Reason: {reply.reject_reason}</p>
      )}
    </div>
  );
}

/** Edit mode: change the draft, then approve the edited text. */
function EditForm({
  reply,
  busy,
  onCancel,
  onApprove,
}: {
  reply: TicketReply;
  busy: boolean;
  onCancel: () => void;
  onApprove: (body: string) => Promise<Record<string, string> | null>;
}) {
  const form = useForm<{ body: string }>({ defaultValues: { body: reply.draft_body } });

  async function submit({ body }: { body: string }) {
    const fieldErrors = await onApprove(body.trim());
    if (fieldErrors) applyFieldErrors(fieldErrors, form.setError, ['body']);
  }

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(event) => void form.handleSubmit(submit)(event)}
    >
      <TextareaField
        control={form.control}
        name="body"
        label="Reply"
        rows={10}
        maxLength={REPLY_MAX}
        rules={{
          validate: (value: string) =>
            value.trim().length > 0 || validationMessages.required('Reply'),
        }}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner />}
          Approve edited reply
        </Button>
      </div>
    </form>
  );
}

/** Approve / Edit / Reject for a draft, or Resolve; each by the ticket's status. */
function ActionButtons({
  ticket,
  onEdit,
  onOpen,
}: {
  ticket: TicketDetail;
  onEdit: () => void;
  onOpen: (dialog: Dialog) => void;
}) {
  const { canReview, canResolve } = reviewActions(ticket.status);
  if (!canReview && !canResolve) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {canReview && (
        <>
          <Button onClick={() => onOpen('approve')}>
            <Check aria-hidden />
            Approve
          </Button>
          <Button variant="outline" onClick={onEdit}>
            <Pencil aria-hidden />
            Edit
          </Button>
          <Button variant="outline" onClick={() => onOpen('reject')}>
            <X aria-hidden />
            Reject
          </Button>
        </>
      )}
      {canResolve && (
        <Button variant="outline" onClick={() => onOpen('resolve')}>
          Mark resolved
        </Button>
      )}
    </div>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-22
 * @description Draft reply and review actions (FE-007): approve as-is (confirm), edit then approve,
 * reject with a reason, resolve (escalated / rejected tickets may add a message for the customer;
 * the server emails the approved reply and the resolve email). Buttons show only with `tickets.review` and by ticket status; the
 * server decides `edited` and refuses invalid moves (409, then the page reloads).
 */
export function ReviewPanel({ ticket }: { ticket: TicketDetail }) {
  const { can } = useAuth();
  const { send, busy } = useTicketAction(ticket.id);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [editing, setEditing] = useState(false);
  const reply = ticket.reply;
  const canAct = can('tickets.review');

  async function approve(body?: string) {
    const error = await send(
      'approve',
      body === undefined ? undefined : { body },
      'Reply approved and emailed to the customer',
    );
    if (!error) {
      setEditing(false);
      setDialog(null);
    }
    return error ? error.fieldErrors : null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{reply ? 'Draft reply' : 'Reply'}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {!reply && <p className="text-sm text-muted-foreground">No AI draft for this ticket.</p>}
        {reply && editing && (
          <EditForm
            reply={reply}
            busy={busy === 'approve'}
            onCancel={() => setEditing(false)}
            onApprove={approve}
          />
        )}
        {reply && !editing && <ReplyText reply={reply} />}
        {ticket.resolution_message && (
          <div className="space-y-1">
            <h3 className="text-sm font-medium">Message sent on resolve</h3>
            <p className="text-sm break-words whitespace-pre-wrap">{ticket.resolution_message}</p>
          </div>
        )}
        {canAct && !editing && (
          <ActionButtons ticket={ticket} onEdit={() => setEditing(true)} onOpen={setDialog} />
        )}
      </CardContent>
      <ConfirmDialog
        open={dialog === 'approve'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Approve this reply?"
        description="The draft is approved as it is. Use Edit first to change it."
        confirmLabel="Approve reply"
        busy={busy === 'approve'}
        onConfirm={() => void approve()}
      />
      <RejectDialog
        open={dialog === 'reject'}
        onOpenChange={(open) => !open && setDialog(null)}
        busy={busy === 'reject'}
        onReject={(reason) => send('reject', { reason }, 'Draft rejected')}
      />
      <ResolveDialog
        open={dialog === 'resolve'}
        onOpenChange={(open) => !open && setDialog(null)}
        busy={busy === 'resolve'}
        withMessage={ticket.status !== 'APPROVED'}
        onResolve={(message) =>
          send('resolve', message ? { message } : undefined, 'Ticket resolved and customer emailed')
        }
      />
    </Card>
  );
}
