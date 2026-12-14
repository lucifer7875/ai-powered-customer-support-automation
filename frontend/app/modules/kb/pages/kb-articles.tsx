import { LibraryBig } from 'lucide-react';

import { EmptyState } from '~/shared/components/empty-state';
import { PageHeader } from '~/shared/components/page-header';
import { pageTitle } from '~/shared/constants/app';
import type { RouteHandle } from '~/shared/constants/route-handle';

export const handle: RouteHandle = { breadcrumb: 'Knowledge base', permission: 'kb.view' };

export function meta() {
  return [{ title: pageTitle('Knowledge base') }];
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Knowledge base page at `/kb`. Placeholder until FE-008 adds the article list and
 * add / edit / delete.
 */
export default function KbArticles() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge base"
        description="Help articles the AI searches before it drafts a reply."
      />
      <div className="rounded-xl border">
        <EmptyState
          icon={LibraryBig}
          title="No articles to show yet"
          description="Adding, editing and deleting articles is coming in a later update."
        />
      </div>
    </div>
  );
}
