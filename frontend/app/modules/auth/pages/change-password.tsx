import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { PasswordField } from '~/shared/components/form-fields';
import { PageHeader } from '~/shared/components/page-header';
import { Button } from '~/shared/components/ui/button';
import { Card, CardContent } from '~/shared/components/ui/card';
import { Spinner } from '~/shared/components/ui/spinner';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { apiPost } from '~/shared/lib/api';
import type { ChangePasswordInput } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError, toastError } from '~/shared/lib/errors';
import { matchesField, rules, showFirstError } from '~/shared/lib/validation';

import { type ChangePasswordForm, CONFIRM_MISMATCH } from '../constants';

export const handle: RouteHandle = { breadcrumb: 'Change password' };

export function meta() {
  return [{ title: pageTitle('Change password') }];
}

const FIELD_ORDER = ['current_password', 'new_password', 'confirm_password'] as const;
const EMPTY: ChangePasswordForm = { current_password: '', new_password: '', confirm_password: '' };

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Change password at `/account/password` (user menu): current password, new password
 * with the live rule checklist, confirm. A wrong current password shows on that field; success
 * shows a toast (the server logs out the user's other sessions).
 */
export default function ChangePassword() {
  const form = useForm<ChangePasswordForm>({ defaultValues: EMPTY });
  const { isSubmitting } = form.formState;

  async function onSubmit(values: ChangePasswordForm) {
    const body: ChangePasswordInput = {
      current_password: values.current_password,
      new_password: values.new_password,
    };
    try {
      await apiPost<void>('/api/auth/change-password', body);
      form.reset(EMPTY);
      toast.success('Password changed', {
        description: 'You stay logged in here; your other sessions were logged out.',
      });
    } catch (error) {
      const { code, message, fieldErrors } = parseError(error);
      if (code === 'INVALID_CURRENT_PASSWORD') {
        form.setError('current_password', { type: 'server', message }, { shouldFocus: true });
        return;
      }
      if (!applyFieldErrors(fieldErrors, form.setError, FIELD_ORDER)) toastError(error);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Change password"
        description="Use a password you don't use anywhere else."
      />
      <Card className="max-w-lg">
        <CardContent>
          <form
            noValidate
            className="space-y-4"
            onSubmit={form.handleSubmit(onSubmit, showFirstError(form, FIELD_ORDER))}
          >
            <PasswordField
              control={form.control}
              name="current_password"
              label="Current password"
              autoComplete="current-password"
              rules={{ required: 'Enter your current password' }}
            />
            <PasswordField
              control={form.control}
              name="new_password"
              label="New password"
              autoComplete="new-password"
              rules={rules.password}
              checklist
            />
            <PasswordField
              control={form.control}
              name="confirm_password"
              label="Confirm new password"
              autoComplete="new-password"
              rules={{
                required: 'Enter the new password again',
                validate: matchesField<ChangePasswordForm>('new_password', CONFIRM_MISMATCH),
              }}
            />
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Spinner aria-hidden />}
              {isSubmitting ? 'Saving...' : 'Change password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
