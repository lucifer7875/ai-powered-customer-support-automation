// Building blocks shared by the form field components (form-fields.tsx and the *-field.tsx files).
// Screens import fields from `~/shared/components/form-fields`, not from this file.
import type { FieldPath, FieldValues, Control, RegisterOptions } from 'react-hook-form';

import { FieldMessage } from '~/shared/components/reveal';
import { RequiredMark } from '~/shared/components/required-mark';
import { Field, FieldDescription, FieldLabel } from '~/shared/components/ui/field';

export interface BaseProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  rules?: RegisterOptions<T, FieldPath<T>>;
  description?: string;
  disabled?: boolean;
  /** Shows the required mark; defaults to `!!rules.required`. Set it when a `validate` rule makes the field required. */
  required?: boolean;
}

export const isRequired = <T extends FieldValues>({
  required,
  rules,
}: Pick<BaseProps<T>, 'required' | 'rules'>) => required ?? !!rules?.required;

/** Label + control + description + animated error, wired for a11y (aria-invalid / describedby). */
export function Shell({
  id,
  label,
  required,
  description,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  description?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <Field data-invalid={!!error} className="gap-0">
      {/* The mark sits outside <label> so the label text (and accessible name) stays clean. */}
      <div className="mb-2 flex gap-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {required && <RequiredMark />}
      </div>
      {children}
      {description && (
        <FieldDescription id={`${id}-desc`} className="pt-1.5">
          {description}
        </FieldDescription>
      )}
      <FieldMessage id={`${id}-error`} message={error} />
    </Field>
  );
}

export const describedBy = (id: string, error?: string, description?: string) =>
  [description && `${id}-desc`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

export interface Option {
  value: string;
  label: string;
  /** Extra display data for custom renders, e.g. a colour hex. */
  hint?: string;
}
