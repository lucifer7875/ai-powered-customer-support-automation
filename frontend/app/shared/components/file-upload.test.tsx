import { useEffect, useState } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { readImageSize } from '~/shared/lib/image';
import { server } from '~/shared/test/server';
import { renderRoutes } from '~/shared/test/render';

import { FileUpload, type FileValue } from './file-upload';

// jsdom can't decode or draw images: size and crop come from mocks.
vi.mock('~/shared/lib/image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('~/shared/lib/image')>()),
  readImageSize: vi.fn(),
  cropImage: vi.fn(async () => new Blob(['cropped'], { type: 'image/png' })),
}));

// The real cropper needs layout; report the full-width 16:5 crop of a 2000 × 1000 image.
// Reported once on mount, like the real cropper after the image loads.
vi.mock('react-easy-crop', () => ({
  default: function MockCropper({
    onCropComplete,
  }: {
    onCropComplete: (area: unknown, pixels: unknown) => void;
  }) {
    const [report] = useState(() => onCropComplete);
    useEffect(() => report({}, { x: 0, y: 187, width: 2000, height: 625 }), [report]);
    return <div data-testid="cropper" />;
  },
}));

const cors = (request: Request) => ({
  headers: {
    'Access-Control-Allow-Origin': request.headers.get('origin') ?? '*',
    'Access-Control-Allow-Credentials': 'true',
  },
});

/** Records the multipart `purpose` field and the uploaded file name. */
function mockUpload(onBody: (purpose: string | undefined, fileName: string | undefined) => void) {
  server.use(
    http.options('*/api/v1/uploads', ({ request }) => new HttpResponse(null, cors(request))),
    http.post('*/api/v1/uploads', async ({ request }) => {
      // undici can't parse a body built from jsdom's File, so read the multipart text.
      const body = await request.text();
      onBody(
        /name="purpose"\r\n\r\n(\w+)/.exec(body)?.[1],
        /name="file"; filename="([^"]+)"/.exec(body)?.[1],
      );
      return HttpResponse.json(
        { id: 'f1', name: 'b.png', mime: 'image/png', size: 7, url: '/api/v1/files/f1' },
        { status: 201, ...cors(request) },
      );
    }),
  );
}

function Field() {
  const [value, setValue] = useState<FileValue | null>(null);
  return (
    <>
      <FileUpload purpose="BANNER" label="Banner image" value={value} onChange={setValue} />
      <p>value: {value?.id ?? 'none'}</p>
    </>
  );
}

function renderField() {
  const view = renderRoutes([{ path: '/', Component: Field }], '/');
  return {
    ...view,
    input: () => view.container.querySelector<HTMLInputElement>('input[type="file"]')!,
  };
}

const png = (name = 'b.png', type = 'image/png') => new File(['png'], name, { type });

describe('FileUpload', () => {
  beforeEach(() => vi.mocked(readImageSize).mockReset());

  it('should show the rules for its purpose and the max size', async () => {
    renderField();
    expect(
      await screen.findByText(
        'Recommended 1920 × 600 px (16:5, at least 1920 × 600 px). PNG, JPG or WebP, up to 10 MB. Click or drop a file.',
      ),
    ).toBeInTheDocument();
  });

  it('should reject SVG and too-small images without uploading', async () => {
    const upload = vi.fn();
    mockUpload(upload);
    const { user, input } = renderField();
    await screen.findByText('value: none');

    vi.mocked(readImageSize).mockResolvedValueOnce({ width: 1280, height: 400 });
    await user.upload(input(), png());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This image is 1280 × 400 px; it must be at least 1920 × 600 px.',
    );
    expect(screen.queryByRole('button', { name: 'Crop image' })).not.toBeInTheDocument();

    // A drop isn't filtered by `accept`, so SVG can still arrive (fireEvent skips `accept`).
    fireEvent.change(input(), { target: { files: [png('logo.svg', 'image/svg+xml')] } });
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Use a PNG, JPG or WebP image.'),
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it('should offer a crop for a wrong ratio and upload the cropped file', async () => {
    const upload = vi.fn();
    mockUpload(upload);
    const { user, input } = renderField();
    await screen.findByText('value: none');

    vi.mocked(readImageSize).mockResolvedValueOnce({ width: 2000, height: 1000 });
    await user.upload(input(), png());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This image is 2000 × 1000 px; it needs a 16:5 ratio. Crop it to fit.',
    );
    expect(upload).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Crop image' }));
    expect(await screen.findByRole('dialog', { name: 'Crop image' })).toBeInTheDocument();
    expect(await screen.findByText('Saved as 1920 × 600 px.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save crop' }));

    await waitFor(() => expect(upload).toHaveBeenCalledWith('BANNER', 'b.png'));
    expect(await screen.findByText('value: f1')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should upload a valid image straight away with its purpose', async () => {
    const upload = vi.fn();
    mockUpload(upload);
    const { user, input } = renderField();
    await screen.findByText('value: none');

    vi.mocked(readImageSize).mockResolvedValueOnce({ width: 1920, height: 600 });
    await user.upload(input(), png());

    expect(await screen.findByText('value: f1')).toBeInTheDocument();
    expect(upload).toHaveBeenCalledWith('BANNER', 'b.png');
  });
});
