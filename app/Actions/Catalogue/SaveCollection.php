<?php

namespace App\Actions\Catalogue;

use App\Models\Collection;
use App\Models\Product;
use App\Services\Catalogue;
use Illuminate\Support\Facades\DB;

/**
 * Saves a collection and (optionally) its product assignment. A product
 * belongs to at most one collection: assigning moves it here, and products
 * removed from the list become unassigned — never deleted.
 */
class SaveCollection
{
    /** @param list<string>|null $assignedProductIds null = leave assignments unchanged */
    public function handle(array $data, ?Collection $collection = null, ?array $assignedProductIds = null): Collection
    {
        return DB::transaction(function () use ($data, $collection, $assignedProductIds) {
            $collection ??= new Collection;
            $collection->fill([
                'name' => trim($data['name']),
                'slug' => $data['slug'],
                'subtitle' => trim($data['subtitle'] ?? ''),
                'description' => trim($data['description'] ?? ''),
                'editorial_story' => trim($data['editorialStory'] ?? ''),
                'hero_image' => trim($data['heroImage'] ?? ''),
                'accent_tone' => $data['accentTone'],
                'featured' => (bool) ($data['featured'] ?? false),
                'sort_order' => (int) $data['sortOrder'],
                'status' => $data['status'],
            ])->save();

            if ($assignedProductIds !== null) {
                $ids = array_map('intval', $assignedProductIds);
                Product::query()->where('collection_id', $collection->id)
                    ->whereNotIn('id', $ids ?: [0])
                    ->update(['collection_id' => null]);
                if ($ids !== []) {
                    Product::query()->whereIn('id', $ids)->update(['collection_id' => $collection->id]);
                }
                Catalogue::flush(); // bulk updates bypass model events
            }

            return $collection;
        });
    }
}
