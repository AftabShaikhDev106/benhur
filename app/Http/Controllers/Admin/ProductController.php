<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Catalogue\SaveProduct;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ProductRequest;
use App\Models\Product;
use App\Services\AuditTrail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Atelier product management. Route group is protected by the `admin` middleware. */
class ProductController extends Controller
{
    public function store(ProductRequest $request, SaveProduct $save, AuditTrail $audit): RedirectResponse
    {
        $product = DB::transaction(function () use ($request, $save, $audit) {
            $product = $save->handle($request->validated());
            $audit->record('product.created', $product, [], $product->name);

            return $product;
        });

        return redirect()->route('admin.products.edit', $product)
            ->with('success', $this->statusMessage($product, 'Created'));
    }

    public function update(ProductRequest $request, Product $product, SaveProduct $save, AuditTrail $audit): RedirectResponse
    {
        DB::transaction(function () use ($request, $product, $save, $audit) {
            $before = $product->auditSnapshot();
            $save->handle($request->validated(), $product);
            $after = $product->fresh()->auditSnapshot();
            if ($changes = AuditTrail::diff($before, $after)) {
                $audit->record('product.updated', $product, $changes, $product->name);
            }
        });

        return back()->with('success', $this->statusMessage($product, 'Saved'));
    }

    public function updateStatus(Request $request, Product $product, AuditTrail $audit): RedirectResponse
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

        DB::transaction(function () use ($product, $data, $audit) {
            $from = $product->status;
            $product->update(['status' => $data['status']]);
            if ($from !== $product->status) {
                $audit->record('product.status', $product, ['status' => ['from' => $from, 'to' => $product->status]], $product->name);
            }
        });

        return back()->with('success', $this->statusMessage($product, 'Updated'));
    }

    public function updateFlag(Request $request, Product $product, AuditTrail $audit): RedirectResponse
    {
        $data = $request->validate([
            'flag' => ['required', Rule::in(['featured', 'bestseller', 'newArrival'])],
            'value' => ['required', 'boolean'],
        ]);
        $column = Str::snake($data['flag']);
        DB::transaction(function () use ($product, $column, $data, $audit) {
            $from = (bool) $product->{$column};
            $product->update([$column => $data['value']]);
            if ($from !== (bool) $data['value']) {
                $audit->record('product.flag', $product, [$column => ['from' => $from, 'to' => (bool) $data['value']]], $product->name);
            }
        });

        return back();
    }

    /** Duplicates a fragrance as an unpublished draft with fresh slug/SKUs and zero stock. */
    public function duplicate(Product $product, AuditTrail $audit): RedirectResponse
    {
        $copy = DB::transaction(function () use ($product, $audit) {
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

            $audit->record('product.duplicated', $copy, ['source' => ['from' => null, 'to' => "#{$product->id} {$product->name}"]], $copy->name);

            return $copy;
        });

        return redirect()->route('admin.products.edit', $copy)
            ->with('success', "Duplicated as draft “{$copy->name}”. Stock starts at zero.");
    }

    /** Soft delete: the product disappears from the catalogue; order history keeps its snapshot. */
    public function destroy(Product $product, AuditTrail $audit): RedirectResponse
    {
        $name = $product->name;
        DB::transaction(function () use ($product, $audit) {
            $product->delete();
            $audit->record('product.deleted', $product, [], $product->name);
        });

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
