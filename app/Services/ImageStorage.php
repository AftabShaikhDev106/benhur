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
 */
class ImageStorage
{
    public const MAX_DIMENSION = 2400;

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
        $targetW = max(1, (int) round($width * $scale));
        $targetH = max(1, (int) round($height * $scale));

        $canvas = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $targetW, $targetH, $width, $height);

        ob_start();
        imagewebp($canvas, null, 86);
        $encoded = ob_get_clean();
        imagedestroy($source);
        imagedestroy($canvas);

        $path = trim($folder, '/').'/'.now()->format('Y/m').'/'.Str::uuid().'.webp';
        Storage::disk('public')->put($path, $encoded);

        // Root-relative so stored references survive domain changes and match Fragrance::IMAGE_REFERENCE_REGEX.
        return '/storage/'.$path;
    }
}
