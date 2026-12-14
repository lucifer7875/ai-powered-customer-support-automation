import { useMemo } from 'react';
import ReactDataTable, { type TableColumn } from 'react-data-table-component';
import type { LucideIcon } from 'lucide-react';

import { EmptyState } from '~/shared/components/empty-state';
import { Button } from '~/shared/components/ui/button';
import { Skeleton } from '~/shared/components/ui/skeleton';
import { errorMessages } from '~/shared/constants/messages';
import { parseError } from '~/shared/lib/errors';

export type { TableColumn };

/** react-data-table-component themed with the app tokens (its `--rdt-*` variables). */
const THEME = {
  '--rdt-color-bg': 'var(--card)',
  '--rdt-color-header-bg': 'color-mix(in oklch, var(--muted) 60%, var(--card))',
  '--rdt-color-footer-bg': 'var(--card)',
  '--rdt-color-text-primary': 'var(--foreground)',
  '--rdt-color-text-secondary': 'var(--muted-foreground)',
  '--rdt-color-divider': 'var(--border)',
  '--rdt-color-highlight': 'var(--accent)',
  '--rdt-color-highlight-text': 'var(--accent-foreground)',
  '--rdt-color-primary': 'var(--primary)',
  '--rdt-color-btn': 'var(--muted-foreground)',
  '--rdt-color-btn-hover': 'var(--accent)',
  '--rdt-color-btn-focus': 'var(--ring)',
  '--rdt-color-btn-disabled': 'color-mix(in oklch, var(--muted-foreground) 40%, transparent)',
  '--rdt-font-family': 'var(--font-sans)',
  '--rdt-font-size': '0.875rem',
  '--rdt-font-size-header': '0.8125rem',
  '--rdt-border-radius': 'var(--radius)',
} as React.CSSProperties;

function LoadingRows() {
  return (
    <div className="w-full space-y-2 p-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  );
}

export interface DataTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  total: number;
  loading?: boolean;
  /** Failed query: shown instead of the empty state while there are no rows to show. */
  error?: unknown;
  onRetry?: () => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSort?: (field: string, direction: 'ASC' | 'DESC') => void;
  empty: { icon: LucideIcon; title: string; description: string; action?: React.ReactNode };
  onRowClick?: (row: T) => void;
}

/**
 * The library only fires `onRowClicked` when the click target itself is the cell, so content inside
 * custom cells would swallow row clicks. Display-only cells pass clicks through; columns with
 * interactive content (menus, buttons) set `button: true` or `ignoreRowClick: true`.
 */
function passRowClicks<T>(columns: TableColumn<T>[]): TableColumn<T>[] {
  return columns.map((column) => {
    const { cell } = column;
    if (!cell || column.button || column.ignoreRowClick) return column;
    return {
      ...column,
      cell: (...args: Parameters<typeof cell>) => (
        <div className="pointer-events-none min-w-0">{cell(...args)}</div>
      ),
    };
  });
}

/** Server-side paged / sorted list. Columns come from the module's `hooks/use-column.tsx`. */
export function DataTable<T extends { id: string | number }>({
  columns,
  rows,
  total,
  loading,
  error,
  onRetry,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onSort,
  empty,
  onRowClick,
}: DataTableProps<T>) {
  const tableColumns = useMemo(
    () => (onRowClick ? passRowClicks(columns) : columns),
    [columns, onRowClick],
  );
  return (
    <div className="overflow-hidden rounded-xl border bg-card" style={THEME}>
      <ReactDataTable<T>
        columns={tableColumns}
        data={rows}
        keyField="id"
        progressPending={loading}
        progressComponent={<LoadingRows />}
        noDataComponent={
          error ? (
            <EmptyState
              icon={empty.icon}
              title={errorMessages.couldNotLoad('this list')}
              description={parseError(error).message}
              action={
                onRetry && (
                  <Button variant="outline" onClick={onRetry}>
                    Try again
                  </Button>
                )
              }
            />
          ) : (
            <EmptyState {...empty} />
          )
        }
        pagination
        paginationServer
        paginationTotalRows={total}
        paginationDefaultPage={page}
        paginationPerPage={pageSize}
        paginationRowsPerPageOptions={[10, 20, 50, 100]}
        onChangePage={onPageChange}
        onChangeRowsPerPage={(size) => onPageSizeChange(size)}
        sortServer
        onSort={(column, direction) => {
          if (column.sortField) onSort?.(column.sortField, direction === 'desc' ? 'DESC' : 'ASC');
        }}
        highlightOnHover
        pointerOnHover={!!onRowClick}
        onRowClicked={onRowClick}
      />
    </div>
  );
}
