import { useId } from 'react';
import { Controller, type FieldValues } from 'react-hook-form';

import {
  type BaseProps,
  describedBy,
  isRequired,
  Shell,
} from '~/shared/components/form-field-shell';
import { PasswordChecklist } from '~/shared/components/password-checklist';
import { PasswordInput } from '~/shared/components/password-input';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Password field with show / hide. `checklist` adds the live policy checklist under it
 * (new passwords: reset, change, user create); `autoComplete` tells password managers which it is.
 */
export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  required,
  description,
  disabled,
  autoComplete,
  autoFocus,
  checklist = false,
}: BaseProps<T> & {
  autoComplete: 'current-password' | 'new-password';
  autoFocus?: boolean;
  checklist?: boolean;
}) {
  const id = useId();
  const req = isRequired({ required, rules });
  const checklistId = `${id}-rules`;
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const value = (field.value as string | null) ?? '';
        // Screen readers hear the error / description and, for new passwords, the rule list.
        const described =
          [describedBy(id, error, description), checklist ? checklistId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;
        return (
          <Shell id={id} label={label} required={req} description={description} error={error}>
            <PasswordInput
              id={id}
              autoComplete={autoComplete}
              autoFocus={autoFocus}
              disabled={disabled}
              className="h-9"
              aria-invalid={!!fieldState.error}
              aria-required={req || undefined}
              aria-describedby={described}
              {...field}
              value={value}
            />
            {checklist && <PasswordChecklist id={checklistId} value={value} />}
          </Shell>
        );
      }}
    />
  );
}
