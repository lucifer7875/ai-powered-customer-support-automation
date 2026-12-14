import { useState } from 'react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { TextField } from '~/shared/components/form-fields';
import { Button } from '~/shared/components/ui/button';
import { Spinner } from '~/shared/components/ui/spinner';
import { APP, pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { apiPost } from '~/shared/lib/api';
import type { ForgotPasswordInput, MessageResponse } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError } from '~/shared/lib/errors';
import { rules } from '~/shared/lib/validation';

import { AuthHeading } from '../components/auth-heading';
import { FormAlert } from '../components/form-alert';

export const handle: RouteHandle = { breadcrumb: 'Forgot password' };

export function meta() {
  return [{ title: pageTitle('Forgot password') }];
}

function BackToLogin() {
  return (
    <Button asChild variant="ghost" className="w-full">
      <Link to={APP.loginPath}>
        <ArrowLeft aria-hidden />
        Back to login
      </Link>
    </Button>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Forgot password at `/forgot-password`: asks for the email, then always shows the
 * server's same "if an account exists, we sent a link" message (never reveals whether it exists).
 */
export default function ForgotPassword() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const form = useForm<ForgotPasswordInput>({ defaultValues: { email: '' } });
  const { isSubmitting } = form.formState;

  async function onSubmit(values: ForgotPasswordInput) {
    setAlert(null);
    try {
      const response = await apiPost<MessageResponse>('/api/auth/forgot-password', values);
      setSentMessage(response.message);
    } catch (error) {
      const { message, fieldErrors } = parseError(error);
      if (!applyFieldErrors(fieldErrors, form.setError, ['email'])) setAlert(message);
    }
  }

  if (sentMessage) {
    return (
      <div className="space-y-6 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground animate-pop">
          <MailCheck className="size-7" aria-hidden />
        </span>
        <div role="status" className="space-y-1.5">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Check your email</h1>
          <p className="text-sm text-muted-foreground">{sentMessage}</p>
        </div>
        <BackToLogin />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AuthHeading
        title="Forgot your password?"
        description="Enter your work email and we'll send you a link to set a new one."
      />
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <FormAlert message={alert} />
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          rules={rules.email}
          autoComplete="email"
          autoFocus
        />
        <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
          {isSubmitting && <Spinner aria-hidden />}
          {isSubmitting ? 'Sending...' : 'Send reset link'}
        </Button>
      </form>
      <BackToLogin />
    </div>
  );
}
