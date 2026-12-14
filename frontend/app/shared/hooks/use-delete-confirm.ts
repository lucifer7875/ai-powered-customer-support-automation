import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { toast } from 'sonner';

import { apiDelete } from '~/shared/lib/api';
import { toastError } from '~/shared/lib/errors';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description State for "Delete ... ?" with `ConfirmDialog` on a list page: `ask(item)` opens the
 * dialog, `confirm()` calls `DELETE pathOf(item)`, shows `successMessage`, closes the dialog and
 * reloads the page data. A refusal (e.g. `LAST_SUPER_ADMIN`, `CANNOT_CHANGE_SELF`) shows the server's
 * message as a toast and keeps the dialog open.
 */
export function useDeleteConfirm<T>(pathOf: (item: T) => string, successMessage: string) {
  const { revalidate } = useRevalidator();
  const [target, setTarget] = useState<T | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirm() {
    if (target === null) return;
    setDeleting(true);
    try {
      await apiDelete(pathOf(target));
      toast.success(successMessage);
      setTarget(null);
      await revalidate();
    } catch (error) {
      toastError(error);
    } finally {
      setDeleting(false);
    }
  }

  return {
    target,
    deleting,
    ask: (item: T) => setTarget(item),
    /** For `ConfirmDialog`'s `onOpenChange`: closing clears the target. */
    onOpenChange: (open: boolean) => {
      if (!open) setTarget(null);
    },
    confirm: () => void confirm(),
  };
}
