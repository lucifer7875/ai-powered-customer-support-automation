import type { UploadPurpose } from '~/shared/constants/image-rules';
import { errorMessages } from '~/shared/constants/messages';

/** REST base (uploads, file streams): `VITE_API_URL`, else the app's own origin. */
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/** Absolute src for a server file URL like `/api/v1/files/:id` (cookie auth). */
export function fileSrc(url: string | null | undefined): string | undefined {
  return url ? `${API_URL}${url}` : undefined;
}

export interface UploadedFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  url: string;
}

export class UploadError extends Error {}

/** `POST /api/v1/uploads` (multipart, cookie auth) with progress 0-100; `purpose` picks the server's size rules. */
export function uploadFile(
  file: File,
  purpose: UploadPurpose,
  onProgress?: (percent: number) => void,
): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/v1/uploads`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let body: { message?: string } & Partial<UploadedFile> = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // non-JSON error page
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.id) resolve(body as UploadedFile);
      else if (xhr.status === 401)
        reject(new UploadError('You are not allowed to upload this file.'));
      else reject(new UploadError(body.message ?? 'Upload failed. Try again.'));
    };
    xhr.onerror = () => reject(new UploadError(errorMessages.network));
    const form = new FormData();
    form.append('purpose', purpose);
    form.append('file', file);
    xhr.send(form);
  });
}
