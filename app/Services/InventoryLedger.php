<?php

namespace App\Services;

use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;

/**
 * Records stock movements. Must be called inside the transaction that changed
 * the stock (callers hold the variant row lock), after the change, so
 * `stock_after` is the committed value.
 */
class InventoryLedger
{
    public static function record(int $variantId, int $delta, string $reason, ?int $orderId = null, ?int $userId = null, ?string $note = null): void
    {
        if ($delta === 0) {
            return;
        }
        $after = (int) DB::table('product_variants')->where('id', $variantId)->value('stock');

        StockMovement::create([
            'product_variant_id' => $variantId,
            'delta' => $delta,
            'stock_after' => $after,
            'reason' => $reason,
            'order_id' => $orderId,
            'user_id' => $userId,
            'note' => $note,
        ]);
    }
}
