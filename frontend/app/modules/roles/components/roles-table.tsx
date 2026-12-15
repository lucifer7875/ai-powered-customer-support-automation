import { Pencil } from 'lucide-react';
import { Link } from 'react-router';

import { StatusBadge } from '~/shared/components/status-badge';
import { Button } from '~/shared/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/shared/components/ui/table';
import type { Role } from '~/shared/lib/api-types';

import { ROLES_PATH } from '../constants';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Roles table: name with a "System" badge for Super Admin, description, and an Edit
 * button (`canEdit`) that opens the role editor. Super Admin gets no Edit: it can't be changed.
 * Rows keep one height whether or not they have the button.
 */
export function RolesTable({ roles, canEdit }: { roles: Role[]; canEdit: boolean }) {
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Name</TableHead>
            <TableHead scope="col">Description</TableHead>
            {canEdit && (
              <TableHead scope="col" className="w-16">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {roles.map((role) => (
            // h-14: the Super Admin row (no button) stays as tall as the others.
            <TableRow key={role.id} className="h-14">
              <TableCell>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{role.name}</span>
                  {role.is_system && <StatusBadge label="System" tone="info" />}
                </div>
              </TableCell>
              <TableCell className="whitespace-normal text-muted-foreground">
                {role.description || 'No description'}
              </TableCell>
              {canEdit && (
                <TableCell className="text-right">
                  {!role.is_system && (
                    <Button variant="ghost" size="icon" asChild>
                      <Link
                        to={`${ROLES_PATH}/${role.id}`}
                        viewTransition
                        aria-label={`Edit ${role.name}`}
                      >
                        <Pencil aria-hidden />
                      </Link>
                    </Button>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
