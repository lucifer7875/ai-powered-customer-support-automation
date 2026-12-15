import { type Control, type FieldValues, type Path, useWatch } from 'react-hook-form';

import { PasswordField, SwitchField } from '~/shared/components/form-fields';
import { rules } from '~/shared/lib/validation';

/** Password rules that apply only while "Generate a password" is off. */
const PASSWORD_RULES = {
  validate: {
    // `values` is the whole form; only `generate_password` is read.
    policy: (value: unknown, values: FieldValues) => {
      if (values.generate_password) return true;
      if (!value) return rules.password.required;
      return rules.password.validate.policy(String(value));
    },
  },
};

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description "Generate a password" switch; while it is off, a password field with the live rule
 * checklist. Used by Add user and Reset password. The form needs `generate_password` and
 * `password`; the password is checked only while the switch is off.
 */
export function PasswordChoiceFields<T extends FieldValues>({ control }: { control: Control<T> }) {
  // Field names typed for the generic form (both exist on every form that uses this component).
  const generateName = 'generate_password' as Path<T>;
  const passwordName = 'password' as Path<T>;
  const generate = useWatch({ control, name: generateName }) as boolean;

  return (
    <>
      <SwitchField
        control={control}
        name={generateName}
        label="Generate a password"
        description="A strong password is created for you."
      />
      {!generate && (
        <PasswordField
          control={control}
          name={passwordName}
          label="Password"
          autoComplete="new-password"
          rules={PASSWORD_RULES}
          required
          checklist
        />
      )}
      <p className="text-sm text-muted-foreground">
        The password is emailed to the user, who must change it at the next login.
      </p>
    </>
  );
}
