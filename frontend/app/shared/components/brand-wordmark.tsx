import { APP } from '~/shared/constants/app';
import { cn } from '~/shared/lib/utils';

/** Brand mark: `APP.name` in the primary colour. Swap in an `<img>` / SVG logo if you have one. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn('font-heading text-xl font-semibold tracking-tight text-primary', className)}
    >
      {APP.name}
    </span>
  );
}
