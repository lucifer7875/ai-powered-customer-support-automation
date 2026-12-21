import { TICKET_CATEGORY_LABEL } from '~/shared/constants/status';
import type { KbArticle, TicketCategory } from '~/shared/lib/api-types';

/** URL filters of `/kb` that are sent to `GET /api/kb/articles` as they are. */
export const KB_FILTERS = ['category'] as const;

/** URL param of the deep link `/kb?article=<id>` (used by the ticket sources list). */
export const ARTICLE_PARAM = 'article';

export const CATEGORY_OPTIONS = Object.entries(TICKET_CATEGORY_LABEL).map(([value, label]) => ({
  value,
  label,
}));

/** Field limits: the same as the server (`KbArticleIn`). */
export const KB_LIMITS = {
  title: { min: 3, max: 200 },
  content: { min: 20, max: 10000 },
};

/** Form values of the article sheet; `category` is '' until one is picked. */
export interface KbForm {
  title: string;
  category: TicketCategory | '';
  content: string;
}

export const EMPTY_KB_FORM: KbForm = { title: '', category: '', content: '' };

export const articleToForm = (article: KbArticle): KbForm => ({
  title: article.title,
  category: article.category,
  content: article.content,
});

/** The deep-linked article id from the URL, or null when it is missing or not a whole number. */
export function linkedArticleId(searchParams: URLSearchParams): number | null {
  const raw = searchParams.get(ARTICLE_PARAM);
  if (!raw || !/^\d{1,9}$/.test(raw)) return null;
  return Number(raw);
}
