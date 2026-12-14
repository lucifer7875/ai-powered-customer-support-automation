import type { QueryParams } from '~/shared/lib/api';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Turns a list page's URL (`useTableState`: `page`, `pageSize`, `sort`, `dir`, `q` plus
 * filters) into the API's list params (`page`, `page_size`, `sort`, `order`, `q` plus the same
 * filters). Only the given `filters` keys are sent, so a stray URL param never reaches the server.
 * The server validates every value (bad values come back as a 422).
 */
export function toListParams(
  search: URLSearchParams,
  filters: readonly string[] = [],
): QueryParams {
  const params: QueryParams = {
    page: search.get('page'),
    page_size: search.get('pageSize'),
    q: search.get('q'),
  };
  const sort = search.get('sort');
  if (sort) {
    params.sort = sort;
    params.order = search.get('dir') === 'DESC' ? 'desc' : 'asc';
  }
  for (const key of filters) params[key] = search.get(key);
  return params;
}
