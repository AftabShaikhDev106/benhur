<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Read-only inventory ledger. Stock is changed via checkout, cancellations and the product editor. */
class InventoryController extends Controller
{
    public function index(Request $request): Response
    {
        $variantFilter = $request->integer('variant') ?: null;

        $variants = ProductVariant::query()
            ->join('products', 'products.id', '=', 'product_variants.product_id')
            ->whereNull('products.deleted_at')
            ->orderBy('product_variants.stock')->orderBy('products.name')->orderBy('product_variants.position')
            ->get([
                'product_variants.id', 'product_variants.volume', 'product_variants.sku', 'product_variants.stock',
                'products.id as product_id', 'products.name as product_name', 'products.status as product_status',
            ])
            ->map(fn ($v) => [
                'id' => (string) $v->id,
                'productId' => (string) $v->product_id,
                'productName' => $v->product_name,
                'productStatus' => $v->product_status,
                'volume' => $v->volume,
                'sku' => $v->sku,
                'stock' => (int) $v->stock,
            ])->all();

        $movements = StockMovement::query()
            ->with(['variant.product' => fn ($q) => $q->withTrashed(), 'order:id,order_number', 'user:id,first_name,last_name'])
            ->when($variantFilter, fn ($q, $id) => $q->where('product_variant_id', $id))
            ->orderByDesc('id')->limit(100)->get()
            ->map(fn (StockMovement $m) => [
                'id' => (string) $m->id,
                'variantId' => (string) $m->product_variant_id,
                'label' => trim(($m->variant?->product?->name ?? 'Removed').' · '.($m->variant?->volume ?? '')),
                'sku' => $m->variant?->sku,
                'delta' => $m->delta,
                'stockAfter' => $m->stock_after,
                'reason' => $m->reason,
                'orderNumber' => $m->order?->order_number,
                'by' => $m->user ? trim($m->user->first_name.' '.$m->user->last_name) : ($m->reason === 'cancellation' ? 'System' : null),
                'note' => $m->note,
                'at' => $m->created_at?->toISOString(),
            ])->all();

        return Inertia::render('admin/AdminInventoryPage', [
            'variants' => $variants,
            'movements' => $movements,
            'variantFilter' => $variantFilter ? (string) $variantFilter : '',
        ]);
    }
}
