import type { Control } from 'react-hook-form';

import { SelectField, SwitchField, TextField } from '~/shared/components/form-fields';
import { maxChars, rules } from '~/shared/lib/validation';

import type { UserForm } from '../constants';
import { PasswordChoiceFields } from './password-choice-fields';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Fields of the user sheet in screen order: name, email, role, then the first password
 * (create: typed or generated) or the active switch (edit). Your own account cannot be switched off.
 */
export function UserFields({
  control,
  isEdit,
  isSelf,
  roleOptions,
}: {
  control: Control<UserForm>;
  isEdit: boolean;
  isSelf: boolean;
  roleOptions: { value: string; label: string }[];
}) {
  return (
    <>
      <TextField
        control={control}
        name="name"
        label="Name"
        autoComplete="off"
        rules={{ required: 'Enter a name', maxLength: maxChars(120) }}
      />
      <TextField
        control={control}
        name="email"
        label="Email"
        type="email"
        autoComplete="off"
        rules={rules.email}
      />
      <SelectField
        control={control}
        name="role_id"
        label="Role"
        options={roleOptions}
        placeholder="Choose a role"
        rules={{ required: 'Choose a role' }}
      />
      {isEdit ? (
        <SwitchField
          control={control}
          name="is_active"
          label="Active"
          description={
            isSelf ? "You can't deactivate your own account." : 'Inactive users cannot log in.'
          }
          disabled={isSelf}
        />
      ) : (
        <PasswordChoiceFields control={control} />
      )}
    </>
  );
}
