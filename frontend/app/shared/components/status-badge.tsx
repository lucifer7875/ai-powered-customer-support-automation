import { cn } from '~/shared/lib/utils';

export type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const TONE: Record<Tone, string> = {
  success: 'bg-accent text-foreground ring-primary/30',
  warning: 'bg-chart-3/20 text-foreground ring-chart-3/40',
  danger: 'bg-destructive/10 text-destructive ring-destructive/30',
  neutral: 'bg-muted text-muted-foreground ring-border',
  info: 'bg-chart-2/10 text-foreground ring-chart-2/30',
};

const DOT: Record<Tone, string> = {
  success: 'bg-primary',
  warning: 'bg-chart-3',
  danger: 'bg-destructive',
  neutral: 'bg-muted-foreground/60',
  info: 'bg-chart-2',
};

/** Status chip: label + dot (never colour alone). */
export function StatusBadge({
  label,
  tone,
  className,
}: {
  label: string;
  tone: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        TONE[tone],
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', DOT[tone])} aria-hidden />
      {label}
    </span>
  );
}

export const ActiveBadge = ({ active }: { active: boolean }) => (
  <StatusBadge label={active ? 'Active' : 'Inactive'} tone={active ? 'success' : 'neutral'} />
);
