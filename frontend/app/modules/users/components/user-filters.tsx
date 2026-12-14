import { FilterSelect } from '~/shared/components/list-toolbar';
import type { Role } from '~/shared/lib/api-types';

import { ACTIVE_FILTER_OPTIONS } from '../constants';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Role and status filters of the users list; values live in the URL (`role_id`,
 * `is_active`) and go to `GET /api/users` as they are.
 */
export function UserFilters({
  roles,
  filters,
  onChange,
}: {
  roles: Role[];
  filters: Record<string, string>;
  onChange: (key: string, value: string | undefined) => void;
}) {
  return (
    <>
      <FilterSelect
        label="Role"
        value={filters.role_id}
        onChange={(value) => onChange('role_id', value)}
        options={roles.map((role) => ({ value: String(role.id), label: role.name }))}
      />
      <FilterSelect
        label="Status"
        value={filters.is_active}
        onChange={(value) => onChange('is_active', value)}
        options={ACTIVE_FILTER_OPTIONS}
      />
    </>
  );
}
