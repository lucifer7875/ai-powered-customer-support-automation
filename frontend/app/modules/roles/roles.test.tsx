import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { PermissionModule, Role } from '~/shared/lib/api-types';
import { makeUser } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';
import { signedIn } from '~/shared/test/signed-in';

import RoleDetail, { clientLoader as detailLoader } from './pages/role-detail';
import RolesList, { clientLoader as listLoader } from './pages/roles-list';

const MODULES: PermissionModule[] = [
  {
    key: 'tickets',
    label: 'Tickets',
    rights: [
      { key: 'tickets.view', right: 'view', label: 'View' },
      { key: 'tickets.create', right: 'create', label: 'Create' },
      { key: 'tickets.review', right: 'review', label: 'Review' },
    ],
  },
  {
    key: 'dashboard',
    label: 'Dashboard',
    rights: [{ key: 'dashboard.view', right: 'view', label: 'View' }],
  },
];

function role(id: number, name: string, extra: Partial<Role> = {}): Role {
  return {
    id,
    name,
    description: '',
    is_system: false,
    permissions: [],
    user_count: 0,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...extra,
  };
}

const SUPER = role(1, 'Super Admin', {
  is_system: true,
  permissions: ['tickets.view', 'tickets.create', 'tickets.review', 'dashboard.view'],
  user_count: 1,
});
const VIEWER = role(4, 'Viewer', { description: 'Read only', permissions: ['tickets.view'] });

const conflict = (code: string, message: string, fieldErrors = {}) =>
  HttpResponse.json({ code, message, field_errors: fieldErrors, request_id: 'r' }, { status: 409 });

function renderRoles(entry: string, user = makeUser()) {
  return renderRoutes(
    [
      signedIn(
        [
          { path: 'roles', Component: RolesList, loader: listLoader },
          { path: 'roles/:id', Component: RoleDetail, loader: detailLoader },
        ],
        user,
      ),
    ],
    entry,
  );
}

beforeEach(() => {
  server.use(
    http.get('*/api/roles', () => HttpResponse.json([SUPER, VIEWER])),
    http.get('*/api/roles/1', () => HttpResponse.json(SUPER)),
    http.get('*/api/roles/4', () => HttpResponse.json(VIEWER)),
    http.get('*/api/permissions', () => HttpResponse.json(MODULES)),
  );
});

describe('roles › list', () => {
  it('should list roles with plain names, Edit for each role but Super Admin, no add or delete', async () => {
    renderRoles('/roles');

    expect(await screen.findByText('Super Admin')).toBeInTheDocument();
    expect(screen.getByText('System')).toBeInTheDocument();
    expect(screen.getByText('Read only')).toBeInTheDocument();
    // Names are text, not links: only the Edit button opens a role.
    expect(screen.queryByRole('link', { name: 'Viewer' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit Viewer' })).toHaveAttribute('href', '/roles/4');
    expect(screen.queryByRole('link', { name: 'Edit Super Admin' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New role' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });

  it('should open the editor from Edit', async () => {
    const { user } = renderRoles('/roles');
    await user.click(await screen.findByRole('link', { name: 'Edit Viewer' }));

    expect(await screen.findByLabelText('Name')).toHaveValue('Viewer');
    expect(screen.getByRole('button', { name: 'Save role' })).toBeInTheDocument();
  });

  it('should hide Edit without roles.edit', async () => {
    renderRoles('/roles', makeUser(['roles.view']));

    await screen.findByText('Viewer');
    expect(screen.queryByRole('link', { name: 'Edit Viewer' })).not.toBeInTheDocument();
  });
});

describe('roles › form', () => {
  it('should tick single rights and whole rows, and send the keys in grid order', async () => {
    let body: unknown;
    server.use(
      http.put('*/api/roles/4', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(VIEWER);
      }),
    );
    const { user } = renderRoles('/roles/4');

    await user.click(await screen.findByRole('checkbox', { name: 'Dashboard: View' }));
    await user.click(screen.getByRole('checkbox', { name: 'All Tickets rights' }));
    expect(screen.getByRole('checkbox', { name: 'Tickets: Review' })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Tickets: Create' }));
    expect(screen.getByRole('checkbox', { name: 'All Tickets rights' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Save role' }));

    await waitFor(() =>
      expect(body).toEqual({
        name: 'Viewer',
        description: 'Read only',
        permissions: ['tickets.view', 'tickets.review', 'dashboard.view'],
      }),
    );
    // Saved: back on the list.
    expect(await screen.findByRole('link', { name: 'Edit Viewer' })).toBeInTheDocument();
  });

  it('should show DUPLICATE_ROLE_NAME on the name field', async () => {
    server.use(
      http.put('*/api/roles/4', () =>
        conflict('DUPLICATE_ROLE_NAME', 'A role with this name already exists.', {
          name: 'A role with this name already exists.',
        }),
      ),
    );
    const { user } = renderRoles('/roles/4');

    expect(await screen.findByLabelText('Name')).toHaveValue('Viewer');
    expect(screen.getByRole('checkbox', { name: 'Tickets: View' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Save role' }));

    expect(await screen.findByText('A role with this name already exists.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
  });

  it('should open Super Admin read-only with every right ticked', async () => {
    renderRoles('/roles/1');

    expect(
      await screen.findByText("Super Admin always has every right. It can't be edited or deleted."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Tickets: Review' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Tickets: Review' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save role' })).not.toBeInTheDocument();
  });

  it('should be read-only without roles.edit', async () => {
    renderRoles('/roles/4', makeUser(['roles.view']));

    expect(await screen.findByLabelText('Name')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save role' })).not.toBeInTheDocument();
  });

  it('should treat a non-numeric id as not found without calling the server', async () => {
    await expect(
      detailLoader({ request: new Request('http://localhost/roles/abc'), params: { id: 'abc' } }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
