import { useLoaderData } from 'react-router';

import { PageHeader } from '~/shared/components/page-header';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { useAuth } from '~/shared/hooks/use-auth';
import { apiGet } from '~/shared/lib/api';
import type { PermissionModule, Role } from '~/shared/lib/api-types';
import { ApiError } from '~/shared/lib/errors';

import { RoleForm } from '../components/role-form';
import { ROLES_CRUMB } from '../constants';

export const handle: RouteHandle = {
  breadcrumb: 'Role',
  parent: ROLES_CRUMB,
  permission: 'roles.view',
};

export function meta() {
  return [{ title: pageTitle('Role') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Loads the role and the rights grid rows. A non-numeric id is "not found" at once
 * instead of a server validation error.
 */
export async function clientLoader({
  request,
  params,
}: {
  request: Request;
  params: { id?: string };
}) {
  const id = params.id ?? '';
  if (!/^\d+$/.test(id)) throw new ApiError('Role not found.', 'NOT_FOUND');
  const [role, modules] = await Promise.all([
    apiGet<Role>(`/api/roles/${id}`, undefined, request.signal),
    apiGet<PermissionModule[]>('/api/permissions', undefined, request.signal),
  ]);
  return { role, modules };
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description One role at `/roles/:id` (needs `roles.view`). Editable with `roles.edit`, except
 * the Super Admin system role, which is always read-only.
 */
export default function RoleDetail() {
  const { role, modules } = useLoaderData<typeof clientLoader>();
  const { can } = useAuth();
  const readOnly = role.is_system || !can('roles.edit');
  return (
    <div className="space-y-6">
      <PageHeader
        title={role.name}
        description={readOnly ? 'What this role can see and do.' : 'Change the name or the rights.'}
      />
      <RoleForm key={role.id} role={role} modules={modules} readOnly={readOnly} />
    </div>
  );
}
