import { useId } from 'react';

import { FormAlert } from '~/shared/components/reveal';
import { Button } from '~/shared/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '~/shared/components/ui/sheet';
import { Spinner } from '~/shared/components/ui/spinner';

/** Right-side drawer holding a create / edit form (list + drawer CRUD pattern). */
export function EntitySheet({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  submitting,
  submitLabel = 'Save',
  serverError,
  readOnly,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  submitting?: boolean;
  submitLabel?: string;
  serverError?: string | null;
  readOnly?: boolean;
  children: React.ReactNode;
}) {
  const formId = useId();
  return (
    <Sheet open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <SheetContent className="flex flex-col gap-0">
        <SheetHeader className="border-b">
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <form
          id={formId}
          noValidate
          onSubmit={onSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-4 py-5"
        >
          <FormAlert message={serverError} />
          {children}
        </form>
        <SheetFooter className="flex-row justify-end gap-2 border-t">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            {readOnly ? 'Close' : 'Cancel'}
          </Button>
          {!readOnly && (
            <Button type="submit" form={formId} disabled={submitting}>
              {submitting && <Spinner />}
              {submitLabel}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
