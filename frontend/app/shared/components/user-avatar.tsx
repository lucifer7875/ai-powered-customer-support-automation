import { fileSrc } from '~/shared/lib/upload';
import { cn } from '~/shared/lib/utils';

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/**
 * User avatar: the uploaded image when there is one, otherwise initials on the primary colour.
 * Decorative: the name is always shown beside it.
 */
export function UserAvatar({
  name,
  imageUrl,
  className,
}: {
  name: string;
  /** Server file URL (`avatar.url`), resolved against the API origin. */
  imageUrl: string | null | undefined;
  /** Size, border and text size (initials scale with it). */
  className?: string;
}) {
  const src = fileSrc(imageUrl);

  if (src) {
    return (
      <img
        src={src}
        alt=""
        className={cn('size-8 shrink-0 rounded-full border object-cover', className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
