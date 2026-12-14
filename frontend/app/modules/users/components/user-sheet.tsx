import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { EntitySheet } from '~/shared/components/entity-sheet';
import { useAuth } from '~/shared/hooks/use-auth';
import { apiPost, apiPut } from '~/shared/lib/api';
import type { Role, User, UserCreateInput, UserUpdateInput } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError, toastError } from '~/shared/lib/errors';
import { showFirstError } from '~/shared/lib/validation';

import {
  EMPTY_USER_FORM,
  passwordChoice,
  roleOptions,
  type UserForm,
  userToForm,
} from '../constants';
import { UserFields } from './user-fields';

const CREATE_ORDER = ['name', 'email', 'role_id', 'password'] as const;
const EDIT_ORDER = ['name', 'email', 'role_id', 'is_active'] as const;

/** `PUT /api/users/{id}` for an existing user, else `POST /api/users`. */
async function saveUser(user: User | null, values: UserForm) {
  const base = { name: values.name, email: values.email, role_id: Number(values.role_id) };
  if (user) {
    const body: UserUpdateInput = { ...base, is_active: values.is_active };
    await apiPut<User>(`/api/users/${user.id}`, body);
    toast.success('User saved');
    return;
  }
  const body: UserCreateInput = { ...base, ...passwordChoice(values) };
  await apiPost<User>('/api/users', body);
  toast.success('User added', { description: `We emailed the login details to ${values.email}.` });
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Create / edit a user in a side sheet (FE-017). `DUPLICATE_EMAIL` shows on the email
 * field; other refusals (`LAST_SUPER_ADMIN`, `CANNOT_CHANGE_SELF`, `FORBIDDEN`) are toasts. The
 * Super Admin role is offered only to a Super Admin. Mount it with a `key` per user.
 */
export function UserSheet({
  onClose,
  user,
  roles,
  onSaved,
}: {
  onClose: () => void;
  /** The user to edit, or `null` to create one. */
  user: User | null;
  roles: Role[];
  onSaved: () => void;
}) {
  const { user: actor } = useAuth();
  const form = useForm<UserForm>({ defaultValues: user ? userToForm(user) : EMPTY_USER_FORM });
  const order = user ? EDIT_ORDER : CREATE_ORDER;
  const actorIsSuperAdmin = actor?.role.is_system === true;

  async function submit(values: UserForm) {
    try {
      await saveUser(user, values);
      onSaved();
      onClose();
    } catch (error) {
      // Field errors (e.g. DUPLICATE_EMAIL on `email`) go on the form; refusals are toasts.
      if (!applyFieldErrors(parseError(error).fieldErrors, form.setError, order)) toastError(error);
    }
  }

  return (
    <EntitySheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={user ? 'Edit user' : 'Add user'}
      description={
        user ? 'Change the details, role or access.' : 'The user logs in with this email.'
      }
      submitLabel={user ? 'Save' : 'Add user'}
      submitting={form.formState.isSubmitting}
      onSubmit={form.handleSubmit(submit, showFirstError(form, order))}
    >
      <UserFields
        control={form.control}
        isEdit={user !== null}
        isSelf={user !== null && user.id === actor?.id}
        roleOptions={roleOptions(roles, actorIsSuperAdmin, user?.role.id)}
      />
    </EntitySheet>
  );
}
