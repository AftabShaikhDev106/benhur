<?php

namespace App\Actions\Catalogue;

use App\Models\Product;
use App\Services\InventoryLedger;
use Illuminate\Support\Facades\DB;

/**
 * Creates or updates a product and synchronises its variants in one
 * transaction. Variants are matched by id; unknown ids (client-generated
 * "var-…" keys) are created, and variants absent from the payload are removed
 * (order items keep their snapshot via nullOnDelete).
 */
class SaveProduct
{
    public function handle(array $data, ?Product $product = null): Product
    {
        return DB::transaction(function () use ($data, $product) {
            $product ??= new Product;

            $product->fill([
                'collection_id' => $data['collectionId'] ?? null,
                'name' => $data['name'],
                'slug' => $data['slug'],
                'sku' => $data['sku'],
                'brand' => $data['brand'],
                'short_description' => $data['shortDescription'] ?? '',
                'full_description' => $data['fullDescription'] ?? '',
                'currency' => 'INR',
                'sale_price' => isset($data['salePrice']) && (float) $data['salePrice'] > 0 ? $data['salePrice'] : null,
                'fragrance_family' => $data['fragranceFamily'],
                'audience' => $data['audience'],
                'concentration' => $data['concentration'],
                'top_notes' => array_values(array_unique($data['topNotes'] ?? [])),
                'heart_notes' => array_values(array_unique($data['heartNotes'] ?? [])),
                'base_notes' => array_values(array_unique($data['baseNotes'] ?? [])),
                'longevity' => $data['longevity'],
                'sillage' => $data['sillage'],
                'main_image' => $data['mainImage'] ?? '',
                'additional_images' => array_values($data['additionalImages'] ?? []),
                'featured' => (bool) ($data['featured'] ?? false),
                'bestseller' => (bool) ($data['bestseller'] ?? false),
                'new_arrival' => (bool) ($data['newArrival'] ?? false),
                'status' => $data['status'],
            ]);
            $product->save();

            // Lock variant rows so concurrent checkouts serialise against this edit.
            $existing = $product->variants()->lockForUpdate()->get()->keyBy(fn ($v) => (string) $v->id);
            $keep = [];
            $incoming = array_values($data['variants'] ?? []);

            // Two passes avoid transient unique-constraint clashes when SKUs/volumes are swapped
            // between rows: first park retained rows on placeholder values, then write final values.
            foreach ($incoming as $variant) {
                $id = (string) ($variant['id'] ?? '');
                if ($existing->has($id)) {
                    $existing[$id]->forceFill(['sku' => "__tmp_{$id}", 'volume' => "__tmp_{$id}"])->saveQuietly();
                    $keep[] = $id;
                }
            }
            $product->variants()->whereNotIn('id', $keep ?: [0])->delete();

            foreach ($incoming as $position => $variant) {
                $id = (string) ($variant['id'] ?? '');
                $model = $existing[$id] ?? $product->variants()->make();
                $wasNew = ! $model->exists;
                $before = $wasNew ? 0 : (int) $model->getOriginal('stock');
                $model->fill([
                    'volume' => $variant['volume'],
                    'sku' => $variant['sku'],
                    'price' => $variant['price'],
                    'stock' => $this->resolveStock($model, $variant),
                    'position' => $position,
                ])->save();
                InventoryLedger::record($model->id, (int) $model->stock - $before, $wasNew ? 'initial' : 'adjustment', null, auth()->id());
            }

            return $product->load('variants', 'collection');
        });
    }

    /**
     * Stock edits are applied as a delta against the value the editor loaded
     * (`originalStock`), so units sold while the form was open are not erased.
     * New variants (or payloads without `originalStock`) set the value directly.
     */
    private function resolveStock($model, array $variant): int
    {
        $requested = (int) $variant['stock'];
        if (! $model->exists || ! isset($variant['originalStock'])) {
            return max(0, $requested);
        }

        return max(0, (int) $model->getOriginal('stock') + ($requested - (int) $variant['originalStock']));
    }
}
