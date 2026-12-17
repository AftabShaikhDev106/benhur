<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Serialises a product into the frontend `Product` TypeScript shape.
 * Price/stock are authoritative on variants; product-level `regularPrice`
 * (lowest variant price) and `stockQuantity` (total stock) are derived here.
 *
 * @mixin Product
 */
class ProductResource extends JsonResource
{
    public const UNASSIGNED_COLLECTION_LABEL = 'Atelier Archive';

    /** When true, links to draft collections are hidden (public storefront). */
    public bool $publicView = false;

    public function toArray(Request $request): array
    {
        $variants = $this->variants;
        $collection = $this->collection;
        if ($collection && $this->publicView && $collection->status !== 'published') {
            $collection = null;
        }

        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'sku' => $this->sku,
            'brand' => $this->brand,
            'collectionId' => $collection ? (string) $collection->id : '',
            'collectionName' => $collection?->name ?? self::UNASSIGNED_COLLECTION_LABEL,
            'shortDescription' => $this->short_description,
            'fullDescription' => $this->full_description,
            'regularPrice' => $variants->isNotEmpty() ? (float) $variants->min('price') : 0.0,
            'salePrice' => $this->sale_price !== null ? (float) $this->sale_price : null,
            'currency' => $this->currency,
            'stockQuantity' => (int) $variants->sum('stock'),
            'fragranceFamily' => $this->fragrance_family,
            'audience' => $this->audience,
            'concentration' => $this->concentration,
            'topNotes' => $this->top_notes ?? [],
            'heartNotes' => $this->heart_notes ?? [],
            'baseNotes' => $this->base_notes ?? [],
            'longevity' => $this->longevity,
            'sillage' => $this->sillage,
            'variants' => $variants->map(fn ($v) => [
                'id' => (string) $v->id,
                'volume' => $v->volume,
                'sku' => $v->sku,
                'price' => (float) $v->price,
                'stock' => (int) $v->stock,
            ])->values()->all(),
            'mainImage' => $this->main_image,
            'additionalImages' => $this->additional_images ?? [],
            'featured' => $this->featured,
            'bestseller' => $this->bestseller,
            'newArrival' => $this->new_arrival,
            'status' => $this->status,
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }

    public static function forPublic(Product $product): self
    {
        $resource = new self($product);
        $resource->publicView = true;

        return $resource;
    }
}
