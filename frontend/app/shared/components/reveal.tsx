import { useState } from 'react';
import { CircleAlert } from 'lucide-react';

import { FieldError } from '~/shared/components/ui/field';
import { cn } from '~/shared/lib/utils';

/** Keeps the last non-empty value so collapsing content doesn't blank out mid-animation. */
function useLastDefined<T>(value: T | null | undefined): T | undefined {
  const [kept, setKept] = useState<T | undefined>(value ?? undefined);
  if (value != null && value !== kept) setKept(value);
  return value ?? kept;
}

/** Smooth height + fade in / out (grid-rows trick): content below glides instead of jumping. */
export function Reveal({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden={!open}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-200 ease-soft motion-reduce:transition-none',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className,
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** Field-level error under an input (shadcn `FieldError`), animated. */
export function FieldMessage({ id, message }: { id: string; message?: string }) {
  const text = useLastDefined(message);
  return (
    <Reveal open={!!message}>
      <FieldError id={id} className="pt-1.5">
        {text}
      </FieldError>
    </Reveal>
  );
}

/** Form-level server error (invalid credentials, rate limit, network), animated. */
export function FormAlert({ message }: { message?: string | null }) {
  const text = useLastDefined(message);
  return (
    <Reveal open={!!message}>
      <div
        role="alert"
        className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
      >
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{text}</span>
      </div>
    </Reveal>
  );
}
