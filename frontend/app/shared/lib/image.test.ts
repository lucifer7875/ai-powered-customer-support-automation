import { IMAGE_RULES } from '~/shared/constants/image-rules';

import { checkImageFile, checkImageSize, cropOutputSize, imageHint } from './image';

const MB = 1024 * 1024;

describe('image rules', () => {
  it('should describe size, ratio, formats and max size', () => {
    expect(imageHint(IMAGE_RULES.BANNER, 10)).toBe(
      'Recommended 1920 × 600 px (16:5, at least 1920 × 600 px). PNG, JPG or WebP, up to 10 MB.',
    );
  });

  it('should reject SVG and oversized files before decoding', () => {
    expect(checkImageFile({ type: 'image/svg+xml', size: 10 }, 10)).toEqual({
      ok: false,
      message: 'Use a PNG, JPG or WebP image.',
      croppable: false,
    });
    expect(checkImageFile({ type: 'image/png', size: 11 * MB }, 10)).toMatchObject({
      message: 'The file is larger than 10 MB.',
    });
    expect(checkImageFile({ type: 'image/webp', size: MB }, 10)).toEqual({ ok: true });
  });

  it('should reject an image under the minimum, which a crop cannot fix', () => {
    expect(checkImageSize({ width: 300, height: 300 }, IMAGE_RULES.IMAGE)).toEqual({
      ok: false,
      message: 'This image is 300 × 300 px; it must be at least 400 × 400 px.',
      croppable: false,
    });
  });

  it('should offer a crop only when the crop still meets the minimum', () => {
    expect(checkImageSize({ width: 2000, height: 1000 }, IMAGE_RULES.BANNER)).toMatchObject({
      ok: false,
      croppable: true,
    });
    // 1000 × 420: the largest square is 420 × 420, over the 400 minimum.
    expect(checkImageSize({ width: 1000, height: 420 }, IMAGE_RULES.IMAGE)).toMatchObject({
      croppable: true,
    });
    // 1000 × 390 is already under the minimum height.
    expect(checkImageSize({ width: 1000, height: 390 }, IMAGE_RULES.IMAGE)).toMatchObject({
      croppable: false,
    });
    expect(checkImageSize({ width: 1925, height: 600 }, IMAGE_RULES.BANNER)).toEqual({ ok: true });
  });

  it('should scale crops down to the recommended size, never up', () => {
    expect(cropOutputSize({ width: 3000, height: 3000 }, IMAGE_RULES.IMAGE)).toEqual({
      width: 800,
      height: 800,
    });
    expect(cropOutputSize({ width: 600, height: 600 }, IMAGE_RULES.IMAGE)).toEqual({
      width: 600,
      height: 600,
    });
    expect(cropOutputSize({ width: 2400, height: 750 }, IMAGE_RULES.BANNER)).toEqual({
      width: 1920,
      height: 600,
    });
  });
});
