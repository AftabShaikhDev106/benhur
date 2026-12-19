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
 * Responsive variants (audit D2): the upload is stored as `<uuid>-full.webp`
 * with siblings `<uuid>-480.webp`, `-960.webp`, `-1600.webp` (never upscaled).
 * The `-full.webp` suffix is what tells the frontend (utils/responsiveImage)
 * the siblings exist; uploads made before this have plain `<uuid>.webp` names
 * and are served as-is. OrphanedImages keeps siblings with their original.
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
        $disk->put("{$base}-full.webp", $this->encode($source, $width, $height, $fullW));
        foreach (self::VARIANT_WIDTHS as $target) {
            $disk->put("{$base}-{$target}.webp", $this->encode($source, $width, $height, min($target, $fullW)));
        }
        imagedestroy($source);
        $path = "{$base}-full.webp";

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
     * Disk-relative sibling variant paths of a stored `-full.webp` upload ([] for other paths).
     *
     * @return list<string>
     */
    public static function variantPaths(string $diskPath): array
    {
        if (! preg_match('#^(.+)-full\.webp$#', $diskPath, $m)) {
            return [];
        }

        return array_map(fn ($w) => "{$m[1]}-{$w}.webp", self::VARIANT_WIDTHS);
    }
}
