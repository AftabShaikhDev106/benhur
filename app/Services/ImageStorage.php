<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Stores admin-uploaded catalogue imagery on the public disk. Every upload is
 * decoded and re-encoded with GD (WebP, max 2400 px), which strips metadata
 * (EXIF/GPS) and guarantees the stored file is a genuine image.
 *
 * Responsive variants (audit D2): the upload is stored as `<uuid>-full-<W>.webp`
 * (W = its real width) with siblings `<uuid>-480.webp`, `-960.webp`,
 * `-1600.webp` for each width below W only. The `-full-<W>.webp` name is what
 * tells the frontend (utils/responsiveImage) which candidates exist; uploads
 * made before this have plain `<uuid>.webp` names and are served as-is.
 * OrphanedImages keeps every file of an upload together.
 */
class ImageStorage
{
    public const MAX_DIMENSION = 2400;

    public const VARIANT_WIDTHS = [480, 960, 1600];

    public const QUALITY = 86;

    public function store(UploadedFile $file, string $folder): string
    {
        $bytes = file_get_contents($file->getRealPath());
        $source = @imagecreatefromstring($bytes);
        if ($source === false) {
            throw new RuntimeException('The file could not be decoded as an image.');
        }

        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::MAX_DIMENSION / max($width, $height));
        $fullW = max(1, (int) round($width * $scale));

        $base = trim($folder, '/').'/'.now()->format('Y/m').'/'.Str::uuid();
        $disk = Storage::disk('public');
        $path = "{$base}-full-{$fullW}.webp";
        $disk->put($path, $this->encode($source, $width, $height, $fullW));
        foreach (self::VARIANT_WIDTHS as $target) {
            if ($target < $fullW) {
                $disk->put("{$base}-{$target}.webp", $this->encode($source, $width, $height, $target));
            }
        }
        imagedestroy($source);

        // Root-relative so stored references survive domain changes and match Fragrance::IMAGE_REFERENCE_REGEX.
        return '/storage/'.$path;
    }

    /** Re-encode at $targetW wide (aspect kept), alpha preserved. */
    private function encode(\GdImage $source, int $width, int $height, int $targetW): string
    {
        $targetH = max(1, (int) round($height * $targetW / $width));
        $canvas = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $targetW, $targetH, $width, $height);
        ob_start();
        imagewebp($canvas, null, self::QUALITY);
        imagedestroy($canvas);

        return (string) ob_get_clean();
    }

    /**
     * The upload a stored file belongs to (`products/2026/12/<uuid>`), for the
     * full image and any of its siblings; null for other paths.
     */
    public static function uploadBase(string $diskPath): ?string
    {
        return preg_match('#^(.+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(?:full-\d+|\d+)\.webp$#', $diskPath, $m)
            ? $m[1] : null;
    }
}
