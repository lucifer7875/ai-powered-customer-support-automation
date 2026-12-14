import type { LucideIcon } from 'lucide-react';
import { Search } from 'lucide-react';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { Input } from '~/shared/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/shared/components/ui/table';

export interface ListShellProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Column headers from the module spec; omit for non-table pages (e.g. settings forms). */
  columns?: readonly string[];
  searchPlaceholder?: string;
  emptyTitle: string;
  emptyDescription: string;
  /** Header actions, e.g. a link to a related live screen. */
  actions?: React.ReactNode;
}

/**
 * List page shell for modules whose server API doesn't exist yet: real route,
 * header and spec columns, no data and no API calls. Replace with the DataTable page when built.
 */
export function ListShell({
  icon,
  title,
  description,
  columns,
  searchPlaceholder,
  emptyTitle,
  emptyDescription,
  actions,
}: ListShellProps) {
  const empty = <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />;

  return (
    <section>
      <PageHeader title={title} description={description} actions={actions} />
      {searchPlaceholder && (
        <div className="relative mb-4 max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            disabled
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            title="Search is available once this module goes live"
            className="h-9 pl-9"
          />
        </div>
      )}
      <div className="overflow-hidden rounded-xl border bg-card">
        {columns ? (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                {columns.map((column) => (
                  <TableHead key={column} className="h-10 px-4 font-medium text-muted-foreground">
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="p-0 whitespace-normal">
                  {empty}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        ) : (
          empty
        )}
      </div>
    </section>
  );
}
