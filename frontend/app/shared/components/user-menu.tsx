import { useState } from 'react';
import { ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { Button } from '~/shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/shared/components/ui/dropdown-menu';
import { UserAvatar } from '~/shared/components/user-avatar';
import { APP } from '~/shared/constants/app';
import type { CurrentUser } from '~/shared/lib/api-types';
import { logout } from '~/shared/lib/auth';
import { toastError } from '~/shared/lib/errors';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Header user menu: name, email and role, "Change password" and "Log out" (ends the
 * session on the server, then goes to the login screen).
 */
export function UserMenu({ user }: { user: CurrentUser }) {
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate(APP.loginPath, { replace: true });
    } catch (error) {
      // Cookies are still set when the call fails, so stay and say why.
      toastError(error);
      setLoggingOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-2" aria-label="User menu">
          <UserAvatar name={user.name} imageUrl={null} className="size-7 text-xs" />
          <span className="hidden max-w-40 truncate text-sm font-medium sm:inline">
            {user.name}
          </span>
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5 font-normal">
          <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <p className="text-xs text-muted-foreground">{user.role.name}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/account/password" viewTransition>
            <KeyRound aria-hidden />
            Change password
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={loggingOut}
          onSelect={(event) => {
            // Keep the menu open until the server answers.
            event.preventDefault();
            void handleLogout();
          }}
        >
          <LogOut aria-hidden />
          {loggingOut ? 'Logging out...' : 'Log out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
