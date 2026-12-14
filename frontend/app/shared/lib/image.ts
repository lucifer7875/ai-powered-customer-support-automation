import {
  IMAGE_FORMATS,
  IMAGE_TYPES,
  type ImageRule,
  RATIO_TOLERANCE,
} from '~/shared/constants/image-rules';

export interface Size {
  width: number;
  height: number;
}

export interface Area extends Size {
  x: number;
  y: number;
}

export type ImageCheck =
  | { ok: true }
  /** `croppable`: a crop at the right ratio would still meet the minimum. */
  | { ok: false; message: string; croppable: boolean };

const px = (w: number, h: number) => `${w} × ${h} px`;

/** The line shown under every image field. */
export function imageHint(rule: ImageRule, maxMb: number): string {
  const [rw, rh] = rule.ratio;
  return `Recommended ${px(rule.recWidth, rule.recHeight)} (${rw}:${rh}, at least ${px(rule.minWidth, rule.minHeight)}). ${IMAGE_FORMATS}, up to ${maxMb} MB.`;
}

/** Largest crop of `size` at the rule's ratio. */
function largestCrop(size: Size, rule: ImageRule): Size {
  const [rw, rh] = rule.ratio;
  const width = Math.min(size.width, (size.height * rw) / rh);
  return { width: Math.floor(width), height: Math.floor((width * rh) / rw) };
}

/** Type and file size, before the image is decoded. */
export function checkImageFile(file: { type: string; size: number }, maxMb: number): ImageCheck {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, message: `Use a ${IMAGE_FORMATS} image.`, croppable: false };
  }
  if (file.size > maxMb * 1024 * 1024) {
    return { ok: false, message: `The file is larger than ${maxMb} MB.`, croppable: false };
  }
  return { ok: true };
}

/** Pixel size against the rule; a wrong ratio is fixable by cropping when big enough. */
export function checkImageSize(size: Size, rule: ImageRule): ImageCheck {
  const [rw, rh] = rule.ratio;
  const actual = `This image is ${px(size.width, size.height)}`;
  const min = px(rule.minWidth, rule.minHeight);
  if (size.width < rule.minWidth || size.height < rule.minHeight) {
    return { ok: false, message: `${actual}; it must be at least ${min}.`, croppable: false };
  }
  if (Math.abs(size.width / size.height / (rw / rh) - 1) > RATIO_TOLERANCE) {
    const crop = largestCrop(size, rule);
    const croppable = crop.width >= rule.minWidth && crop.height >= rule.minHeight;
    return {
      ok: false,
      message: croppable
        ? `${actual}; it needs a ${rw}:${rh} ratio. Crop it to fit.`
        : `${actual}; it needs a ${rw}:${rh} ratio, and a crop would be smaller than ${min}.`,
      croppable,
    };
  }
  return { ok: true };
}

/** Crop output: the crop area scaled down (never up) to the recommended size, at the exact ratio. */
export function cropOutputSize(area: Size, rule: ImageRule): Size {
  const [rw, rh] = rule.ratio;
  const width = Math.round(Math.min(area.width, rule.recWidth));
  return { width, height: Math.round((width * rh) / rw) };
}

/** Pixel size as displayed (browsers apply JPEG EXIF orientation to natural size). */
export function readImageSize(src: string): Promise<Size> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Couldn't read this image."));
    img.src = src;
  });
}

/** Draws `area` of the image at `cropOutputSize` and encodes it in the original format. */
export async function cropImage(
  src: string,
  area: Area,
  rule: ImageRule,
  type: string,
): Promise<Blob> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const out = cropOutputSize(area, rule);
  const canvas = document.createElement('canvas');
  canvas.width = out.width;
  canvas.height = out.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Your browser can't crop images.");
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, out.width, out.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't crop this image."))),
      type,
      0.92,
    ),
  );
}
