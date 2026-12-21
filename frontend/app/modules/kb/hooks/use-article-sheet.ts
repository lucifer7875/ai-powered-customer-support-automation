import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';

import type { KbArticle } from '~/shared/lib/api-types';

import { ARTICLE_PARAM } from '../constants';

/** Which sheet is open: none, "add", or one article (edit, or read-only without `kb.edit`). */
export type SheetState =
  { mode: 'closed' } | { mode: 'add' } | { mode: 'open'; article: KbArticle };

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description Open / close state of the article sheet on `/kb`, including the deep link
 * `?article=<id>`: the linked article opens on load, closing drops the param (so a reload does not
 * open it again), and a link to a deleted article shows a toast and drops the param.
 */
export function useArticleSheet(linked: KbArticle | null, linkMissing: boolean) {
  const [, setSearchParams] = useSearchParams();
  const [sheet, setSheet] = useState<SheetState>(
    linked ? { mode: 'open', article: linked } : { mode: 'closed' },
  );

  function dropArticleParam() {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(ARTICLE_PARAM);
        return next;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    if (!linkMissing) return;
    toast.error('That article no longer exists.', { id: 'kb-missing-article' });
    dropArticleParam();
    // Runs once per missing link; dropArticleParam only wraps the stable setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkMissing]);

  return {
    sheet,
    add: () => setSheet({ mode: 'add' }),
    open: (article: KbArticle) => setSheet({ mode: 'open', article }),
    close: () => {
      setSheet({ mode: 'closed' });
      if (linked) dropArticleParam();
    },
  };
}
