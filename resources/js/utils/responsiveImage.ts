import variants from '@/data/imageVariants.json';

const MANIFEST = variants as Record<string, number[]>;

/** Widths App\Services\ImageStorage writes below each `-full-<width>.webp` upload. */
const UPLOAD_WIDTHS = [480, 960, 1600];

export interface ResponsiveImageProps {
  src: string;
  srcSet?: string;
  sizes?: string;
}

/**
 * `src`/`srcSet`/`sizes` for an <img> (audit D2). Bundled photography under
 * /images has pre-generated JPEG variants (php artisan benhur:image-variants);
 * admin uploads named `…-full-<width>.webp` have WebP siblings for the widths
 * below it. Anything else (older uploads, external URLs) is returned unchanged,
 * so a srcset never names a file that does not exist.
 *
 * @param sizes the rendered width, e.g. "(min-width: 1024px) 25vw, 50vw"
 */
export function responsiveImage(src: string | undefined | null, sizes: string): ResponsiveImageProps {
  const url = src ?? '';
  const upload = /^(\/storage\/[A-Za-z0-9._/-]+)-full-(\d+)\.webp$/.exec(url);
  if (upload) {
    const [, base, full] = upload;
    const fullWidth = Number(full);
    const candidates = UPLOAD_WIDTHS.filter((w) => w < fullWidth).map((w) => `${base}-${w}.webp ${w}w`);
    return { src: url, srcSet: [...candidates, `${url} ${fullWidth}w`].join(', '), sizes };
  }
  const widths = MANIFEST[url];
  if (!widths || widths.length === 0) return { src: url };
  const base = url.replace(/^\/images\//, '/images/responsive/').replace(/\.jpe?g$/i, '');
  return {
    src: url,
    srcSet: widths.map((w) => `${base}-${w}.jpg ${w}w`).join(', '),
    sizes,
  };
}

/** Just the srcset string, for a <source> element. */
export function responsiveSrcSet(src: string | undefined | null): string | undefined {
  return responsiveImage(src, '100vw').srcSet ?? (src || undefined);
}
