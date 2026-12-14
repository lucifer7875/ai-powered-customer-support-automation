import type { ChangePasswordInput } from '~/shared/lib/api-types';

/** Login error codes from the auth service that get their own wording (others use the server message). */
export const LOGIN_ERROR_MESSAGES: Partial<Record<string, string>> = {
  ACCOUNT_DISABLED: 'Your account is disabled. Contact an admin to turn it back on.',
};

export const CONFIRM_MISMATCH = 'The passwords do not match';

/** Reset form: `token` comes from the email link, not from a field. */
export interface ResetPasswordForm {
  new_password: string;
  confirm_password: string;
}

/** Change form: the server gets `current_password` + `new_password`; confirm stays in the browser. */
export interface ChangePasswordForm extends ChangePasswordInput {
  confirm_password: string;
}
