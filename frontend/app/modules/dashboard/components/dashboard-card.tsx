import { CircleAlert } from 'lucide-react';

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/shared/components/ui/card';
import { Skeleton } from '~/shared/components/ui/skeleton';
import { cn } from '~/shared/lib/utils';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-10
 * @description Widget frame: title, description, optional header action, per-widget loading / error state.
 * An error wins over loading, so a failed widget never shows a skeleton forever.
 */
export function DashboardCard({
  title,
  description,
  action,
  loading,
  error,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  loading?: boolean;
  error?: Error;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn('gap-4', className)}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex-1">
        {error ? (
          <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
            <CircleAlert className="size-4" aria-hidden /> Couldn't load this widget.
          </p>
        ) : loading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}
