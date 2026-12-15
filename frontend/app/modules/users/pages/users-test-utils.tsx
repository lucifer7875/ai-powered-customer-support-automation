// Shared fixtures of the users page tests (imported only by *.test.tsx files).
import { http, HttpResponse } from 'msw';

import type { Page, Role, User } from '~/shared/lib/api-types';
import { makeUser } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';
import { signedIn } from '~/shared/test/signed-in';

import UsersList, { clientLoader } from './users-list';

// Test-only value (not a real secret).
export const PASSWORD = 'Sample#Pass1'; // pragma: allowlist secret

export const ROLES: Role[] = [
  role(1, 'Super Admin', true),
  role(2, 'Support Agent', false),
  role(3, 'Viewer', false),
];

function role(id: number, name: string, isSystem: boolean): Role {
  return {
    id,
    name,
    description: '',
    is_system: isSystem,
    permissions: [],
    user_count: 1,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
  };
}

export const RAVI: User = {
  id: 7,
  name: 'Ravi Kumar',
  email: 'ravi@example.com',
  is_active: true,
  must_change_password: false,
  role: { id: 2, name: 'Support Agent', is_system: false },
  last_login_at: null,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};

const page = (items: User[]): Page<User> => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
});

/** Serves the users and roles lists and records the users query strings. */
export function serveLists(items: User[] = [RAVI]) {
  const queries: string[] = [];
  server.use(
    http.get('*/api/users', ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json(page(items));
    }),
    http.get('*/api/roles', () => HttpResponse.json(ROLES)),
  );
  return queries;
}

export const conflict = (code: string, message: string, fieldErrors = {}) =>
  HttpResponse.json(
    { code, message, field_errors: fieldErrors, request_id: 'req-409' },
    { status: 409 },
  );

export function renderUsers(entry = '/users', user = makeUser()) {
  return renderRoutes(
    [signedIn([{ path: 'users', Component: UsersList, loader: clientLoader }], user)],
    entry,
  );
}
