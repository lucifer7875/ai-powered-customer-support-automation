import { Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { useLoaderData, useNavigation, useRevalidator } from 'react-router';

import { ConfirmDialog } from '~/shared/components/confirm-dialog';
import { DataTable } from '~/shared/components/data-table';
import { ListToolbar } from '~/shared/components/list-toolbar';
import { PageHeader } from '~/shared/components/page-header';
import { Button } from '~/shared/components/ui/button';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { useAuth } from '~/shared/hooks/use-auth';
import { useDeleteConfirm } from '~/shared/hooks/use-delete-confirm';
import { useTableState } from '~/shared/hooks/use-table-state';
import { apiGet } from '~/shared/lib/api';
import type { Page, Role, User } from '~/shared/lib/api-types';
import { toListParams } from '~/shared/lib/list-params';

import { UserFilters } from '../components/user-filters';
import { ResetPasswordSheet } from '../components/reset-password-sheet';
import { UserSheet } from '../components/user-sheet';
import { USER_FILTERS } from '../constants';
import { userColumns } from '../hooks/use-column';

export const handle: RouteHandle = { breadcrumb: 'Users', permission: 'users.view' };

export function meta() {
  return [{ title: pageTitle('Users') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Loads one page of `GET /api/users` for the URL's search, filters, sort and paging,
 * plus `GET /api/roles` for the role filter and the role picker (readable with `users.*`).
 */
export async function clientLoader({ request }: { request: Request }) {
  const { searchParams } = new URL(request.url);
  const [users, roles] = await Promise.all([
    apiGet<Page<User>>('/api/users', toListParams(searchParams, USER_FILTERS), request.signal),
    apiGet<Role[]>('/api/roles', undefined, request.signal),
  ]);
  return { users, roles };
}

/** Which sheet is open: none, "add", editing one user or resetting their password. */
type SheetState =
  | { mode: 'closed' }
  | { mode: 'add' }
  | { mode: 'edit'; user: User }
  | { mode: 'reset'; user: User };

/** The open side sheet, if any: Add / Edit user or Reset password. */
function UserSheets({
  sheet,
  roles,
  onClose,
  onSaved,
}: {
  sheet: SheetState;
  roles: Role[];
  onClose: () => void;
  onSaved: () => void;
}) {
  if (sheet.mode === 'closed') return null;
  if (sheet.mode === 'reset') {
    return <ResetPasswordSheet user={sheet.user} onClose={onClose} onSaved={onSaved} />;
  }
  return (
    <UserSheet
      key={sheet.mode === 'edit' ? sheet.user.id : 'new'}
      user={sheet.mode === 'edit' ? sheet.user : null}
      roles={roles}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Users at `/users` (FE-017): table with search, role and active filters, sort and
 * paging in the URL. Add / Edit open a side sheet, Delete asks first. Each button shows only with
 * its right (`users.create`, `users.edit`, `users.delete`); Reset password only for a Super Admin.
 * The server enforces them too.
 */
export default function UsersList() {
  const { users, roles } = useLoaderData<typeof clientLoader>();
  const { can, user: actor } = useAuth();
  const table = useTableState();
  const loading = useNavigation().state === 'loading';
  const { revalidate } = useRevalidator();
  const [sheet, setSheet] = useState<SheetState>({ mode: 'closed' });
  const remove = useDeleteConfirm<User>((user) => `/api/users/${user.id}`, 'User deleted');

  const columns = userColumns({
    onEdit: can('users.edit') ? (user) => setSheet({ mode: 'edit', user }) : undefined,
    onDelete: can('users.delete') ? remove.ask : undefined,
    // Only a Super Admin may reset someone's password (the server checks it too).
    onResetPassword: actor?.role.is_system
      ? (user) => setSheet({ mode: 'reset', user })
      : undefined,
    currentUserId: actor?.id,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="People who can log in, and the role that decides what they see."
        actions={
          can('users.create') && (
            <Button onClick={() => setSheet({ mode: 'add' })}>
              <Plus aria-hidden />
              Add user
            </Button>
          )
        }
      />
      <div>
        <ListToolbar
          key={table.state.search}
          search={table.state.search}
          onSearch={table.setSearch}
          placeholder="Search name or email"
          filters={
            <UserFilters roles={roles} filters={table.state.filters} onChange={table.setFilter} />
          }
        />
        <DataTable
          columns={columns}
          rows={users.items}
          total={users.total}
          loading={loading}
          onRetry={() => void revalidate()}
          page={table.state.page}
          pageSize={table.state.pageSize}
          onPageChange={table.setPage}
          onPageSizeChange={table.setPageSize}
          onSort={table.setSort}
          empty={{
            icon: Users,
            title: 'No users found',
            description: 'Try another search or filter.',
          }}
        />
      </div>

      <UserSheets
        key={sheet.mode === 'reset' ? `reset-${sheet.user.id}` : sheet.mode}
        sheet={sheet}
        roles={roles}
        onClose={() => setSheet({ mode: 'closed' })}
        onSaved={() => void revalidate()}
      />

      <ConfirmDialog
        open={remove.target !== null}
        onOpenChange={remove.onOpenChange}
        title={`Delete ${remove.target?.name ?? 'user'}?`}
        description="They lose access at once. This can't be undone."
        confirmLabel="Delete user"
        destructive
        busy={remove.deleting}
        onConfirm={remove.confirm}
      />
    </div>
  );
}
