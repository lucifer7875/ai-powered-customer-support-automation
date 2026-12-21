import { FilterSelect } from '~/shared/components/list-toolbar';

import { CATEGORY_OPTIONS, PRIORITY_OPTIONS, STATUS_OPTIONS } from '../constants';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Status, category and priority filters of the ticket list; values live in the URL
 * and go to `GET /api/tickets` as they are.
 */
export function TicketFilters({
  filters,
  onChange,
}: {
  filters: Record<string, string>;
  onChange: (key: string, value: string | undefined) => void;
}) {
  return (
    <>
      <FilterSelect
        label="Status"
        value={filters.status}
        onChange={(value) => onChange('status', value)}
        options={STATUS_OPTIONS}
      />
      <FilterSelect
        label="Category"
        value={filters.category}
        onChange={(value) => onChange('category', value)}
        options={CATEGORY_OPTIONS}
      />
      <FilterSelect
        label="Priority"
        value={filters.priority}
        onChange={(value) => onChange('priority', value)}
        options={PRIORITY_OPTIONS}
      />
    </>
  );
}
