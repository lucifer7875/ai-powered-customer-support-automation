import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { type Control, useForm } from 'react-hook-form';
import { redirect, useLoaderData, useNavigate } from 'react-router';

import { PasswordField } from '~/shared/components/form-fields';
import { Button } from '~/shared/components/ui/button';
import { Spinner } from '~/shared/components/ui/spinner';
import { APP, pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { apiPost } from '~/shared/lib/api';
import type { ChangePasswordInput } from '~/shared/lib/api-types';
import { getCurrentUser, logout } from '~/shared/lib/auth';
import { applyFieldErrors, parseError } from '~/shared/lib/errors';
import { matchesField, rules, showFirstError } from '~/shared/lib/validation';

import { AuthHeading } from '../components/auth-heading';
import { FormAlert } from '../components/form-alert';
import { PasswordChanged } from '../components/password-changed';
import { type ChangePasswordForm, CONFIRM_MISMATCH } from '../constants';

export const handle: RouteHandle = { breadcrumb: 'Set your password' };

export function meta() {
  return [{ title: pageTitle('Set your password') }];
}

const FIELD_ORDER = ['current_password', 'new_password', 'confirm_password'] as const;
const EMPTY: ChangePasswordForm = { current_password: '', new_password: '', confirm_password: '' };

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Only for a logged-in user whose password an admin set: no session goes to login,
 * a user who already chose their password goes to the home page.
 */
export async function clientLoader({ request }: { request: Request }) {
  let user;
  try {
    user = await getCurrentUser(request.signal);
  } catch {
    throw redirect(APP.loginPath);
  }
  if (!user.must_change_password) throw redirect(APP.homePath);
  return user;
}

/** Ends the session; a failure here does not matter (the cookies expire anyway). */
async function endSession() {
  try {
    await logout();
  } catch {
    // Nothing to do: the next login starts a fresh session.
  }
}

/** Temporary password, new password with the rule checklist, confirm. */
function SetPasswordFields({ control }: { control: Control<ChangePasswordForm> }) {
  return (
    <>
      <PasswordField
        control={control}
        name="current_password"
        label="Temporary password"
        description="The password from your email."
        autoComplete="current-password"
        rules={{ required: 'Enter the temporary password from your email' }}
        autoFocus
      />
      <PasswordField
        control={control}
        name="new_password"
        label="New password"
        autoComplete="new-password"
        rules={rules.password}
        checklist
      />
      <PasswordField
        control={control}
        name="confirm_password"
        label="Confirm new password"
        autoComplete="new-password"
        rules={{
          required: 'Enter the new password again',
          validate: matchesField<ChangePasswordForm>('new_password', CONFIRM_MISMATCH),
        }}
      />
    </>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description First login at `/set-password`: the temporary password from the email, a new
 * password with the live rule checklist, confirm. Success logs the user out and shows "Password
 * changed", then goes to login, where they log in with the new password (the server sends the
 * welcome email). The sidebar shell sends users here until this is done.
 */
export default function SetPassword() {
  const user = useLoaderData<typeof clientLoader>();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const form = useForm<ChangePasswordForm>({ defaultValues: EMPTY });
  const { isSubmitting } = form.formState;

  async function onSubmit(values: ChangePasswordForm) {
    setAlert(null);
    const body: ChangePasswordInput = {
      current_password: values.current_password,
      new_password: values.new_password,
    };
    try {
      await apiPost<void>('/api/auth/change-password', body);
    } catch (error) {
      const { code, message, fieldErrors } = parseError(error);
      if (code === 'INVALID_CURRENT_PASSWORD') {
        form.setError('current_password', { type: 'server', message }, { shouldFocus: true });
        return;
      }
      if (!applyFieldErrors(fieldErrors, form.setError, FIELD_ORDER)) setAlert(message);
      return;
    }
    await endSession();
    setDone(true);
  }

  async function onLogout() {
    await endSession();
    navigate(APP.loginPath, { replace: true });
  }

  if (done) return <PasswordChanged />;

  return (
    <div className="space-y-6">
      <AuthHeading
        title="Set your password"
        description={`Hi ${user.name}, your password was set by an admin. Choose your own to continue.`}
      />
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(onSubmit, showFirstError(form, FIELD_ORDER))}
      >
        <FormAlert message={alert} />
        <SetPasswordFields control={form.control} />
        <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
          {isSubmitting && <Spinner aria-hidden />}
          {isSubmitting ? 'Saving...' : 'Save password'}
        </Button>
      </form>
      <Button variant="ghost" className="w-full" onClick={onLogout}>
        <LogOut aria-hidden />
        Log out
      </Button>
    </div>
  );
}
