import { Info } from 'lucide-react';
import { type Control, Controller, useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { TextareaField, TextField } from '~/shared/components/form-fields';
import { FormAlert } from '~/shared/components/reveal';
import { Button } from '~/shared/components/ui/button';
import { Card, CardContent } from '~/shared/components/ui/card';
import { Spinner } from '~/shared/components/ui/spinner';
import { apiPut } from '~/shared/lib/api';
import type { PermissionModule, Role, RoleInput } from '~/shared/lib/api-types';
import { applyFieldErrors, parseError, toastError } from '~/shared/lib/errors';
import { maxChars, showFirstError } from '~/shared/lib/validation';

import { ROLES_PATH } from '../constants';
import { RightsGrid } from './rights-grid';

const FIELD_ORDER = ['name', 'description'] as const;

const NAME_RULES = {
  required: 'Enter a name',
  minLength: { value: 2, message: 'Use at least 2 characters' },
  maxLength: maxChars(50),
};

function SystemRoleNote() {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
      Super Admin always has every right. It can't be edited or deleted.
    </p>
  );
}

function FormActions({ readOnly, submitting }: { readOnly: boolean; submitting: boolean }) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="outline" asChild>
        <Link to={ROLES_PATH} viewTransition>
          {readOnly ? 'Back to roles' : 'Cancel'}
        </Link>
      </Button>
      {!readOnly && (
        <Button type="submit" disabled={submitting}>
          {submitting && <Spinner />}
          Save role
        </Button>
      )}
    </div>
  );
}

/** The rights grid wired to the form's `permissions`, with the "within 15 minutes" note. */
function RightsFieldset({
  control,
  modules,
  readOnly,
}: {
  control: Control<RoleInput>;
  modules: PermissionModule[];
  readOnly: boolean;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Rights</legend>
      <Controller
        control={control}
        name="permissions"
        render={({ field }) => (
          <RightsGrid
            modules={modules}
            value={field.value}
            onChange={field.onChange}
            readOnly={readOnly}
          />
        )}
      />
      <p className="text-xs text-muted-foreground">
        Changes reach logged-in users within 15 minutes, or at their next login.
      </p>
    </fieldset>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Role form (FE-018): name, description and the rights grid of an existing role.
 * Read-only for Super Admin and for users without the edit right. `DUPLICATE_ROLE_NAME` shows on the
 * name field, an unknown right above the form, other refusals (`SYSTEM_ROLE_LOCKED`, `FORBIDDEN`)
 * as toasts. Saving goes back to the roles list.
 */
export function RoleForm({
  role,
  modules,
  readOnly,
}: {
  role: Role;
  modules: PermissionModule[];
  readOnly: boolean;
}) {
  const navigate = useNavigate();
  const form = useForm<RoleInput>({
    defaultValues: {
      name: role.name,
      description: role.description,
      permissions: role.permissions,
    },
  });

  async function submit(values: RoleInput) {
    try {
      await apiPut<Role>(`/api/roles/${role.id}`, values);
      toast.success('Role saved', { description: 'Users get the new rights within 15 minutes.' });
      await navigate(ROLES_PATH);
    } catch (error) {
      const { fieldErrors } = parseError(error);
      if (applyFieldErrors(fieldErrors, form.setError, FIELD_ORDER)) return;
      if (fieldErrors.permissions) form.setError('root', { message: fieldErrors.permissions });
      else toastError(error);
    }
  }

  return (
    <Card>
      <CardContent>
        <form
          noValidate
          onSubmit={form.handleSubmit(submit, showFirstError(form, FIELD_ORDER))}
          className="space-y-6"
        >
          <FormAlert message={form.formState.errors.root?.message} />
          {role.is_system && <SystemRoleNote />}
          <div className="grid gap-5 md:grid-cols-2">
            <TextField
              control={form.control}
              name="name"
              label="Name"
              autoComplete="off"
              disabled={readOnly}
              rules={NAME_RULES}
            />
            <TextareaField
              control={form.control}
              name="description"
              label="Description"
              disabled={readOnly}
              rows={3}
              maxLength={200}
            />
          </div>
          <RightsFieldset control={form.control} modules={modules} readOnly={readOnly} />
          <FormActions readOnly={readOnly} submitting={form.formState.isSubmitting} />
        </form>
      </CardContent>
    </Card>
  );
}
