<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Catalogue\SaveProduct;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ProductRequest;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Atelier product management. Route group is protected by the `admin` middleware. */
class ProductController extends Controller
{
    public function store(ProductRequest $request, SaveProduct $save): RedirectResponse
    {
        $product = $save->handle($request->validated());

        return redirect()->route('admin.products.edit', $product)
            ->with('success', $this->statusMessage($product, 'Created'));
    }

    public function update(ProductRequest $request, Product $product, SaveProduct $save): RedirectResponse
    {
        $save->handle($request->validated(), $product);

        return back()->with('success', $this->statusMessage($product, 'Saved'));
    }

    public function updateStatus(Request $request, Product $product): RedirectResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in([Product::STATUS_PUBLISHED, Product::STATUS_DRAFT])]]);

        if ($data['status'] === Product::STATUS_PUBLISHED) {
            $product->load('variants');
            $missing = array_keys(array_filter([
                'a short description' => mb_strlen(trim($product->short_description)) < 10,
                'a full description' => mb_strlen(trim($product->full_description)) < 25,
                'fragrance notes' => ! $product->top_notes || ! $product->heart_notes || ! $product->base_notes,
                'a bottle variant' => $product->variants->isEmpty(),
                'a primary image' => trim($product->main_image) === '',
            ]));
            if ($missing !== []) {
                return back()->with('error', "“{$product->name}” cannot be published yet: add ".implode(', ', $missing).'.');
            }
        }

        $product->update(['status' => $data['status']]);

        return back()->with('success', $this->statusMessage($product, 'Updated'));
    }

    public function updateFlag(Request $request, Product $product): RedirectResponse
    {
        $data = $request->validate([
            'flag' => ['required', Rule::in(['featured', 'bestseller', 'newArrival'])],
            'value' => ['required', 'boolean'],
        ]);
        $column = Str::snake($data['flag']);
        $product->update([$column => $data['value']]);

        return back();
    }

    /** Duplicates a fragrance as an unpublished draft with fresh slug/SKUs and zero stock. */
    public function duplicate(Product $product): RedirectResponse
    {
        $copy = DB::transaction(function () use ($product) {
            $product->load('variants');
            $suffix = $this->nextCopySuffix($product);

            $copy = $product->replicate(['legacy_id']);
            $copy->fill([
                'name' => "{$product->name} (Copy".($suffix > 1 ? " {$suffix}" : '').')',
                'slug' => "{$product->slug}-copy".($suffix > 1 ? "-{$suffix}" : ''),
                'sku' => "{$product->sku}-C{$suffix}",
                'status' => Product::STATUS_DRAFT,
                'featured' => false,
                'bestseller' => false,
                'new_arrival' => false,
            ])->save();

            foreach ($product->variants as $variant) {
                $copy->variants()->create([
                    'volume' => $variant->volume,
                    'sku' => "{$variant->sku}-C{$suffix}",
                    'price' => $variant->price,
                    'stock' => 0,
                    'position' => $variant->position,
                ]);
            }

            return $copy;
        });

        return redirect()->route('admin.products.edit', $copy)
            ->with('success', "Duplicated as draft “{$copy->name}”. Stock starts at zero.");
    }

    /** Soft delete: the product disappears from the catalogue; order history keeps its snapshot. */
    public function destroy(Product $product): RedirectResponse
    {
        $name = $product->name;
        $product->delete();

        return redirect()->route('admin.products.index')->with('success', "“{$name}” was removed from the catalogue.");
    }

    private function nextCopySuffix(Product $product): int
    {
        $suffix = 1;
        while (Product::withTrashed()->where('sku', "{$product->sku}-C{$suffix}")
            ->orWhere('slug', "{$product->slug}-copy".($suffix > 1 ? "-{$suffix}" : ''))->exists()) {
            $suffix++;
        }

        return $suffix;
    }

    private function statusMessage(Product $product, string $verb): string
    {
        return $product->status === Product::STATUS_PUBLISHED
            ? "{$verb} “{$product->name}” — published and live on the storefront."
            : "{$verb} “{$product->name}” — saved as draft (hidden from the storefront).";
    }
}
