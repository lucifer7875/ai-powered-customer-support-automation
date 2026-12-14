import { KeyRound, Pencil, Trash2 } from 'lucide-react';

import type { TableColumn } from '~/shared/components/data-table';
import { ActiveBadge } from '~/shared/components/status-badge';
import { Button } from '~/shared/components/ui/button';
import { UserAvatar } from '~/shared/components/user-avatar';
import type { User } from '~/shared/lib/api-types';
import { formatRelative } from '~/shared/lib/format';

type UserAction = ((user: User) => void) | undefined;

/** Row buttons: Reset password, Edit, Delete (each only when its handler is passed). */
function UserActions({
  user,
  onEdit,
  onDelete,
  onResetPassword,
}: {
  user: User;
  onEdit: UserAction;
  onDelete: UserAction;
  onResetPassword: UserAction;
}) {
  return (
    <div className="flex gap-1">
      {onResetPassword && user.is_active && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Reset password for ${user.name}`}
          onClick={() => onResetPassword(user)}
        >
          <KeyRound aria-hidden />
        </Button>
      )}
      {onEdit && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${user.name}`}
          onClick={() => onEdit(user)}
        >
          <Pencil aria-hidden />
        </Button>
      )}
      {onDelete && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${user.name}`}
          onClick={() => onDelete(user)}
        >
          <Trash2 aria-hidden />
        </Button>
      )}
    </div>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Columns of the users table. The actions column shows Edit / Delete / Reset
 * password only when the caller passes a handler (the page passes them by right; reset only for a
 * Super Admin). Reset is hidden on your own row and on inactive users (the server refuses both).
 */
export function userColumns({
  onEdit,
  onDelete,
  onResetPassword,
  currentUserId,
}: {
  onEdit?: (user: User) => void;
  onDelete?: (user: User) => void;
  onResetPassword?: (user: User) => void;
  currentUserId?: number;
}): TableColumn<User>[] {
  const columns: TableColumn<User>[] = [
    {
      id: 'name',
      name: 'Name',
      sortable: true,
      sortField: 'name',
      grow: 2,
      cell: (user) => (
        <div className="flex min-w-0 items-center gap-3 py-2">
          <UserAvatar name={user.name} imageUrl={null} className="size-8" />
          <div className="min-w-0">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>
      ),
    },
    { id: 'role', name: 'Role', cell: (user) => user.role.name },
    {
      id: 'active',
      name: 'Status',
      cell: (user) => (
        <div className="flex flex-col items-start gap-1 py-2">
          <ActiveBadge active={user.is_active} />
          {user.must_change_password && (
            <span className="text-xs text-muted-foreground">Password not set yet</span>
          )}
        </div>
      ),
    },
    {
      id: 'last_login_at',
      name: 'Last login',
      sortable: true,
      sortField: 'last_login_at',
      cell: (user) => (user.last_login_at ? formatRelative(user.last_login_at) : 'Never'),
    },
  ];
  if (onEdit || onDelete || onResetPassword) {
    columns.push({
      id: 'actions',
      name: <span className="sr-only">Actions</span>,
      right: true,
      width: '144px',
      cell: (user) => (
        <UserActions
          user={user}
          onEdit={onEdit}
          onDelete={onDelete}
          onResetPassword={user.id !== currentUserId ? onResetPassword : undefined}
        />
      ),
    });
  }
  return columns;
}
