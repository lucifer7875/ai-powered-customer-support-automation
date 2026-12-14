import { APP } from '~/shared/constants/app';
import { cn } from '~/shared/lib/utils';

// The mark: a chat bubble with a spark (support + AI). Same shapes as public/logo.svg and favicon.svg.
const BUBBLE =
  'M11 11h18a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-9l-5 4.5V27h-4a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z';
const SPARK = 'M20 13.5l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Brand logo: the mark plus the "SupportDesk" wordmark, drawn with theme tokens so it
 * follows light / dark mode. `inverse` is for coloured backgrounds (auth panel); `wordmarkClassName` can
 * hide only the words (collapsed sidebar). The accessible name is `APP.name`.
 */
export function BrandLogo({
  className,
  markClassName,
  wordmarkClassName,
  inverse = false,
}: {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
  inverse?: boolean;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 40 40" aria-hidden className={cn('size-8 shrink-0', markClassName)}>
        <rect
          width="40"
          height="40"
          rx="10"
          className={inverse ? 'fill-white/15' : 'fill-primary'}
        />
        <path d={BUBBLE} className={inverse ? 'fill-white' : 'fill-primary-foreground'} />
        <path d={SPARK} className={inverse ? 'fill-auth-via' : 'fill-primary'} />
      </svg>
      <span
        className={cn(
          'font-heading text-xl font-semibold tracking-tight',
          inverse ? 'text-white' : 'text-foreground',
          wordmarkClassName,
        )}
      >
        {APP.wordmarkStart}
        <span className={inverse ? 'text-white' : 'text-primary'}>{APP.wordmarkEnd}</span>
      </span>
    </span>
  );
}
