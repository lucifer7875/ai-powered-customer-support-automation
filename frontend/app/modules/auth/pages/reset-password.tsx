import { useEffect, useState } from 'react';
import { ArrowLeft, CircleCheck, LinkIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { PasswordField } from '~/shared/components/form-fields';
import { Button } from '~/shared/components/ui/button';
import { Spinner } from '~/shared/components/ui/spinner';
import { APP, pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { apiPost } from '~/shared/lib/api';
import type { ResetPasswordInput } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError } from '~/shared/lib/errors';
import { matchesField, rules, showFirstError } from '~/shared/lib/validation';

import { AuthHeading } from '../components/auth-heading';
import { FormAlert } from '../components/form-alert';
import { CONFIRM_MISMATCH, type ResetPasswordForm } from '../constants';

export const handle: RouteHandle = { breadcrumb: 'Reset password' };

export function meta() {
  // The reset token is in the URL: never send this page's address to another site.
  return [{ title: pageTitle('Reset password') }, { name: 'referrer', content: 'no-referrer' }];
}

const FIELD_ORDER = ['new_password', 'confirm_password'] as const;
// Time to see the check mark before going to the login screen.
const REDIRECT_DELAY_MS = 2500;

function InvalidLink() {
  return (
    <div className="space-y-6 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <LinkIcon className="size-7" aria-hidden />
      </span>
      <div role="alert" className="space-y-1.5">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Link not valid</h1>
        <p className="text-sm text-muted-foreground">
          This reset link has expired or was already used. Ask for a new one.
        </p>
      </div>
      <Button asChild className="w-full">
        <Link to="/forgot-password">Request a new link</Link>
      </Button>
    </div>
  );
}

function Done() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(
      () => navigate(APP.loginPath, { replace: true }),
      REDIRECT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="space-y-6 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground animate-pop">
        <CircleCheck className="size-8" aria-hidden />
      </span>
      <div role="status" className="space-y-1.5">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Password changed</h1>
        <p className="text-sm text-muted-foreground">
          You can now log in with your new password. Taking you to the login screen...
        </p>
      </div>
      <Button asChild className="w-full">
        <Link to={APP.loginPath} replace>
          Go to login
        </Link>
      </Button>
    </div>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Reset password at `/reset-password?token=...` (link from the email): new password
 * with the live rule checklist + confirm. A bad or used link shows "Link not valid" with a way to
 * ask for a new one; success shows a check mark, then goes to login.
 */
export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [status, setStatus] = useState<'form' | 'invalid' | 'done'>(token ? 'form' : 'invalid');
  const [alert, setAlert] = useState<string | null>(null);
  const form = useForm<ResetPasswordForm>({
    defaultValues: { new_password: '', confirm_password: '' },
  });
  const { isSubmitting } = form.formState;

  async function onSubmit(values: ResetPasswordForm) {
    setAlert(null);
    const body: ResetPasswordInput = { token, new_password: values.new_password };
    try {
      await apiPost<void>('/api/auth/reset-password', body);
      setStatus('done');
    } catch (error) {
      const { code, message, fieldErrors } = parseError(error);
      if (code === 'INVALID_RESET_TOKEN' || fieldErrors.token) {
        setStatus('invalid');
        return;
      }
      if (!applyFieldErrors(fieldErrors, form.setError, ['new_password'])) setAlert(message);
    }
  }

  if (status === 'invalid') return <InvalidLink />;
  if (status === 'done') return <Done />;

  return (
    <div className="space-y-6">
      <AuthHeading
        title="Set a new password"
        description="Choose a password you don't use anywhere else."
      />
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(onSubmit, showFirstError(form, FIELD_ORDER))}
      >
        <FormAlert message={alert} />
        <PasswordField
          control={form.control}
          name="new_password"
          label="New password"
          autoComplete="new-password"
          rules={rules.password}
          checklist
          autoFocus
        />
        <PasswordField
          control={form.control}
          name="confirm_password"
          label="Confirm new password"
          autoComplete="new-password"
          rules={{
            required: 'Enter the new password again',
            validate: matchesField<ResetPasswordForm>('new_password', CONFIRM_MISMATCH),
          }}
        />
        <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
          {isSubmitting && <Spinner aria-hidden />}
          {isSubmitting ? 'Saving...' : 'Save new password'}
        </Button>
      </form>
      <Button asChild variant="ghost" className="w-full">
        <Link to={APP.loginPath}>
          <ArrowLeft aria-hidden />
          Back to login
        </Link>
      </Button>
    </div>
  );
}
