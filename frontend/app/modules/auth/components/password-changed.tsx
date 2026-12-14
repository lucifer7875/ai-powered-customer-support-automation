import { useEffect } from 'react';
import { CircleCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { Button } from '~/shared/components/ui/button';
import { APP } from '~/shared/constants/app';

// Time to see the check mark before going to the login screen.
const REDIRECT_DELAY_MS = 2500;

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description "Password changed" check mark shown after a reset link or the first-login password
 * change; goes to the login screen by itself after a moment (or with the button).
 */
export function PasswordChanged() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(
      () => navigate(APP.loginPath, { replace: true }),
      REDIRECT_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="space-y-6 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground animate-pop">
        <CircleCheck className="size-8" aria-hidden />
      </span>
      <div role="status" className="space-y-1.5">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Password changed</h1>
        <p className="text-sm text-muted-foreground">
          You can now log in with your new password. Taking you to the login screen...
        </p>
      </div>
      <Button asChild className="w-full">
        <Link to={APP.loginPath} replace>
          Go to login
        </Link>
      </Button>
    </div>
  );
}
