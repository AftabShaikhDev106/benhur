<?php

namespace App\Actions\Orders;

use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Catalogue;
use App\Services\InventoryLedger;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The only way an order's status changes. Under a row lock on the order it
 * checks the transition against Order::TRANSITIONS, records an audit event and,
 * on cancellation, returns reserved stock exactly once.
 */
class ChangeOrderStatus
{
    private ?User $actor = null;

    public function handle(Order $order, string $to, ?User $actor, ?string $note = null): Order
    {
        $this->actor = $actor;

        return DB::transaction(function () use ($order, $to, $actor, $note) {
            /** @var Order $locked */
            $locked = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (! in_array($to, $locked->allowedTransitions(), true)) {
                throw ValidationException::withMessages([
                    'status' => "An order that is {$locked->status} cannot be moved to {$to}.",
                ]);
            }

            $from = $locked->status;
            $locked->status = $to;
            if ($to === 'Cancelled') {
                $locked->cancelled_at = now();
                $this->releaseStock($locked);
            }
            $locked->save();

            $locked->statusEvents()->create([
                'from_status' => $from,
                'to_status' => $to,
                'user_id' => $actor?->id,
                'note' => $note !== null && trim($note) !== '' ? trim($note) : null,
            ]);

            return $locked;
        });
    }

    /** Returns reserved units to their variants; no-op for legacy or already-released orders. */
    private function releaseStock(Order $order): void
    {
        if (! $order->stock_reserved || $order->stock_released_at !== null) {
            return;
        }
        $quantities = $order->items()->whereNotNull('product_variant_id')
            ->get(['product_variant_id', 'quantity'])
            ->groupBy('product_variant_id')
            ->map(fn ($rows) => (int) $rows->sum('quantity'))
            ->sortKeys();

        // Lock in id order, same as checkout, to avoid deadlocks.
        $existing = ProductVariant::whereIn('id', $quantities->keys())->orderBy('id')->lockForUpdate()->pluck('id');
        foreach ($existing as $variantId) {
            ProductVariant::whereKey($variantId)->increment('stock', $quantities[$variantId]);
            InventoryLedger::record((int) $variantId, $quantities[$variantId], 'cancellation', $order->id, $this->actor?->id);
        }
        $order->stock_released_at = now();
        Catalogue::flush();
    }
}
