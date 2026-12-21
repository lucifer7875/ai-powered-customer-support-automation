import { LibraryBig, Plus } from 'lucide-react';
import { useLoaderData, useNavigation, useRevalidator } from 'react-router';

import { ConfirmDialog } from '~/shared/components/confirm-dialog';
import { DataTable } from '~/shared/components/data-table';
import { FilterSelect, ListToolbar } from '~/shared/components/list-toolbar';
import { PageHeader } from '~/shared/components/page-header';
import { Button } from '~/shared/components/ui/button';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';
import { useAuth } from '~/shared/hooks/use-auth';
import { useDeleteConfirm } from '~/shared/hooks/use-delete-confirm';
import { useTableState } from '~/shared/hooks/use-table-state';
import { apiGet } from '~/shared/lib/api';
import type { KbArticle, Page } from '~/shared/lib/api-types';
import { ApiError } from '~/shared/lib/errors';
import { toListParams } from '~/shared/lib/list-params';

import { ArticleSheet } from '../components/article-sheet';
import { ARTICLE_PARAM, CATEGORY_OPTIONS, KB_FILTERS, linkedArticleId } from '../constants';
import { useArticleSheet } from '../hooks/use-article-sheet';
import { articleColumns } from '../hooks/use-column';

export const handle: RouteHandle = { breadcrumb: 'Knowledge base', permission: 'kb.view' };

export function meta() {
  return [{ title: pageTitle('Knowledge base') }];
}

/** The deep-linked article, or null when it no longer exists (other errors go to the error view). */
async function loadLinkedArticle(id: number, signal: AbortSignal) {
  try {
    return await apiGet<KbArticle>(`/api/kb/articles/${id}`, undefined, signal);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-21
 * @description Loads one page of `GET /api/kb/articles` for the URL's search, category and paging,
 * plus the article of the deep link `?article=<id>` when there is one.
 */
export async function clientLoader({ request }: { request: Request }) {
  const { searchParams } = new URL(request.url);
  const linkedId = linkedArticleId(searchParams);
  const [articles, linked] = await Promise.all([
    apiGet<Page<KbArticle>>(
      '/api/kb/articles',
      toListParams(searchParams, KB_FILTERS),
      request.signal,
    ),
    linkedId === null ? null : loadLinkedArticle(linkedId, request.signal),
  ]);
  return { articles, linked, linkMissing: searchParams.has(ARTICLE_PARAM) && linked === null };
}

function AddArticleButton({ onClick }: { onClick: () => void }) {
  return (
    <Button onClick={onClick}>
      <Plus aria-hidden />
      Add article
    </Button>
  );
}

/** "No articles found" while searching or filtering, else "No articles yet" (+ Add article). */
function emptyState(filtered: boolean, addButton: React.ReactNode) {
  if (filtered) {
    return {
      icon: LibraryBig,
      title: 'No articles found',
      description: 'Try another search or category.',
    };
  }
  return {
    icon: LibraryBig,
    title: 'No articles yet',
    description: 'Add the help articles the AI should answer from.',
    action: addButton,
  };
}

/** Search box, category filter and the paged table; list state lives in the URL. */
function ArticleTable({
  articles,
  columns,
  addButton,
}: {
  articles: Page<KbArticle>;
  columns: ReturnType<typeof articleColumns>;
  addButton: React.ReactNode;
}) {
  const table = useTableState();
  const loading = useNavigation().state === 'loading';
  const { revalidate } = useRevalidator();
  const filtered = Boolean(table.state.search) || Object.keys(table.state.filters).length > 0;
  return (
    <div>
      <ListToolbar
        key={table.state.search}
        search={table.state.search}
        onSearch={table.setSearch}
        placeholder="Search title or content"
        filters={
          <FilterSelect
            label="Category"
            value={table.state.filters.category}
            onChange={(value) => table.setFilter('category', value)}
            options={CATEGORY_OPTIONS}
          />
        }
      />
      <DataTable
        columns={columns}
        rows={articles.items}
        total={articles.total}
        loading={loading}
        onRetry={() => void revalidate()}
        page={table.state.page}
        pageSize={table.state.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        empty={emptyState(filtered, addButton)}
      />
    </div>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-21
 * @description Knowledge base at `/kb` (FE-008): articles with search, category filter and paging
 * in the URL. Add / Edit open a side sheet, Delete asks first; each button needs its right
 * (`kb.create`, `kb.edit`, `kb.delete`). `?article=<id>` opens that article (`useArticleSheet`).
 */
export default function KbArticles() {
  const { articles, linked, linkMissing } = useLoaderData<typeof clientLoader>();
  const { can } = useAuth();
  const { revalidate } = useRevalidator();
  const { sheet, add, open, close } = useArticleSheet(linked, linkMissing);
  const remove = useDeleteConfirm<KbArticle>(
    (article) => `/api/kb/articles/${article.id}`,
    'Article deleted',
  );
  const addButton = can('kb.create') ? <AddArticleButton onClick={add} /> : undefined;
  const columns = articleColumns({
    onOpen: open,
    onEdit: can('kb.edit') ? open : undefined,
    onDelete: can('kb.delete') ? remove.ask : undefined,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge base"
        description="Help articles the AI searches before it drafts a reply."
        actions={addButton}
      />
      <ArticleTable articles={articles} columns={columns} addButton={addButton} />
      {sheet.mode !== 'closed' && (
        <ArticleSheet
          key={sheet.mode === 'open' ? sheet.article.id : 'new'}
          article={sheet.mode === 'open' ? sheet.article : null}
          canEdit={sheet.mode === 'add' || can('kb.edit')}
          onClose={close}
          onSaved={() => void revalidate()}
        />
      )}
      <ConfirmDialog
        open={remove.target !== null}
        onOpenChange={remove.onOpenChange}
        title={`Delete "${remove.target?.title ?? 'article'}"?`}
        description="The AI stops using it at once. Replies that cited it show it as a deleted article. This can't be undone."
        confirmLabel="Delete article"
        destructive
        busy={remove.deleting}
        onConfirm={remove.confirm}
      />
    </div>
  );
}
