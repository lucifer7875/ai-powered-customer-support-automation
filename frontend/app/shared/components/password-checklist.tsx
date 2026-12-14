import { Check } from 'lucide-react';

import { cn } from '~/shared/lib/utils';
import { PASSWORD_RULES } from '~/shared/lib/validation';

const STRENGTH = [
  { label: 'Too weak', bar: 'bg-destructive', text: 'text-destructive' },
  { label: 'Too weak', bar: 'bg-destructive', text: 'text-destructive' },
  { label: 'Weak', bar: 'bg-destructive/70', text: 'text-destructive' },
  { label: 'Fair', bar: 'bg-chart-3', text: 'text-foreground' },
  { label: 'Good', bar: 'bg-primary/70', text: 'text-foreground' },
  { label: 'Strong', bar: 'bg-primary', text: 'text-foreground' },
] as const;

/** Live strength bar + rule checklist for a new password. */
export function PasswordChecklist({ id, value }: { id: string; value: string }) {
  const results = PASSWORD_RULES.map((rule) => ({ ...rule, met: rule.test(value) }));
  const score = results.filter((r) => r.met).length;
  const strength = STRENGTH[score] ?? STRENGTH[0];

  return (
    <div id={id} className="pt-3">
      <div className="flex items-center gap-3">
        <div aria-hidden className="grid flex-1 grid-cols-5 gap-1.5">
          {results.map((rule, i) => (
            <span
              key={rule.key}
              className={cn(
                'h-1 rounded-full transition-colors duration-300 ease-soft',
                i < score ? strength.bar : 'bg-muted',
              )}
            />
          ))}
        </div>
        <span
          aria-live="polite"
          className={cn(
            'w-16 text-right text-xs font-medium transition-colors duration-200',
            value ? strength.text : 'text-muted-foreground',
          )}
        >
          {value ? strength.label : ''}
        </span>
      </div>

      <ul aria-label="Password requirements" className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
        {results.map((rule) => (
          <li
            key={rule.key}
            className={cn(
              'flex items-center gap-2 text-sm transition-colors duration-200',
              rule.met ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
                rule.met ? 'bg-primary text-primary-foreground' : 'bg-muted',
              )}
            >
              {rule.met ? (
                <Check className="size-3 animate-in zoom-in-50 duration-200" strokeWidth={3} />
              ) : (
                <span className="size-1 rounded-full bg-muted-foreground/50" />
              )}
            </span>
            {rule.label}
            <span className="sr-only">{rule.met ? '(met)' : '(not met)'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
