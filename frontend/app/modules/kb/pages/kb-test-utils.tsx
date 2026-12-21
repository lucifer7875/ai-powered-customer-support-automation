// Shared fixtures of the KB page tests (imported only by *.test.tsx files).
import { http, HttpResponse } from 'msw';

import { RouteErrorBoundary } from '~/shared/components/route-error-boundary';
import type { CurrentUser, KbArticle, Page } from '~/shared/lib/api-types';
import { makeUser } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';
import { signedIn } from '~/shared/test/signed-in';

import KbArticles, { clientLoader } from './kb-articles';

export const ARTICLE: KbArticle = {
  id: 7,
  title: 'Duplicate or double charges',
  content: 'If you were charged twice, we refund the extra charge within 5 working days.',
  category: 'BILLING',
  created_at: '2026-12-20T09:00:00Z',
  updated_at: '2026-12-20T10:00:00Z',
};

export const apiError = (status: number, code: string, message: string, fieldErrors = {}) =>
  HttpResponse.json({ code, message, field_errors: fieldErrors, request_id: 'req-1' }, { status });

/** Serves the article list (recording its query strings) and article 7 by id. */
export function serveArticles(items: KbArticle[] = [ARTICLE]) {
  const queries: string[] = [];
  server.use(
    http.get('*/api/kb/articles', ({ request }) => {
      queries.push(new URL(request.url).search);
      const page: Page<KbArticle> = { items, total: items.length, page: 1, page_size: 20 };
      return HttpResponse.json(page);
    }),
    http.get('*/api/kb/articles/7', () => HttpResponse.json(ARTICLE)),
  );
  return queries;
}

/** Records the JSON bodies sent with `method` to `path` and answers with `reply`. */
export function serveWrite(
  method: 'post' | 'put' | 'delete',
  path: string,
  reply: () => Response | Promise<Response> = () => HttpResponse.json(ARTICLE),
) {
  const bodies: unknown[] = [];
  server.use(
    http[method](path, async ({ request }) => {
      const text = await request.text();
      bodies.push(text ? JSON.parse(text) : null);
      return reply();
    }),
  );
  return bodies;
}

export function renderKb(entry = '/kb', user: CurrentUser = makeUser()) {
  return renderRoutes(
    [
      signedIn(
        [
          {
            path: 'kb',
            Component: KbArticles,
            loader: clientLoader,
            ErrorBoundary: RouteErrorBoundary,
          },
        ],
        user,
      ),
    ],
    entry,
  );
}
