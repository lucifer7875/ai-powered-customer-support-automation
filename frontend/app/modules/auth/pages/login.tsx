import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, redirect, useNavigate, useSearchParams } from 'react-router';

import { PasswordField, TextField } from '~/shared/components/form-fields';
import { Button } from '~/shared/components/ui/button';
import { Spinner } from '~/shared/components/ui/spinner';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { apiPost } from '~/shared/lib/api';
import type { CurrentUser, LoginInput } from '~/shared/lib/api-types';
import { getCurrentUser, safeRedirectPath } from '~/shared/lib/auth';
import { applyFieldErrors, parseError } from '~/shared/lib/errors';
import { cn } from '~/shared/lib/utils';
import { rules, showFirstError } from '~/shared/lib/validation';

import { AuthHeading } from '../components/auth-heading';
import { FormAlert } from '../components/form-alert';
import { LOGIN_ERROR_MESSAGES } from '../constants';

export const handle: RouteHandle = { breadcrumb: 'Log in' };

export function meta() {
  return [{ title: pageTitle('Log in') }];
}

const FIELD_ORDER = ['email', 'password'] as const;

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Already logged in (or the session can be renewed): skip the form and go straight to
 * `redirectTo` (internal paths only) or the home page.
 */
export async function clientLoader({ request }: { request: Request }) {
  try {
    await getCurrentUser(request.signal);
  } catch {
    // No session (or the auth service is down): show the form.
    return null;
  }
  throw redirect(safeRedirectPath(new URL(request.url).searchParams.get('redirectTo')));
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Login at `/login`: email + password. Wrong credentials show an alert and shake the
 * card; a locked or disabled account gets its own message. Success goes to `redirectTo` (internal
 * paths only) or the home page.
 */
export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [alert, setAlert] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const form = useForm<LoginInput>({ defaultValues: { email: '', password: '' } });
  const { isSubmitting } = form.formState;

  async function onSubmit(values: LoginInput) {
    setAlert(null);
    try {
      await apiPost<CurrentUser>('/api/auth/login', values);
      navigate(safeRedirectPath(searchParams.get('redirectTo')), { replace: true });
    } catch (error) {
      const { code, message, fieldErrors } = parseError(error);
      if (applyFieldErrors(fieldErrors, form.setError, FIELD_ORDER)) return;
      setAlert(LOGIN_ERROR_MESSAGES[code] ?? message);
      if (code === 'INVALID_CREDENTIALS') setShaking(true);
    }
  }

  return (
    <div
      className={cn('space-y-6', shaking && 'animate-shake')}
      onAnimationEnd={() => setShaking(false)}
    >
      <AuthHeading title="Welcome back" description="Log in to your support workspace." />
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(onSubmit, showFirstError(form, FIELD_ORDER))}
      >
        <FormAlert message={alert} />
        <div className="animate-in fade-in-0 slide-in-from-bottom-2 delay-100 duration-500 fill-mode-both">
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            rules={rules.email}
            autoComplete="email"
            autoFocus
          />
        </div>
        <div className="space-y-2 animate-in fade-in-0 slide-in-from-bottom-2 delay-200 duration-500 fill-mode-both">
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            autoComplete="current-password"
            rules={{ required: 'Enter your password' }}
          />
          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>
        <Button
          type="submit"
          className="h-10 w-full animate-in fade-in-0 slide-in-from-bottom-2 delay-300 duration-500 fill-mode-both"
          disabled={isSubmitting}
        >
          {isSubmitting && <Spinner aria-hidden />}
          {isSubmitting ? 'Logging in...' : 'Log in'}
        </Button>
      </form>
    </div>
  );
}
