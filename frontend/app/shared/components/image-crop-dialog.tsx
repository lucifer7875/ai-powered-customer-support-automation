import { useEffect, useId, useState } from 'react';
import Cropper, { type Point } from 'react-easy-crop';

import { Button } from '~/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/shared/components/ui/dialog';
import { Spinner } from '~/shared/components/ui/spinner';
import type { ImageRule } from '~/shared/constants/image-rules';
import {
  type Area,
  checkImageFile,
  cropImage,
  cropOutputSize,
  type Size,
} from '~/shared/lib/image';

/** Object URL + original file of the image to crop. */
type CropSource = { url: string; file: File };

/** Live preview of the cropped result, rendered when a drag / zoom settles. */
function useCropPreview(source: CropSource | null, area: Area | null, rule: ImageRule) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!source || !area) return;
    let url: string | null = null;
    // Set when a newer crop replaces this one, so an old result never overwrites a newer one.
    let stale = false;
    cropImage(source.url, area, rule, source.file.type)
      .then((blob) => {
        if (stale) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch(() => !stale && setPreview(null));
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source, area, rule]);
  return preview;
}

/** Preview box in the rule's ratio plus the output size (or a "too small" warning). */
function CropPreview({
  preview,
  out,
  tooSmall,
  rule,
}: {
  preview: string | null;
  out: Size | null;
  tooSmall: boolean;
  rule: ImageRule;
}) {
  const [rw, rh] = rule.ratio;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Preview</p>
      <div
        className="overflow-hidden rounded-lg border bg-muted"
        style={{ aspectRatio: `${rw} / ${rh}` }}
      >
        {preview && <img src={preview} alt="Cropped preview" className="size-full" />}
      </div>
      {out && (
        <p
          role="status"
          className={tooSmall ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}
        >
          {tooSmall
            ? `${out.width} × ${out.height} px is under the ${rule.minWidth} × ${rule.minHeight} px minimum. Zoom out.`
            : `Saved as ${out.width} × ${out.height} px.`}
        </p>
      )}
    </div>
  );
}

function ZoomSlider({
  zoom,
  onZoomChange,
}: {
  zoom: number;
  onZoomChange: (zoom: number) => void;
}) {
  const zoomId = useId();
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={zoomId} className="text-sm font-medium">
        Zoom
      </label>
      <input
        id={zoomId}
        type="range"
        min={1}
        max={4}
        step={0.05}
        value={zoom}
        onChange={(e) => onZoomChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-primary"
      />
    </div>
  );
}

/** Drag + zoom area (react-easy-crop); empty while there is no image. */
function CropArea({
  image,
  crop,
  zoom,
  aspect,
  onCropChange,
  onZoomChange,
  onAreaChange,
}: {
  image: string | undefined;
  crop: Point;
  zoom: number;
  aspect: number;
  onCropChange: (crop: Point) => void;
  onZoomChange: (zoom: number) => void;
  onAreaChange: (area: Area) => void;
}) {
  return (
    <div className="relative h-72 overflow-hidden rounded-lg bg-muted md:h-96">
      {image && (
        <Cropper
          image={image}
          crop={crop}
          zoom={zoom}
          maxZoom={4}
          aspect={aspect}
          objectFit="contain"
          onCropChange={onCropChange}
          onZoomChange={onZoomChange}
          onCropComplete={(_, pixels) => onAreaChange(pixels)}
        />
      )}
    </div>
  );
}

/** Output size for the current crop, and whether it is under the rule's minimum. */
function checkOutput(area: Area | null, rule: ImageRule): { out: Size | null; tooSmall: boolean } {
  if (!area) return { out: null, tooSmall: false };
  const out = cropOutputSize(area, rule);
  return { out, tooSmall: out.width < rule.minWidth || out.height < rule.minHeight };
}

/** Save error (if any) plus the Cancel / Save crop buttons. */
function CropFooter({
  error,
  saving,
  canSave,
  onCancel,
  onSave,
}: {
  error: string | null;
  saving: boolean;
  canSave: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" disabled={saving || !canSave} onClick={onSave}>
          {saving && <Spinner />}
          Save crop
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Crop an image to the field's ratio (drag + zoom), preview the result with its output
 * size, then hand back a file that already meets the rule. The result is checked again here.
 */
export function ImageCropDialog({
  source,
  rule,
  maxMb,
  onCancel,
  onCropped,
}: {
  /** Object URL + original file of the image to crop; null closes the dialog. */
  source: CropSource | null;
  rule: ImageRule;
  maxMb: number;
  onCancel: () => void;
  onCropped: (file: File) => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [rw, rh] = rule.ratio;

  // Fresh crop for every image.
  const [shownFor, setShownFor] = useState(source?.url);
  if (source?.url !== shownFor) {
    setShownFor(source?.url);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
    setError(null);
  }

  const { out, tooSmall } = checkOutput(area, rule);

  const preview = useCropPreview(source, area, rule);

  const save = async () => {
    if (!source || !area) return;
    setSaving(true);
    setError(null);
    try {
      const blob = await cropImage(source.url, area, rule, source.file.type);
      const file = new File([blob], source.file.name, { type: source.file.type });
      const check = checkImageFile(file, maxMb);
      if (!check.ok) setError(check.message);
      else onCropped(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't crop this image.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!source} onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Crop image</DialogTitle>
          <DialogDescription>
            Drag to position and zoom to adjust. The image is cropped to {rw}:{rh} and saved at up
            to {rule.recWidth} × {rule.recHeight} px.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-[1fr_12rem]">
          <CropArea
            image={source?.url}
            crop={crop}
            zoom={zoom}
            aspect={rw / rh}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onAreaChange={setArea}
          />
          <CropPreview preview={preview} out={out} tooSmall={tooSmall} rule={rule} />
        </div>
        <ZoomSlider zoom={zoom} onZoomChange={setZoom} />
        <CropFooter
          error={error}
          saving={saving}
          canSave={!!area && !tooSmall}
          onCancel={onCancel}
          onSave={() => void save()}
        />
      </DialogContent>
    </Dialog>
  );
}
