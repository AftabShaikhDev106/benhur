<?php

namespace App\Http\Requests\Admin;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Support\Fragrance;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validates the product editor payload (frontend `Product` shape). Mirrors the
 * editor's Zod rules and is the authority: drafts may be incomplete, published
 * fragrances must be complete. SKUs are unique across all products and variants.
 */
class ProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    protected function prepareForValidation(): void
    {
        $variants = collect($this->input('variants', []))->map(fn ($v) => [
            'id' => isset($v['id']) ? (string) $v['id'] : null,
            'volume' => trim((string) ($v['volume'] ?? '')),
            'sku' => Str::upper(trim((string) ($v['sku'] ?? ''))),
            'price' => $v['price'] ?? null,
            'stock' => $v['stock'] ?? null,
            'originalStock' => $v['originalStock'] ?? null,
        ])->all();

        $this->merge([
            'name' => trim((string) $this->input('name')),
            'slug' => Str::lower(trim((string) $this->input('slug'))),
            'sku' => Str::upper(trim((string) $this->input('sku'))),
            'collectionId' => $this->input('collectionId') ?: null,
            'salePrice' => $this->input('salePrice') === '' ? null : $this->input('salePrice'),
            'variants' => $variants,
            'additionalImages' => array_values(array_filter((array) $this->input('additionalImages', []))),
        ]);
    }

    public function rules(): array
    {
        $productId = $this->route('product')?->id;
        $publishing = $this->input('status') === Product::STATUS_PUBLISHED;
        $text = ['string', 'max:255'];

        return [
            'name' => ['required', 'min:2', ...$text],
            'slug' => ['required', 'min:2', 'max:255', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('products', 'slug')->ignore($productId)],
            'sku' => ['required', 'min:2', 'max:64', Rule::unique('products', 'sku')->ignore($productId)],
            'brand' => ['required', 'min:2', ...$text],
            'collectionId' => ['nullable', 'integer', Rule::exists('collections', 'id')],
            'shortDescription' => array_merge(['nullable', 'string', 'max:500'], $publishing ? ['required', 'min:10'] : []),
            'fullDescription' => array_merge(['nullable', 'string', 'max:10000'], $publishing ? ['required', 'min:25'] : []),
            'salePrice' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'fragranceFamily' => ['required', Rule::in(Fragrance::FAMILIES)],
            'audience' => ['required', Rule::in(Fragrance::AUDIENCES)],
            'concentration' => ['required', Rule::in(Fragrance::CONCENTRATIONS)],
            'longevity' => ['required', Rule::in(Fragrance::LONGEVITY)],
            'sillage' => ['required', Rule::in(Fragrance::SILLAGE)],
            'topNotes' => array_merge(['present', 'array', 'max:20'], $publishing ? ['min:1'] : []),
            'heartNotes' => array_merge(['present', 'array', 'max:20'], $publishing ? ['min:1'] : []),
            'baseNotes' => array_merge(['present', 'array', 'max:20'], $publishing ? ['min:1'] : []),
            'topNotes.*' => ['string', 'max:80'],
            'heartNotes.*' => ['string', 'max:80'],
            'baseNotes.*' => ['string', 'max:80'],
            'variants' => array_merge(['present', 'array', 'max:12'], $publishing ? ['min:1'] : []),
            'variants.*.id' => ['nullable', 'string', 'max:64'],
            'variants.*.volume' => ['required', 'string', 'max:32'],
            'variants.*.sku' => ['required', 'string', 'min:2', 'max:64', 'distinct'],
            'variants.*.price' => ['required', 'numeric', 'gt:0', 'max:9999999'],
            'variants.*.stock' => ['required', 'integer', 'min:0', 'max:1000000'],
            'variants.*.originalStock' => ['nullable', 'integer', 'min:0'],
            'mainImage' => array_merge(['nullable', 'string', 'max:2048', 'regex:'.Fragrance::IMAGE_REFERENCE_REGEX], $publishing ? ['required'] : []),
            'additionalImages' => ['array', 'max:12'],
            'additionalImages.*' => ['string', 'max:2048', 'regex:'.Fragrance::IMAGE_REFERENCE_REGEX],
            'featured' => ['boolean'],
            'bestseller' => ['boolean'],
            'newArrival' => ['boolean'],
            'status' => ['required', Rule::in([Product::STATUS_PUBLISHED, Product::STATUS_DRAFT])],
        ];
    }

    public function messages(): array
    {
        return [
            'slug.unique' => 'This slug is already used by another fragrance.',
            'slug.regex' => 'Use lowercase letters, numbers, and hyphens only.',
            'sku.unique' => 'This SKU is already assigned in the catalogue.',
            'variants.min' => 'At least one bottle variant is required to publish.',
            'mainImage.required' => 'Add at least a primary product image before publishing.',
            'mainImage.regex' => 'Images must be uploaded files, /images/… paths or https:// URLs.',
            'additionalImages.*.regex' => 'Images must be uploaded files, /images/… paths or https:// URLs.',
            'variants.*.sku.distinct' => 'Duplicate variant SKU within this fragrance.',
            'variants.*.price.gt' => 'Price must be greater than ₹0.',
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            $productId = $this->route('product')?->id;
            $variants = $this->input('variants', []);

            // Volumes unique per fragrance (case/space-insensitive, like the editor).
            $seen = [];
            foreach ($variants as $i => $variant) {
                $key = preg_replace('/\s+/', '', Str::lower($variant['volume']));
                if ($key !== '' && isset($seen[$key])) {
                    $validator->errors()->add("variants.{$i}.volume", "Duplicate volume \"{$variant['volume']}\". Each bottle size must be unique.");
                }
                $seen[$key] = true;
            }

            // SKUs are global: no clash with other fragrances' reference or variant SKUs.
            $skus = array_filter([$this->input('sku'), ...array_column($variants, 'sku')]);
            $taken = collect()
                ->merge(Product::withTrashed()->whereIn('sku', $skus)->when($productId, fn ($q) => $q->whereKeyNot($productId))->pluck('sku'))
                ->merge(ProductVariant::query()->whereIn('sku', $skus)->when($productId, fn ($q) => $q->where('product_id', '!=', $productId))->pluck('sku'))
                ->map(fn ($s) => Str::upper($s))->unique();

            if ($taken->contains($this->input('sku')) && ! $validator->errors()->has('sku')) {
                $validator->errors()->add('sku', 'SKU "'.$this->input('sku').'" is already assigned in the catalogue.');
            }
            foreach ($variants as $i => $variant) {
                if ($taken->contains($variant['sku'])) {
                    $validator->errors()->add("variants.{$i}.sku", "SKU \"{$variant['sku']}\" already exists on another fragrance.");
                }
            }

            // Promotional price may not exceed the highest variant price.
            $sale = $this->input('salePrice');
            $highest = collect($variants)->max(fn ($v) => (float) $v['price']);
            if ($sale !== null && (float) $sale > 0 && $highest > 0 && (float) $sale > $highest) {
                $validator->errors()->add('salePrice', 'Promotional price must not exceed the highest variant price.');
            }
        }];
    }
}
