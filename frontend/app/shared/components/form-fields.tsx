import { useId } from 'react';
import { Controller, type FieldValues } from 'react-hook-form';

import {
  type BaseProps,
  describedBy,
  isRequired,
  type Option,
  Shell,
} from '~/shared/components/form-field-shell';
import { Input } from '~/shared/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/shared/components/ui/select';
import { Switch } from '~/shared/components/ui/switch';
import { Textarea } from '~/shared/components/ui/textarea';
import { cn } from '~/shared/lib/utils';
import { maxChars } from '~/shared/lib/validation';

// One import path for every form field: `~/shared/components/form-fields`.
export type { Option } from '~/shared/components/form-field-shell';
export { CheckListField } from '~/shared/components/check-list-field';
export { ImageField } from '~/shared/components/image-field';
export { PasswordField } from '~/shared/components/password-field';
export { TagsField } from '~/shared/components/tags-field';

export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  required,
  description,
  disabled,
  type = 'text',
  placeholder,
  autoFocus,
  autoComplete,
  transform,
}: BaseProps<T> & {
  type?: 'text' | 'email' | 'tel' | 'url' | 'date';
  placeholder?: string;
  autoFocus?: boolean;
  /** e.g. `email`, `name`: lets browsers and password managers fill the field. */
  autoComplete?: string;
  transform?: (value: string) => string;
}) {
  const id = useId();
  const req = isRequired({ required, rules });
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <Shell
          id={id}
          label={label}
          required={req}
          description={description}
          error={fieldState.error?.message}
        >
          <Input
            id={id}
            type={type}
            placeholder={placeholder}
            autoFocus={autoFocus}
            autoComplete={autoComplete}
            disabled={disabled}
            className="h-9"
            aria-invalid={!!fieldState.error}
            aria-required={req || undefined}
            aria-describedby={describedBy(id, fieldState.error?.message, description)}
            {...field}
            value={(field.value as string | null) ?? ''}
            onChange={(e) => field.onChange(transform ? transform(e.target.value) : e.target.value)}
          />
        </Shell>
      )}
    />
  );
}

export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  required,
  description,
  disabled,
  step = 1,
  min,
  max,
  placeholder,
}: BaseProps<T> & { step?: number; min?: number; max?: number; placeholder?: string }) {
  const id = useId();
  const req = isRequired({ required, rules });
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <Shell
          id={id}
          label={label}
          required={req}
          description={description}
          error={fieldState.error?.message}
        >
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            step={step}
            min={min}
            max={max}
            placeholder={placeholder}
            disabled={disabled}
            className="h-9"
            aria-invalid={!!fieldState.error}
            aria-required={req || undefined}
            aria-describedby={describedBy(id, fieldState.error?.message, description)}
            name={field.name}
            ref={field.ref}
            onBlur={field.onBlur}
            value={field.value === null || field.value === undefined ? '' : String(field.value)}
            onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
          />
        </Shell>
      )}
    />
  );
}

export function TextareaField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  required,
  description,
  disabled,
  rows = 4,
  maxLength,
  placeholder,
}: BaseProps<T> & {
  rows?: number;
  placeholder?: string;
  /** Shows a `count/max` counter under the box (bottom right) and rejects longer text on submit. */
  maxLength?: number;
}) {
  const id = useId();
  const req = isRequired({ required, rules });
  const allRules = maxLength ? { ...rules, maxLength: maxChars(maxLength) } : rules;
  return (
    <Controller
      control={control}
      name={name}
      rules={allRules}
      render={({ field, fieldState }) => {
        const value = (field.value as string | null) ?? '';
        return (
          <Shell
            id={id}
            label={label}
            required={req}
            description={description}
            error={fieldState.error?.message}
          >
            <Textarea
              id={id}
              rows={rows}
              placeholder={placeholder}
              disabled={disabled}
              aria-invalid={!!fieldState.error}
              aria-required={req || undefined}
              aria-describedby={describedBy(id, fieldState.error?.message, description)}
              {...field}
              value={value}
            />
            {maxLength && (
              <p
                className={cn(
                  'pt-1.5 text-right text-xs tabular-nums text-muted-foreground',
                  value.length > maxLength && 'text-destructive',
                )}
              >
                {value.length}/{maxLength}
              </p>
            )}
          </Shell>
        );
      }}
    />
  );
}

export function SwitchField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
}: BaseProps<T>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
          <div className="space-y-0.5">
            <label htmlFor={id} className="text-sm font-medium">
              {label}
            </label>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
          <Switch
            id={id}
            checked={!!field.value}
            onCheckedChange={field.onChange}
            disabled={disabled}
          />
        </div>
      )}
    />
  );
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  required,
  description,
  disabled,
  options,
  placeholder = 'Choose…',
  emptyLabel,
}: BaseProps<T> & { options: Option[]; placeholder?: string; emptyLabel?: string }) {
  const id = useId();
  const req = isRequired({ required, rules });
  const NONE = '__none__';
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <Shell
          id={id}
          label={label}
          required={req}
          description={description}
          error={fieldState.error?.message}
        >
          <Select
            value={(field.value as string | null) ?? (emptyLabel ? NONE : '')}
            onValueChange={(v) => field.onChange(v === NONE ? null : v)}
            disabled={disabled}
          >
            <SelectTrigger
              id={id}
              className="h-9 w-full"
              aria-invalid={!!fieldState.error}
              aria-required={req || undefined}
              aria-describedby={describedBy(id, fieldState.error?.message, description)}
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {emptyLabel && <SelectItem value={NONE}>{emptyLabel}</SelectItem>}
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Shell>
      )}
    />
  );
}
