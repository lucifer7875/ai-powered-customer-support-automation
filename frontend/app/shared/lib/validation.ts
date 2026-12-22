import {
  type FieldValues,
  get,
  type Path,
  type SubmitErrorHandler,
  type UseFormReturn,
  type Validate,
} from 'react-hook-form';

import { validationMessages } from '~/shared/constants/messages';

export interface PasswordRule {
  key: 'length' | 'upper' | 'lower' | 'number' | 'special';
  label: string;
  test: (value: string) => boolean;
}

/**
 * Password policy, identical to the auth service (BE-021, `app/core/password_policy.py`): 8-15
 * characters, 1 uppercase, 1 lowercase, 1 number, 1 special. Drives `rules.password` and the checklist.
 */
export const PASSWORD_RULES: readonly PasswordRule[] = [
  { key: 'length', label: '8-15 characters', test: (v) => v.length >= 8 && v.length <= 15 },
  { key: 'upper', label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { key: 'lower', label: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },
  { key: 'number', label: 'One number', test: (v) => /\d/.test(v) },
  { key: 'special', label: 'One special character', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export const PASSWORD_POLICY_MESSAGE = 'Password does not meet all requirements';

/** `maxLength` rule with the standard "Use at most N characters" message. */
export function maxChars(value: number) {
  return { value, message: validationMessages.maxLength(value) };
}

/**
 * Required + length rule checked on the trimmed text, because the server trims before it checks:
 * "  ab  " is 2 characters there, so it must fail here too (FE-010).
 */
export function trimmedLength(label: string, limits: { min: number; max: number }) {
  return {
    required: validationMessages.required(label),
    validate: (value: string) => {
      const length = value.trim().length;
      // Only spaces counts as empty, like on the server.
      if (length === 0) return validationMessages.required(label);
      if (length >= limits.min && length <= limits.max) return true;
      return validationMessages.lengthBetween(limits.min, limits.max);
    },
  };
}

/** React Hook Form rule presets that mirror the server rules. */
export const rules = {
  email: {
    required: 'Enter your email address',
    maxLength: { value: 254, message: validationMessages.emailTooLong },
    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: validationMessages.emailInvalid },
  },
  /** A new password (reset, change, user create): the full policy. */
  password: {
    required: 'Enter a password',
    validate: {
      policy: (value: string) =>
        PASSWORD_RULES.every((rule) => rule.test(value)) || PASSWORD_POLICY_MESSAGE,
    },
  },
} as const;

/** `validate` rule: the value must equal another field's value (e.g. confirm password). */
export function matchesField<T extends FieldValues>(
  field: keyof T,
  message: string,
): Validate<string, T> {
  return (value, values) => value === values[field] || message;
}

/**
 * `handleSubmit` invalid handler (used by every create / edit form): only the
 * first invalid field in `order` (the on-screen order) keeps its error, so each submit reveals one
 * message. RHF then focuses that field and re-validates it on change, clearing it once valid.
 */
export function showFirstError<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, 'clearErrors'>,
  order: readonly Path<T>[],
): SubmitErrorHandler<T> {
  return (errors) => {
    const first = order.find((name) => get(errors, name));
    if (first) form.clearErrors(order.filter((name) => name !== first));
  };
}
