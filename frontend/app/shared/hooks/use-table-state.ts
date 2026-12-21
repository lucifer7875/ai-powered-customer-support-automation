import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

const URL_OPTIONS = { replace: true, preventScrollReset: true } as const;

export interface TableState {
  page: number;
  pageSize: number;
  sort?: { field: string; direction: 'ASC' | 'DESC' };
  search: string;
  /** Any other filter params, as strings. */
  filters: Record<string, string>;
}

const RESERVED = new Set(['page', 'pageSize', 'sort', 'dir', 'q']);
/** `?sort=` must be a plain field name (the server still checks it against its allowed list). */
const SORT_FIELD = /^[A-Za-z][A-Za-z0-9_.]{0,49}$/;

/**
 * List page / sort / search / filters bound to the URL (README › all list state in search params).
 * Changing search or filters resets to page 1.
 */
export function useTableState(defaultPageSize = 20) {
  const [params, setParams] = useSearchParams();

  const state = useMemo<TableState>(() => {
    const page = Math.max(1, Number(params.get('page')) || 1);
    const size = Number(params.get('pageSize'));
    const sortField = params.get('sort');
    const filters: Record<string, string> = {};
    params.forEach((value, key) => {
      if (!RESERVED.has(key) && value) filters[key] = value;
    });
    return {
      page,
      pageSize: [10, 20, 50, 100].includes(size) ? size : defaultPageSize,
      sort:
        sortField && SORT_FIELD.test(sortField)
          ? { field: sortField, direction: params.get('dir') === 'DESC' ? 'DESC' : 'ASC' }
          : undefined,
      search: params.get('q') ?? '',
      filters,
    };
  }, [params, defaultPageSize]);

  const update = useCallback(
    (patch: Record<string, string | number | undefined | null>, resetPage = true) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          if (value === undefined || value === null || value === '') next.delete(key);
          else next.set(key, String(value));
        }
        if (resetPage && !('page' in patch)) next.delete('page');
        return next;
      }, URL_OPTIONS),
    [setParams],
  );

  return {
    state,
    setPage: (page: number) => update({ page }, false),
    setPageSize: (pageSize: number) => update({ pageSize, page: 1 }),
    setSort: (field: string, direction: 'ASC' | 'DESC') =>
      update({ sort: field, dir: direction }, false),
    setSearch: (q: string) => update({ q }),
    setFilter: (key: string, value: string | undefined) => update({ [key]: value }),
    /** Several filters in one URL update (one navigation, page reset once). */
    setFilters: (patch: Record<string, string | undefined>) => update(patch),
    /** API query params for list requests: `{ sort, page }` (filters are added by the page). */
    variables: {
      page: { page: state.page, pageSize: state.pageSize },
      sort: state.sort,
    },
  };
}
