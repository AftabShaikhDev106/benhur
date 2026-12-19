<?php

namespace App\Services;

use RuntimeException;

/**
 * Responsive JPEG variants of the bundled storefront photography (audit D2).
 *
 * For every `public/images/*.jpg` it writes progressive JPEGs (quality 82,
 * metadata stripped) at 480 px, 960 px and the original width into
 * `public/images/responsive/`, and a manifest the frontend reads to build
 * `srcset` — so `srcset` only ever names files that exist. The originals stay
 * untouched as the `src` fallback.
 *
 * JPEG rather than WebP keeps every browser that understands `srcset` safe
 * without changing the `<img>` markup to `<picture>`. Admin uploads are
 * already re-encoded to WebP by ImageStorage and are not handled here.
 */
class ResponsiveImages
{
    public const WIDTHS = [480, 960];

    public const QUALITY = 82;

    public function __construct(
        private string $sourceDir,
        private string $targetDir,
        private string $manifestPath,
        private string $publicPrefix = '/images',
    ) {}

    public static function default(): self
    {
        return new self(public_path('images'), public_path('images/responsive'), resource_path('js/data/imageVariants.json'));
    }

    /**
     * @return array{manifest: array<string, list<int>>, written: list<string>}
     */
    public function generate(): array
    {
        if (! is_dir($this->targetDir) && ! mkdir($this->targetDir, 0755, true) && ! is_dir($this->targetDir)) {
            throw new RuntimeException("Cannot create {$this->targetDir}");
        }

        $manifest = [];
        $written = [];
        $hashes = [];
        foreach ($this->sources() as $file) {
            $name = pathinfo($file, PATHINFO_FILENAME);
            $source = @imagecreatefromjpeg($file);
            if ($source === false) {
                throw new RuntimeException('Not a readable JPEG: '.basename($file));
            }
            $width = imagesx($source);
            $height = imagesy($source);
            $widths = array_values(array_unique([...array_filter(self::WIDTHS, fn ($w) => $w < $width), $width]));

            foreach ($widths as $target) {
                $path = "{$this->targetDir}/{$name}-{$target}.jpg";
                file_put_contents($path, $this->encode($source, $width, $height, $target));
                $written[] = basename($path);
            }
            $hashes[basename($file)] = sha1_file($file);
            imagedestroy($source);
            $manifest["{$this->publicPrefix}/".basename($file)] = $widths;
        }

        ksort($manifest);
        file_put_contents($this->manifestPath, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES)."\n");
        file_put_contents($this->hashesPath(), json_encode($hashes, JSON_PRETTY_PRINT)."\n");
        // Variants of sources that no longer exist.
        foreach (glob($this->targetDir.'/*.jpg') ?: [] as $variant) {
            if (! in_array(basename($variant), $written, true)) {
                unlink($variant);
            }
        }

        return ['manifest' => $manifest, 'written' => $written];
    }

    /**
     * Sources whose variants are missing or were generated from a different
     * version of the file (content hash), plus manifest entries without a source.
     *
     * @return list<string>
     */
    public function stale(): array
    {
        $manifest = is_file($this->manifestPath) ? (json_decode(file_get_contents($this->manifestPath), true) ?: []) : [];
        $hashes = is_file($this->hashesPath()) ? (json_decode(file_get_contents($this->hashesPath()), true) ?: []) : [];
        $stale = [];
        foreach ($this->sources() as $file) {
            $name = pathinfo($file, PATHINFO_FILENAME);
            $widths = $manifest["{$this->publicPrefix}/".basename($file)] ?? [];
            $complete = $widths !== [] && collect($widths)->every(fn ($w) => is_file("{$this->targetDir}/{$name}-{$w}.jpg"));
            if (! $complete || ($hashes[basename($file)] ?? null) !== sha1_file($file)) {
                $stale[] = basename($file);
            }
        }
        foreach (array_keys($manifest) as $key) {
            if (! is_file($this->sourceDir.'/'.basename($key))) {
                $stale[] = basename($key).' (removed)';
            }
        }

        return $stale;
    }

    private function hashesPath(): string
    {
        return $this->targetDir.'/sources.sha1.json';
    }

    /** @return list<string> */
    private function sources(): array
    {
        $files = glob($this->sourceDir.'/*.{jpg,jpeg}', GLOB_BRACE) ?: [];
        sort($files);

        return $files;
    }

    private function encode(\GdImage $source, int $width, int $height, int $target): string
    {
        $targetHeight = max(1, (int) round($height * $target / $width));
        $canvas = imagecreatetruecolor($target, $targetHeight);
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $target, $targetHeight, $width, $height);
        imageinterlace($canvas, true); // progressive
        ob_start();
        imagejpeg($canvas, null, self::QUALITY);
        imagedestroy($canvas);

        return (string) ob_get_clean();
    }
}
