<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\DB;

/**
 * Read-only integrity checks over orders and inventory. Reports problems; never
 * repairs them (a repair needs a human decision about which side is right).
 *
 * Each check returns rows of ['check', 'reference', 'detail'].
 */
class ConsistencyCheck
{
    public const CHECKS = [
        'line_totals' => 'Order line total ≠ unit price × quantity',
        'order_subtotals' => 'Order subtotal ≠ sum of its lines',
        'order_totals' => 'Order total ≠ subtotal − discount + shipping + tax',
        'orders_without_lines' => 'Order has no lines',
        'unknown_statuses' => 'Order status outside the known lifecycle',
        'unreleased_cancellations' => 'Cancelled checkout order still holds stock',
        'released_active_orders' => 'Stock returned for an order that is not cancelled',
        'ledger_drift' => 'Variant stock differs from its last ledger entry',
    ];

    /** @return list<array{check: string, reference: string, detail: string}> */
    public function run(): array
    {
        $issues = [];
        foreach (array_keys(self::CHECKS) as $check) {
            foreach ($this->{lcfirst(str_replace('_', '', ucwords($check, '_')))}() as [$reference, $detail]) {
                $issues[] = ['check' => $check, 'reference' => $reference, 'detail' => $detail];
            }
        }

        return $issues;
    }

    private function lineTotals(): iterable
    {
        return DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->whereRaw('oi.line_total <> oi.unit_price * oi.quantity')
            ->orderBy('oi.id')->get(['o.order_number', 'oi.sku', 'oi.unit_price', 'oi.quantity', 'oi.line_total'])
            ->map(fn ($r) => [$r->order_number, "{$r->sku}: {$r->unit_price} × {$r->quantity} ≠ {$r->line_total}"]);
    }

    private function orderSubtotals(): iterable
    {
        return DB::table('orders as o')
            ->joinSub(DB::table('order_items')->groupBy('order_id')->selectRaw('order_id, sum(line_total) as lines'), 'l', 'l.order_id', '=', 'o.id')
            ->whereRaw('o.subtotal <> l.lines')->orderBy('o.id')->get(['o.order_number', 'o.subtotal', 'l.lines'])
            ->map(fn ($r) => [$r->order_number, "subtotal {$r->subtotal}, lines {$r->lines}"]);
    }

    private function orderTotals(): iterable
    {
        return DB::table('orders')->whereRaw('total <> subtotal - discount_total + shipping_fee + tax')->orderBy('id')
            ->get(['order_number', 'subtotal', 'discount_total', 'shipping_fee', 'tax', 'total'])
            ->map(fn ($r) => [$r->order_number, "{$r->subtotal} − {$r->discount_total} + {$r->shipping_fee} + {$r->tax} ≠ {$r->total}"]);
    }

    private function ordersWithoutLines(): iterable
    {
        return DB::table('orders as o')->whereNotExists(fn ($q) => $q->from('order_items')->whereColumn('order_id', 'o.id'))
            ->orderBy('o.id')->pluck('o.order_number')->map(fn ($n) => [$n, 'no order_items rows']);
    }

    private function unknownStatuses(): iterable
    {
        return DB::table('orders')->whereNotIn('status', Order::STATUSES)->orderBy('id')->get(['order_number', 'status'])
            ->map(fn ($r) => [$r->order_number, "status “{$r->status}”"]);
    }

    private function unreleasedCancellations(): iterable
    {
        return DB::table('orders')->where('status', 'Cancelled')->where('stock_reserved', true)->whereNull('stock_released_at')
            ->orderBy('id')->pluck('order_number')->map(fn ($n) => [$n, 'cancelled, stock_reserved, stock_released_at empty']);
    }

    private function releasedActiveOrders(): iterable
    {
        return DB::table('orders')->where('status', '<>', 'Cancelled')->whereNotNull('stock_released_at')
            ->orderBy('id')->get(['order_number', 'status'])->map(fn ($r) => [$r->order_number, "status {$r->status} but stock_released_at set"]);
    }

    /** Only variants that have ledger entries can be checked (the ledger starts with its release, TD-030). */
    private function ledgerDrift(): iterable
    {
        $latest = DB::table('stock_movements')->selectRaw('distinct on (product_variant_id) product_variant_id, stock_after')
            ->orderBy('product_variant_id')->orderByDesc('id');

        return DB::table('product_variants as v')->joinSub($latest, 'm', 'm.product_variant_id', '=', 'v.id')
            ->whereColumn('v.stock', '<>', 'm.stock_after')->orderBy('v.id')->get(['v.sku', 'v.stock', 'm.stock_after'])
            ->map(fn ($r) => [$r->sku, "stock {$r->stock}, ledger says {$r->stock_after}"]);
    }
}
