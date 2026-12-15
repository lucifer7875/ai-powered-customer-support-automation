import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { makeUser } from '~/shared/test/auth';
import { server } from '~/shared/test/server';

import { conflict, PASSWORD, RAVI, renderUsers, serveLists } from './users-test-utils';

describe('users › list', () => {
  it('should show users and send the URL state with the API names', async () => {
    const queries = serveLists();
    renderUsers('/users?q=ravi&sort=name&dir=DESC&role_id=2&pageSize=50');

    expect(await screen.findByText('Ravi Kumar')).toBeInTheDocument();
    expect(screen.getByText('ravi@example.com')).toBeInTheDocument();
    expect(screen.getByText('Never')).toBeInTheDocument();
    const params = new URLSearchParams(queries[0]);
    expect(Object.fromEntries(params)).toEqual({
      q: 'ravi',
      sort: 'name',
      order: 'desc',
      role_id: '2',
      page_size: '50',
    });
  });

  it('should show "No users found" for an empty result', async () => {
    serveLists([]);
    renderUsers();
    expect(await screen.findByText('No users found')).toBeInTheDocument();
  });

  it('should hide add, edit and delete without those rights', async () => {
    serveLists();
    renderUsers('/users', makeUser(['users.view']));

    await screen.findByText('Ravi Kumar');
    expect(screen.queryByRole('button', { name: 'Add user' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Ravi Kumar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Ravi Kumar' })).not.toBeInTheDocument();
  });

  it('should put the role filter in the URL and reload with it', async () => {
    const queries = serveLists();
    const { user } = renderUsers();
    await screen.findByText('Ravi Kumar');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Role' }), 'Viewer');

    await waitFor(() => expect(queries.at(-1)).toContain('role_id=3'));
  });
});

describe('users › add and edit', () => {
  it('should create a user with a number role id and the password', async () => {
    serveLists();
    let body: unknown;
    server.use(
      http.post('*/api/users', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...RAVI, id: 8 }, { status: 201 });
      }),
    );
    const { user } = renderUsers();
    await user.click(await screen.findByRole('button', { name: 'Add user' }));

    await user.type(screen.getByLabelText('Name'), 'Meera Shah');
    await user.type(screen.getByLabelText('Email'), 'meera@example.com');
    await user.click(screen.getByRole('combobox', { name: 'Role' }));
    await user.click(await screen.findByRole('option', { name: 'Viewer' }));
    await user.type(screen.getByLabelText('Password'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Add user' }));

    await waitFor(() =>
      expect(body).toEqual({
        name: 'Meera Shah',
        email: 'meera@example.com',
        role_id: 3,
        password: PASSWORD,
      }),
    );
    expect(await screen.findByText('User added')).toBeInTheDocument();
  });

  it('should show the first missing field and the password checklist', async () => {
    serveLists();
    const { user } = renderUsers();
    await user.click(await screen.findByRole('button', { name: 'Add user' }));

    await user.click(screen.getByRole('button', { name: 'Add user' }));

    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('8-15 characters')).toBeInTheDocument();
  });

  it('should offer the Super Admin role only to a Super Admin', async () => {
    serveLists();
    const agentAdmin = { ...makeUser(), role: { id: 2, name: 'User admin', is_system: false } };
    const { user } = renderUsers('/users', agentAdmin);
    await user.click(await screen.findByRole('button', { name: 'Add user' }));

    await user.click(screen.getByRole('combobox', { name: 'Role' }));

    expect(await screen.findByRole('option', { name: 'Viewer' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Super Admin' })).not.toBeInTheDocument();
  });

  it('should show DUPLICATE_EMAIL on the email field', async () => {
    serveLists();
    server.use(
      http.put('*/api/users/7', () =>
        conflict('DUPLICATE_EMAIL', 'A user with this email already exists.', {
          email: 'A user with this email already exists.',
        }),
      ),
    );
    const { user } = renderUsers();
    await user.click(await screen.findByRole('button', { name: 'Edit Ravi Kumar' }));

    expect(screen.getByLabelText('Name')).toHaveValue('Ravi Kumar');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('A user with this email already exists.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('should not let you switch off your own account', async () => {
    serveLists([{ ...RAVI, id: 1, name: 'Asha Rao' }]);
    const { user } = renderUsers();
    await user.click(await screen.findByRole('button', { name: 'Edit Asha Rao' }));

    expect(screen.getByRole('switch', { name: 'Active' })).toBeDisabled();
    expect(screen.getByText("You can't deactivate your own account.")).toBeInTheDocument();
  });
});

describe('users › delete', () => {
  it('should delete after confirming and reload the list', async () => {
    const queries = serveLists();
    let deleted = false;
    server.use(
      http.delete('*/api/users/7', () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderUsers();
    await user.click(await screen.findByRole('button', { name: 'Delete Ravi Kumar' }));

    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete user' }));

    await waitFor(() => expect(deleted).toBe(true));
    expect(await screen.findByText('User deleted')).toBeInTheDocument();
    expect(queries.length).toBeGreaterThan(1);
  });

  it('should show LAST_SUPER_ADMIN as a toast and keep the dialog', async () => {
    serveLists();
    server.use(
      http.delete('*/api/users/7', () =>
        conflict('LAST_SUPER_ADMIN', 'At least one active Super Admin must remain.'),
      ),
    );
    const { user } = renderUsers();
    await user.click(await screen.findByRole('button', { name: 'Delete Ravi Kumar' }));
    await user.click(screen.getByRole('button', { name: 'Delete user' }));

    expect(
      await screen.findByText('At least one active Super Admin must remain.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
