/**
 * Image upload rules per purpose. `purpose` is sent with the upload, so the server should check the
 * same ratio and minimum: change both together. `rec*` is the crop output size: crops are scaled
 * down to it, never up. Add a purpose per kind of image your app stores.
 */
export type UploadPurpose = 'IMAGE' | 'BANNER';

export interface ImageRule {
  ratio: readonly [number, number];
  minWidth: number;
  minHeight: number;
  recWidth: number;
  recHeight: number;
}

export const IMAGE_RULES: Record<UploadPurpose, ImageRule> = {
  /** Square image (avatars, thumbnails, product shots). */
  IMAGE: { ratio: [1, 1], minWidth: 400, minHeight: 400, recWidth: 800, recHeight: 800 },
  /** Wide hero / banner image. */
  BANNER: { ratio: [16, 5], minWidth: 1920, minHeight: 600, recWidth: 1920, recHeight: 600 },
};

/** Allowed types (server sniffs the bytes for the same three). */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const IMAGE_FORMATS = 'PNG, JPG or WebP';

/** Aspect ratio may be off by at most 1% (same as the server). */
export const RATIO_TOLERANCE = 0.01;
