<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Finds uploaded images (public disk: products/, collections/, homepage/) that
 * nothing references any more. References are collected from every place an
 * upload path can be stored — including soft-deleted products and order-line
 * snapshots, so order history never loses its pictures. Recent files are
 * skipped (an editor may have uploaded but not yet saved). See TD-047.
 */
class OrphanedImages
{
    public const FOLDERS = ['products', 'collections', 'homepage'];

    private const PATTERN = '#/storage/([A-Za-z0-9._/-]+)#';

    /** @return list<string> disk-relative paths that are unreferenced and older than the grace period */
    public function find(int $graceHours = 168): array
    {
        $referenced = $this->referencedPaths();
        $disk = Storage::disk('public');
        $cutoff = now()->subHours($graceHours)->getTimestamp();

        $orphans = [];
        foreach (self::FOLDERS as $folder) {
            foreach ($disk->allFiles($folder) as $path) {
                $base = ImageStorage::uploadBase($path);
                $inUse = isset($referenced[$path]) || ($base && isset($referenced['base:'.$base]));
                if (! $inUse && $disk->lastModified($path) < $cutoff) {
                    $orphans[] = $path;
                }
            }
        }
        sort($orphans);

        return $orphans;
    }

    /** @return array<string, true> */
    public function referencedPaths(): array
    {
        $refs = [];
        $collect = function (?string $text) use (&$refs) {
            if ($text && preg_match_all(self::PATTERN, $text, $m)) {
                foreach ($m[1] as $path) {
                    $refs[$path] = true;
                    // All files of one upload (full + responsive siblings) live and die
                    // together, whichever of them is referenced.
                    if ($base = ImageStorage::uploadBase($path)) {
                        $refs['base:'.$base] = true;
                    }
                }
            }
        };

        // Soft-deleted products included on purpose (restorable; order history).
        DB::table('products')->select(['main_image', 'additional_images'])->orderBy('id')
            ->each(function ($p) use ($collect) {
                $collect($p->main_image);
                $collect($p->additional_images);
            });
        DB::table('collections')->select('hero_image')->orderBy('id')->each(fn ($c) => $collect($c->hero_image));
        DB::table('settings')->select('value')->orderBy('id')->each(fn ($s) => $collect($s->value));
        DB::table('order_items')->where('image', 'like', '/storage/%')->select('image')->orderBy('id')
            ->each(fn ($i) => $collect($i->image));

        return $refs;
    }
}
