/**
 * Uploads an image to the atelier upload endpoint and returns its public URL.
 * Laravel validates, re-encodes (WebP, metadata stripped) and stores the file;
 * the editors then save the URL with the form via Inertia.
 *
 * CSRF: Laravel refreshes the XSRF-TOKEN cookie on every response (including
 * after login regenerates the session), so it is read per request.
 */
export type UploadFolder = 'products' | 'collections' | 'homepage';

function readXsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

export async function uploadImage(file: File, folder: UploadFolder): Promise<string> {
  const body = new FormData();
  body.append('image', file);
  body.append('folder', folder);

  const response = await fetch('/admin/uploads/images', {
    method: 'POST',
    body,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-XSRF-TOKEN': readXsrfToken(),
    },
  });

  const payload = (await response.json().catch(() => ({}))) as {
    url?: string;
    message?: string;
    errors?: Record<string, string[]>;
  };

  if (!response.ok || !payload.url) {
    const firstError = payload.errors ? Object.values(payload.errors)[0]?.[0] : undefined;
    throw new Error(firstError ?? payload.message ?? `Upload failed (HTTP ${response.status}).`);
  }
  return payload.url;
}
