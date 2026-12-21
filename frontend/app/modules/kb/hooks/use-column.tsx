import { Pencil, Trash2 } from 'lucide-react';

import type { TableColumn } from '~/shared/components/data-table';
import { StatusBadge } from '~/shared/components/status-badge';
import { Button } from '~/shared/components/ui/button';
import { TICKET_CATEGORY_LABEL, TICKET_CATEGORY_TONE } from '~/shared/constants/status';
import type { KbArticle } from '~/shared/lib/api-types';
import { formatDateTime, formatRelative } from '~/shared/lib/format';

type ArticleAction = ((article: KbArticle) => void) | undefined;

/** Row buttons: Edit, Delete (each only when its handler is passed). */
function ArticleActions({
  article,
  onEdit,
  onDelete,
}: {
  article: KbArticle;
  onEdit: ArticleAction;
  onDelete: ArticleAction;
}) {
  return (
    <div className="flex gap-1">
      {onEdit && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${article.title}`}
          onClick={() => onEdit(article)}
        >
          <Pencil aria-hidden />
        </Button>
      )}
      {onDelete && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${article.title}`}
          onClick={() => onDelete(article)}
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
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Columns of the KB articles table (FE-008). The title is a button that opens the
 * article (edit form, or read-only without `kb.edit`). No sortable columns: the API always lists
 * the most recently changed article first.
 */
export function articleColumns({
  onOpen,
  onEdit,
  onDelete,
}: {
  onOpen: (article: KbArticle) => void;
  onEdit?: (article: KbArticle) => void;
  onDelete?: (article: KbArticle) => void;
}): TableColumn<KbArticle>[] {
  const columns: TableColumn<KbArticle>[] = [
    {
      id: 'title',
      name: 'Title',
      grow: 3,
      cell: (article) => (
        <div className="min-w-0 py-2">
          <button
            type="button"
            onClick={() => onOpen(article)}
            className="block max-w-full truncate text-left font-medium hover:underline focus-visible:underline"
          >
            {article.title}
          </button>
          <p className="truncate text-xs text-muted-foreground">{article.content}</p>
        </div>
      ),
    },
    {
      id: 'category',
      name: 'Category',
      cell: (article) => (
        <StatusBadge
          label={TICKET_CATEGORY_LABEL[article.category]}
          tone={TICKET_CATEGORY_TONE[article.category]}
        />
      ),
    },
    {
      id: 'updated_at',
      name: 'Updated',
      cell: (article) => (
        <time dateTime={article.updated_at} title={formatDateTime(article.updated_at)}>
          {formatRelative(article.updated_at)}
        </time>
      ),
    },
  ];
  if (onEdit || onDelete) {
    columns.push({
      id: 'actions',
      name: <span className="sr-only">Actions</span>,
      right: true,
      cell: (article) => <ArticleActions article={article} onEdit={onEdit} onDelete={onDelete} />,
    });
  }
  return columns;
}
