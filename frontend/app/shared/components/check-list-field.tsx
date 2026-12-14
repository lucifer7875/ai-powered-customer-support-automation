import { Controller, type FieldValues } from 'react-hook-form';

import { type BaseProps, type Option } from '~/shared/components/form-field-shell';
import { RequiredMark } from '~/shared/components/required-mark';
import { Checkbox } from '~/shared/components/ui/checkbox';

/** Checkbox list for multi-select (base products of an add-on, colours of a fabric). */
export function CheckListField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  required,
  options,
  render,
}: BaseProps<T> & { options: Option[]; render?: (o: Option) => React.ReactNode }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const selected = new Set((field.value as string[] | null) ?? []);
        return (
          <fieldset className="space-y-2">
            <legend className="flex gap-1 text-sm font-medium">
              {label}
              {required && <RequiredMark />}
            </legend>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
            {options.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing to choose yet.</p>
            ) : (
              <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
                {options.map((o) => (
                  <label
                    key={o.value}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                  >
                    <Checkbox
                      checked={selected.has(o.value)}
                      disabled={disabled}
                      onCheckedChange={(checked) => {
                        const next = new Set(selected);
                        if (checked) next.add(o.value);
                        else next.delete(o.value);
                        field.onChange([...next]);
                      }}
                    />
                    {render ? render(o) : o.label}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        );
      }}
    />
  );
}
