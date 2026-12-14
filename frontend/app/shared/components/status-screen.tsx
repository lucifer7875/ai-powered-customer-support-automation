import { Link } from 'react-router';
import { FileQuestion } from 'lucide-react';

import { Button } from '~/shared/components/ui/button';
import { APP } from '~/shared/constants/app';
import { errorMessages } from '~/shared/constants/messages';

/** Full-area message with an icon and a way home (404, "not available", access denied, …). */
export function StatusScreen({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof FileQuestion;
  title: string;
  description: string;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-foreground">
        <Icon className="size-7" aria-hidden />
      </span>
      <div className="space-y-1.5">
        <h1 className="font-heading text-xl font-semibold">{title}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      </div>
      <Button asChild variant="outline">
        <Link to={APP.homePath} viewTransition>
          Go to home page
        </Link>
      </Button>
    </section>
  );
}

/** Unknown path: render from a splat route (`_admin.$.tsx`) to keep the sidebar shell. */
export function NotFound() {
  return (
    <StatusScreen
      icon={FileQuestion}
      title={errorMessages.notFound('Page')}
      description="This page doesn't exist or isn't available yet."
    />
  );
}
