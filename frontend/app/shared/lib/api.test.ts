import { http, HttpResponse } from 'msw';

import { server } from '~/shared/test/server';

import { apiDelete, apiGet, apiPost, apiPut } from './api';
import { ApiError, parseError } from './errors';

describe('api › apiGet', () => {
  it('should return the JSON body and send only non-empty query params', async () => {
    let query = '';
    server.use(
      http.get('*/api/tickets', ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({ items: [], total: 0, page: 2, page_size: 20 });
      }),
    );

    const page = await apiGet('/api/tickets', { page: 2, status: 'NEW', q: '', category: null });

    expect(page).toEqual({ items: [], total: 0, page: 2, page_size: 20 });
    expect(query).toBe('?page=2&status=NEW');
  });

  it('should throw ApiError with the server code, message, field errors and request id', async () => {
    server.use(
      http.get('*/api/tickets', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'Some fields are invalid.',
            field_errors: { page_size: 'Input should be less than or equal to 100' },
            request_id: 'req-123',
          },
          { status: 422 },
        ),
      ),
    );

    const error = await apiGet('/api/tickets', { page_size: 101 }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(parseError(error)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Some fields are invalid.',
      fieldErrors: { page_size: 'Input should be less than or equal to 100' },
      requestId: 'req-123',
    });
  });

  it('should fall back to HTTP_<status> when the error body is not JSON', async () => {
    server.use(
      http.get('*/api/tickets/1', () =>
        HttpResponse.text('Bad gateway', { status: 502, headers: { 'X-Request-ID': 'req-9' } }),
      ),
    );

    const error = await apiGet('/api/tickets/1').catch((e: unknown) => e);

    expect(parseError(error)).toMatchObject({ code: 'HTTP_502', requestId: 'req-9' });
  });

  it('should report a request that never reached the server as a network error', async () => {
    server.use(http.get('*/api/tickets', () => HttpResponse.error()));

    const error = await apiGet('/api/tickets').catch((e: unknown) => e);

    expect(parseError(error).code).toBe('NETWORK');
  });
});

describe('api › apiPost / apiPut / apiDelete', () => {
  it('should send the body as JSON and return the created item', async () => {
    let sent: unknown;
    server.use(
      http.post('*/api/tickets', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ id: 7 }, { status: 201 });
      }),
    );

    const created = await apiPost('/api/tickets', { subject: 'Cannot log in' });

    expect(created).toEqual({ id: 7 });
    expect(sent).toEqual({ subject: 'Cannot log in' });
  });

  it('should send PUT with a JSON body', async () => {
    let method = '';
    server.use(
      http.put('*/api/kb/articles/3', async ({ request }) => {
        method = request.method;
        return HttpResponse.json(await request.json());
      }),
    );

    const updated = await apiPut('/api/kb/articles/3', { title: 'Reset password' });

    expect(method).toBe('PUT');
    expect(updated).toEqual({ title: 'Reset password' });
  });

  it('should resolve on 204 and throw NOT_FOUND for a missing item', async () => {
    server.use(
      http.delete('*/api/tickets/1', () => new HttpResponse(null, { status: 204 })),
      http.delete('*/api/tickets/999', () =>
        HttpResponse.json(
          { code: 'NOT_FOUND', message: 'Ticket 999 not found', field_errors: {}, request_id: 'r' },
          { status: 404 },
        ),
      ),
    );

    await expect(apiDelete('/api/tickets/1')).resolves.toBeUndefined();
    const error = await apiDelete('/api/tickets/999').catch((e: unknown) => e);
    expect(parseError(error)).toMatchObject({ code: 'NOT_FOUND', message: 'Ticket 999 not found' });
  });
});

describe('api › session refresh', () => {
  const unauthenticated = () =>
    HttpResponse.json({ code: 'UNAUTHENTICATED', message: 'Please log in.' }, { status: 401 });

  it('should refresh the session once on a 401 and repeat the request', async () => {
    let ticketCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get('*/api/tickets', () => {
        ticketCalls += 1;
        return ticketCalls === 1 ? unauthenticated() : HttpResponse.json({ items: [] });
      }),
      http.post('*/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({ id: 1 });
      }),
    );

    await expect(apiGet('/api/tickets')).resolves.toEqual({ items: [] });
    expect(ticketCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });

  it('should give up with 401 when the refresh fails', async () => {
    let ticketCalls = 0;
    server.use(
      http.get('*/api/tickets', () => {
        ticketCalls += 1;
        return unauthenticated();
      }),
      http.post('*/api/auth/refresh', unauthenticated),
    );

    const error = await apiGet('/api/tickets').catch((e: unknown) => e);

    expect(parseError(error).code).toBe('UNAUTHENTICATED');
    expect(ticketCalls).toBe(1);
  });

  it('should share ONE refresh between parallel 401s', async () => {
    let refreshCalls = 0;
    const seen = new Set<string>();
    server.use(
      http.get('*/api/:thing', ({ params }) => {
        const thing = String(params.thing);
        // Each path fails once, then succeeds after the shared refresh.
        if (!seen.has(thing)) {
          seen.add(thing);
          return unauthenticated();
        }
        return HttpResponse.json({ thing });
      }),
      http.post('*/api/auth/refresh', async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return HttpResponse.json({ id: 1 });
      }),
    );

    const results = await Promise.all([apiGet('/api/a'), apiGet('/api/b'), apiGet('/api/c')]);

    expect(results).toEqual([{ thing: 'a' }, { thing: 'b' }, { thing: 'c' }]);
    expect(refreshCalls).toBe(1);
  });

  it('should not refresh when the login itself answers 401 (wrong password)', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(
          { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
          { status: 401 },
        ),
      ),
      http.post('*/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({ id: 1 });
      }),
    );

    const error = await apiPost('/api/auth/login', { email: 'a@b.co', password: 'x' }).catch(
      (e: unknown) => e,
    );

    expect(parseError(error).code).toBe('INVALID_CREDENTIALS');
    expect(refreshCalls).toBe(0);
  });
});
