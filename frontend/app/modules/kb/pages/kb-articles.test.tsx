import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { makeUser } from '~/shared/test/auth';
import { server } from '~/shared/test/server';

import { apiError, ARTICLE, renderKb, serveArticles, serveWrite } from './kb-test-utils';

type User = ReturnType<typeof renderKb>['user'];

const CONTENT = 'Reset your password from the login page with "Forgot password".';

/** Fills the add form; the category is a Radix select (combobox + options). */
async function fillNewArticle(user: User) {
  await user.type(await screen.findByLabelText(/Title/), '  Reset your password ');
  await user.click(screen.getByRole('combobox', { name: /Category/ }));
  await user.click(await screen.findByRole('option', { name: 'Account' }));
  await user.type(screen.getByLabelText(/Content/), CONTENT);
}

describe('kb › list', () => {
  it('should show articles and send the URL state with the API names', async () => {
    const queries = serveArticles();
    renderKb('/kb?q=refund&category=BILLING&pageSize=50');

    expect(await screen.findByRole('button', { name: ARTICLE.title })).toBeInTheDocument();
    expect(screen.getAllByText('Billing').length).toBeGreaterThan(0);
    expect(Object.fromEntries(new URLSearchParams(queries[0]))).toEqual({
      q: 'refund',
      category: 'BILLING',
      page_size: '50',
    });
  });

  it('should offer "Add article" in the empty state without filters', async () => {
    serveArticles([]);
    renderKb();

    expect(await screen.findByText('No articles yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Add article' })).toHaveLength(2);
  });

  it('should say "No articles found" when a filter matches nothing', async () => {
    serveArticles([]);
    renderKb('/kb?category=TECHNICAL');

    expect(await screen.findByText('No articles found')).toBeInTheDocument();
  });

  it('should hide add, edit and delete without their rights and open articles read-only', async () => {
    serveArticles();
    const { user } = renderKb('/kb', makeUser(['kb.view']));

    await user.click(await screen.findByRole('button', { name: ARTICLE.title }));

    expect(await screen.findByRole('heading', { name: 'Article' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Title/)).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Close' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add article' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: `Delete ${ARTICLE.title}` }),
    ).not.toBeInTheDocument();
  });
});

describe('kb › add and edit', () => {
  it('should add an article with trimmed values and reload the list', async () => {
    const queries = serveArticles();
    const bodies = serveWrite('post', '*/api/kb/articles');
    const { user } = renderKb();

    await user.click(await screen.findByRole('button', { name: 'Add article' }));
    await fillNewArticle(user);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Article added')).toBeInTheDocument();
    expect(bodies).toEqual([
      { title: 'Reset your password', category: 'ACCOUNT', content: CONTENT },
    ]);
    await waitFor(() => expect(queries.length).toBe(2));
  });

  it('should check the length rules before sending', async () => {
    serveArticles();
    const bodies = serveWrite('post', '*/api/kb/articles');
    const { user } = renderKb();

    await user.click(await screen.findByRole('button', { name: 'Add article' }));
    await user.type(await screen.findByLabelText(/Title/), 'ab');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Use 3-200 characters')).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('should edit with PUT and show "Saving and indexing..." while it runs', async () => {
    serveArticles();
    const bodies = serveWrite('put', '*/api/kb/articles/7', () =>
      delay(50).then(() => HttpResponse.json(ARTICLE)),
    );
    const { user } = renderKb();

    await user.click(await screen.findByRole('button', { name: `Edit ${ARTICLE.title}` }));
    const title = await screen.findByLabelText(/Title/);
    expect(title).toHaveValue(ARTICLE.title);
    await user.clear(title);
    await user.type(title, 'Double charges');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('button', { name: /Saving and indexing/ })).toBeDisabled();
    expect(await screen.findByText('Article saved')).toBeInTheDocument();
    expect(bodies).toEqual([
      { title: 'Double charges', category: 'BILLING', content: ARTICLE.content },
    ]);
  });

  it('should show DUPLICATE_TITLE on the title field', async () => {
    serveArticles();
    serveWrite('put', '*/api/kb/articles/7', () =>
      apiError(409, 'DUPLICATE_TITLE', 'An article with this title already exists.', {
        title: 'An article with this title already exists.',
      }),
    );
    const { user } = renderKb();

    await user.click(await screen.findByRole('button', { name: `Edit ${ARTICLE.title}` }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('An article with this title already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Edit article' })).toBeInTheDocument();
  });

  it('should toast EMBEDDING_FAILED and keep the sheet open', async () => {
    serveArticles();
    serveWrite('put', '*/api/kb/articles/7', () =>
      apiError(502, 'EMBEDDING_FAILED', 'Voyage AI failed.'),
    );
    const { user } = renderKb();

    await user.click(await screen.findByRole('button', { name: `Edit ${ARTICLE.title}` }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Could not index article, try again')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Edit article' })).toBeInTheDocument();
  });
});

describe('kb › delete and deep link', () => {
  it('should delete after confirming', async () => {
    serveArticles();
    const bodies = serveWrite(
      'delete',
      '*/api/kb/articles/7',
      () => new HttpResponse(null, { status: 204 }),
    );
    const { user } = renderKb();

    await user.click(await screen.findByRole('button', { name: `Delete ${ARTICLE.title}` }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete article' }));

    expect(await screen.findByText('Article deleted')).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
  });

  it('should open the article of ?article=<id> and drop the param on close', async () => {
    const queries = serveArticles([]);
    const { user } = renderKb('/kb?article=7');

    expect(await screen.findByRole('heading', { name: 'Edit article' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Title/)).toHaveValue(ARTICLE.title);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    // Dropping the param reloads the list once, now without `article`.
    await waitFor(() => expect(queries.length).toBe(2));
    expect(screen.queryByRole('heading', { name: 'Edit article' })).not.toBeInTheDocument();
  });

  it('should toast a link to an article that no longer exists', async () => {
    serveArticles();
    server.use(
      http.get('*/api/kb/articles/99', () => apiError(404, 'NOT_FOUND', 'Article not found.')),
    );
    renderKb('/kb?article=99');

    expect(await screen.findByText('That article no longer exists.')).toBeInTheDocument();
  });
});
