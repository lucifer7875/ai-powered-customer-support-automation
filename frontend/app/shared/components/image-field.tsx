import { useId } from 'react';
import { Controller, type FieldValues } from 'react-hook-form';

import { FileUpload, type FileValue } from '~/shared/components/file-upload';
import { type BaseProps, isRequired } from '~/shared/components/form-field-shell';
import { FieldMessage } from '~/shared/components/reveal';
import type { UploadPurpose } from '~/shared/constants/image-rules';

export function ImageField<T extends FieldValues>({
  control,
  name,
  label,
  disabled,
  purpose,
  rules,
  required,
}: BaseProps<T> & { purpose: UploadPurpose }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <div>
          <FileUpload
            label={label}
            required={isRequired({ required, rules })}
            purpose={purpose}
            disabled={disabled}
            value={(field.value as FileValue | null) ?? null}
            onChange={field.onChange}
          />
          <FieldMessage id={`${id}-error`} message={fieldState.error?.message} />
        </div>
      )}
    />
  );
}
