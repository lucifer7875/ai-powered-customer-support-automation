import { ShieldCheck } from 'lucide-react';
import { useLoaderData } from 'react-router';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { useAuth } from '~/shared/hooks/use-auth';
import { apiGet } from '~/shared/lib/api';
import type { Role } from '~/shared/lib/api-types';

import { RolesTable } from '../components/roles-table';

export const handle: RouteHandle = { breadcrumb: 'Roles', permission: 'roles.view' };

export function meta() {
  return [{ title: pageTitle('Roles') }];
}

export async function clientLoader({ request }: { request: Request }) {
  return apiGet<Role[]>('/api/roles', undefined, request.signal);
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Roles at `/roles` (FE-018). The roles are a fixed, predefined set: none can be added
 * or deleted. Edit (needs `roles.edit`) opens the role's name, description and rights; Super Admin
 * has no Edit because it always has every right.
 */
export default function RolesList() {
  const roles = useLoaderData<typeof clientLoader>();
  const { can } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles"
        description="What each role can see and do. Give a role to a user on the Users page."
      />
      {roles.length === 0 ? (
        <div className="rounded-xl border">
          <EmptyState
            icon={ShieldCheck}
            title="No roles yet"
            description="Roles are created when the auth service starts."
          />
        </div>
      ) : (
        <RolesTable roles={roles} canEdit={can('roles.edit')} />
      )}
    </div>
  );
}
