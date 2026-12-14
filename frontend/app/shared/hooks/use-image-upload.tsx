import { useEffect, useRef, useState } from 'react';

import { ImageCropDialog } from '~/shared/components/image-crop-dialog';
import { APP } from '~/shared/constants/app';
import {
  IMAGE_RULES,
  IMAGE_TYPES,
  type ImageRule,
  type UploadPurpose,
} from '~/shared/constants/image-rules';
import { checkImageFile, checkImageSize, imageHint, readImageSize } from '~/shared/lib/image';
import { type UploadedFile, uploadFile } from '~/shared/lib/upload';

type PickCheck =
  | { ok: true }
  /** `cropUrl` is set only when a crop can fix the image; the caller must revoke it. */
  | { ok: false; message: string; cropUrl?: string };

/** Type, file size and pixel size checks for a picked file. */
async function checkPickedImage(file: File, rule: ImageRule, maxMb: number): Promise<PickCheck> {
  const typeCheck = checkImageFile(file, maxMb);
  if (!typeCheck.ok) return { ok: false, message: typeCheck.message };

  const url = URL.createObjectURL(file);
  try {
    const check = checkImageSize(await readImageSize(url), rule);
    if (check.ok) {
      URL.revokeObjectURL(url);
      return { ok: true };
    }
    // Keep the object URL alive for the crop dialog; it is revoked when `pending` changes.
    if (check.croppable) return { ok: false, message: check.message, cropUrl: url };
    URL.revokeObjectURL(url);
    return { ok: false, message: check.message };
  } catch (e) {
    URL.revokeObjectURL(url);
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't read this image." };
  }
}

/**
 * Image pick + validate + upload for `purpose`: checks type / size / pixel size,
 * offers a crop when only the ratio is wrong, then uploads with progress. Render `elements` (hidden
 * file input + crop dialog) once; call `open()` from a click to show the OS file dialog.
 */
export function useImageUpload(
  purpose: UploadPurpose,
  onUploaded: (file: { id: string; url: string }) => void,
) {
  const input = useRef<HTMLInputElement>(null);
  const maxMb = APP.uploadMaxSizeMb;
  const rule = IMAGE_RULES[purpose];
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Image that failed only on ratio: offered for cropping. */
  const [pending, setPending] = useState<{ url: string; file: File } | null>(null);
  const [cropping, setCropping] = useState(false);

  useEffect(() => {
    if (!pending) return;
    return () => URL.revokeObjectURL(pending.url);
  }, [pending]);

  async function upload(file: File) {
    setProgress(0);
    try {
      const uploaded: UploadedFile = await uploadFile(file, purpose, setProgress);
      onUploaded({ id: uploaded.id, url: uploaded.url });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setProgress(null);
    }
  }

  async function handle(file: File | undefined) {
    if (input.current) input.current.value = '';
    if (!file) return;
    setError(null);
    setPending(null);
    const result = await checkPickedImage(file, rule, maxMb);
    if (result.ok) return upload(file);
    setError(result.message);
    if (result.cropUrl) setPending({ url: result.cropUrl, file });
  }

  const elements = (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => void handle(e.target.files?.[0])}
      />
      <ImageCropDialog
        source={cropping ? pending : null}
        rule={rule}
        maxMb={maxMb}
        onCancel={() => setCropping(false)}
        onCropped={(file) => {
          setCropping(false);
          setPending(null);
          setError(null);
          void upload(file);
        }}
      />
    </>
  );

  return {
    open: () => input.current?.click(),
    handle,
    progress,
    busy: progress !== null,
    error,
    /** True when the last image only failed on ratio: show a "Crop image" action that calls `crop`. */
    canCrop: !!pending,
    crop: () => setCropping(true),
    hint: imageHint(rule, maxMb),
    elements,
  };
}
