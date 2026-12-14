import { useId, useState } from 'react';
import { Crop, ImagePlus, Loader2, X } from 'lucide-react';

import { RequiredMark } from '~/shared/components/required-mark';
import { Button } from '~/shared/components/ui/button';
import type { UploadPurpose } from '~/shared/constants/image-rules';
import { useImageUpload } from '~/shared/hooks/use-image-upload';
import { fileSrc } from '~/shared/lib/upload';
import { cn } from '~/shared/lib/utils';

export interface FileValue {
  id: string;
  url: string;
}

/** Square drop target: click / Enter / Space opens the file dialog, a dropped file is handled. */
function DropZone({
  labelId,
  hintId,
  value,
  busy,
  progress,
  disabled,
  onOpen,
  onFile,
}: {
  labelId: string;
  hintId: string;
  value: FileValue | null;
  busy: boolean;
  progress: number | null;
  disabled?: boolean;
  onOpen: () => void;
  onFile: (file: File | undefined) => void;
}) {
  const [dragging, setDragging] = useState(false);
  // No new pick while disabled or while an upload is running.
  const canPick = !disabled && !busy;

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-labelledby={labelId}
      aria-describedby={hintId}
      aria-busy={busy}
      onClick={() => canPick && onOpen()}
      onKeyDown={(e) => {
        if (canPick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (canPick) onFile(e.dataTransfer.files[0]);
      }}
      className={cn(
        'relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed bg-muted/40 text-muted-foreground transition-colors outline-none hover:border-primary/60 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 size-28',
        dragging && 'border-primary bg-accent',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      {value ? (
        <img src={fileSrc(value.url)} alt="" className="h-full w-full object-cover" />
      ) : (
        <ImagePlus className="size-6" aria-hidden />
      )}
      {busy && (
        <span className="absolute inset-0 flex items-center justify-center gap-1 bg-background/80 text-xs font-medium">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {progress}%
        </span>
      )}
    </div>
  );
}

/**
 * Single image picker: drag/drop or browse, checks
 * type / size / pixel size for `purpose`, offers a crop when only the ratio is wrong, then uploads
 * with progress and shows a preview.
 */
export function FileUpload({
  purpose,
  value,
  onChange,
  label = 'Image',
  required,
  disabled,
}: {
  purpose: UploadPurpose;
  value: FileValue | null;
  onChange: (file: FileValue | null) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const { open, handle, progress, busy, error, canCrop, crop, hint, elements } = useImageUpload(
    purpose,
    onChange,
  );

  return (
    <div className="space-y-2">
      <div className="flex gap-1 text-sm font-medium">
        <span id={`${id}-label`}>{label}</span>
        {required && <RequiredMark />}
      </div>
      <div className="flex items-start gap-3">
        <DropZone
          labelId={`${id}-label`}
          hintId={`${id}-hint`}
          value={value}
          busy={busy}
          progress={progress}
          disabled={disabled}
          onOpen={open}
          onFile={(file) => void handle(file)}
        />
        {value && !disabled && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <X aria-hidden /> Remove
          </Button>
        )}
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {hint} Click or drop a file.
      </p>
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <span>{error}</span>
          {canCrop && (
            <Button type="button" variant="outline" size="sm" onClick={crop}>
              <Crop aria-hidden /> Crop image
            </Button>
          )}
        </div>
      )}
      {elements}
    </div>
  );
}
