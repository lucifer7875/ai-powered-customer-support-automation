import { useId, useState } from 'react';
import { X } from 'lucide-react';
import { Controller, type FieldValues } from 'react-hook-form';

import {
  type BaseProps,
  describedBy,
  isRequired,
  Shell,
} from '~/shared/components/form-field-shell';
import { Badge } from '~/shared/components/ui/badge';
import { Input } from '~/shared/components/ui/input';

/** Added tags as badges, each with a remove button. Renders nothing when empty. */
function TagList({
  tags,
  label,
  disabled,
  onRemove,
}: {
  tags: string[];
  label: string;
  disabled?: boolean;
  onRemove: (tag: string) => void;
}) {
  if (tags.length === 0) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-1.5" aria-label={`${label} added`}>
      {tags.map((tag) => (
        <li key={tag}>
          <Badge variant="secondary" className="gap-1 pr-1">
            {tag}
            <button
              type="button"
              disabled={disabled}
              className="rounded-sm p-0.5 hover:bg-background/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              aria-label={`Remove ${tag}`}
              onClick={() => onRemove(tag)}
            >
              <X className="size-3" aria-hidden />
            </button>
          </Badge>
        </li>
      ))}
    </ul>
  );
}

/** Ordered list of short strings (sizes, tags, codes): Enter or comma adds. */
export function TagsField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  required,
  description,
  disabled,
  placeholder = 'Type and press Enter',
  normalize = (v: string) => v.trim(),
}: BaseProps<T> & { placeholder?: string; normalize?: (value: string) => string }) {
  const id = useId();
  const req = isRequired({ required, rules });
  const [draft, setDraft] = useState('');
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => {
        const tags = (field.value as string[] | null) ?? [];
        const add = () => {
          const parts = draft.split(',').map(normalize).filter(Boolean);
          const next = [...tags];
          for (const p of parts) if (!next.includes(p)) next.push(p);
          field.onChange(next);
          setDraft('');
        };
        return (
          <Shell
            id={id}
            label={label}
            required={req}
            description={description}
            error={fieldState.error?.message}
          >
            <TagList
              tags={tags}
              label={label}
              disabled={disabled}
              onRemove={(tag) => field.onChange(tags.filter((t) => t !== tag))}
            />
            <Input
              id={id}
              value={draft}
              disabled={disabled}
              placeholder={placeholder}
              className="h-9"
              aria-invalid={!!fieldState.error}
              aria-required={req || undefined}
              aria-describedby={describedBy(id, fieldState.error?.message, description)}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft && add()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  add();
                } else if (e.key === 'Backspace' && !draft && tags.length) {
                  field.onChange(tags.slice(0, -1));
                }
              }}
            />
          </Shell>
        );
      }}
    />
  );
}
