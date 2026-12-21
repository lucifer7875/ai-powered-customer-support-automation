import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { TextareaField, TextField } from '~/shared/components/form-fields';
import { PageHeader } from '~/shared/components/page-header';
import { FormAlert } from '~/shared/components/reveal';
import { Button } from '~/shared/components/ui/button';
import { Card, CardContent } from '~/shared/components/ui/card';
import { Spinner } from '~/shared/components/ui/spinner';
import { pageTitle } from '~/shared/constants/app';
import { validationMessages } from '~/shared/constants/messages';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { apiPost } from '~/shared/lib/api';
import type { TicketCreateInput, TicketDetail } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError, toastError } from '~/shared/lib/errors';
import { maxChars, rules, showFirstError } from '~/shared/lib/validation';

import { EMPTY_TICKET_FORM, TICKET_LIMITS, type TicketForm } from '../constants';

export const handle: RouteHandle = {
  breadcrumb: 'New ticket',
  parent: { label: 'Tickets', to: '/tickets' },
  permission: 'tickets.create',
};

export function meta() {
  return [{ title: pageTitle('New ticket') }];
}

const ORDER = ['customer_name', 'customer_email', 'subject', 'body'] as const;
const { subject, body } = TICKET_LIMITS;

// Same rules as the server (`TicketCreate`); the server checks them again.
const FIELD_RULES = {
  customer_name: {
    required: validationMessages.required('Customer name'),
    maxLength: maxChars(TICKET_LIMITS.customer_name),
  },
  subject: {
    required: validationMessages.required('Subject'),
    minLength: {
      value: subject.min,
      message: validationMessages.lengthBetween(subject.min, subject.max),
    },
  },
  body: {
    required: validationMessages.required('Message'),
    minLength: { value: body.min, message: validationMessages.lengthBetween(body.min, body.max) },
  },
} as const;

/** Trim spaces like the server does, so the counters and rules match what is saved. */
const trimmed = (values: TicketForm): TicketCreateInput => ({
  customer_name: values.customer_name.trim(),
  customer_email: values.customer_email.trim(),
  subject: values.subject.trim(),
  body: values.body.trim(),
});

/** The four ticket fields. */
function TicketFields({ form }: { form: ReturnType<typeof useForm<TicketForm>> }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        control={form.control}
        name="customer_name"
        label="Customer name"
        rules={FIELD_RULES.customer_name}
        autoComplete="off"
        autoFocus
      />
      <TextField
        control={form.control}
        name="customer_email"
        label="Customer email"
        type="email"
        rules={rules.email}
        autoComplete="off"
      />
      <div className="sm:col-span-2">
        <TextField
          control={form.control}
          name="subject"
          label="Subject"
          rules={{ ...FIELD_RULES.subject, maxLength: maxChars(subject.max) }}
        />
      </div>
      <div className="sm:col-span-2">
        <TextareaField
          control={form.control}
          name="body"
          label="Message"
          rows={8}
          maxLength={body.max}
          rules={FIELD_RULES.body}
          description="The customer's words. The AI reads this to classify and answer."
        />
      </div>
    </div>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-21
 * @description Create ticket at `/tickets/new` (FE-004). `POST /api/tickets` starts the AI run on
 * the server; on success we open the ticket, where the live progress shows. Server field errors
 * (422) go on the matching field; other errors show above the buttons and as a toast.
 */
export default function NewTicket() {
  const navigate = useNavigate();
  const form = useForm<TicketForm>({ defaultValues: EMPTY_TICKET_FORM });
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(values: TicketForm) {
    setFormError(null);
    try {
      const ticket = await apiPost<TicketDetail>('/api/tickets', trimmed(values));
      toast.success('Ticket created', { description: 'The AI is working on it now.' });
      await navigate(`/tickets/${ticket.id}`, { viewTransition: true });
    } catch (error) {
      const parsed = parseError(error);
      if (applyFieldErrors(parsed.fieldErrors, form.setError, ORDER)) return;
      setFormError(parsed.message);
      toastError(error);
    }
  }

  const submitting = form.formState.isSubmitting;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="New ticket"
        description="Log a customer request. The AI classifies it and drafts a reply."
      />
      <Card>
        <CardContent>
          <form
            noValidate
            onSubmit={form.handleSubmit(submit, showFirstError(form, ORDER))}
            className="space-y-6"
          >
            <TicketFields form={form} />
            <FormAlert message={formError} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" asChild>
                <Link to="/tickets" viewTransition>
                  Cancel
                </Link>
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Spinner />}
                Create ticket
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
