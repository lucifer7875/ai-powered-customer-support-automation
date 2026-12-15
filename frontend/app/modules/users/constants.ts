import type { PasswordChoiceInput, Role, User } from '~/shared/lib/api-types';

/** URL filters of `/users` that are sent to `GET /api/users` as they are. */
export const USER_FILTERS = ['role_id', 'is_active'] as const;

export const ACTIVE_FILTER_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

/** Form values of the user sheet. `role_id` is a string because the select works with strings. */
export interface UserForm {
  name: string;
  email: string;
  role_id: string;
  is_active: boolean;
  /** Create only: true = the server generates the first password. */
  generate_password: boolean;
  /** Create only, when not generated: 8-15 chars, upper, lower, number, special. */
  password: string;
}

export const EMPTY_USER_FORM: UserForm = {
  name: '',
  email: '',
  role_id: '',
  is_active: true,
  generate_password: false,
  password: '',
};

/** Form of the Super Admin "Reset password" sheet. */
export interface ResetPasswordForm {
  generate_password: boolean;
  password: string;
}

export const EMPTY_RESET_FORM: ResetPasswordForm = { generate_password: true, password: '' };

/** Body for `POST /api/users` / `.../reset-password`: the typed password, or ask for one. */
export function passwordChoice(values: ResetPasswordForm): PasswordChoiceInput {
  if (values.generate_password) return { generate_password: true };
  return { password: values.password };
}

/** Form values for editing an existing user (no password: it changes through the password flows). */
export function userToForm(user: User): UserForm {
  return {
    name: user.name,
    email: user.email,
    role_id: String(user.role.id),
    is_active: user.is_active,
    generate_password: false,
    password: '',
  };
}

/**
 * Role choices for the user form. The Super Admin role is offered only to a Super Admin (the server
 * refuses it for anyone else too); a user who already has it keeps seeing it.
 */
export function roleOptions(roles: Role[], actorIsSuperAdmin: boolean, currentRoleId?: number) {
  return roles
    .filter((role) => !role.is_system || actorIsSuperAdmin || role.id === currentRoleId)
    .map((role) => ({ value: String(role.id), label: role.name }));
}
