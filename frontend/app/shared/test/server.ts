import { setupServer } from 'msw/node';

/**
 * MSW server for mocking HTTP calls (`fetch`, XHR uploads); started in vitest.setup.ts, handlers
 * added per test: `server.use(http.get('https://api.example.com/items', () => HttpResponse.json([])))`.
 */
export const server = setupServer();
