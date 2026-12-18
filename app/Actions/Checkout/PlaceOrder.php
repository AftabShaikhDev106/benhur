<?php

namespace App\Actions\Checkout;

use App\Exceptions\CheckoutException;
use App\Jobs\SendOrderConfirmation;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\InventoryLedger;
use App\Services\Pricing;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Turns a client's bag into an order, entirely on the server:
 *
 * 1. Locks the client's bag rows (serialises double-submits — the second
 *    request waits, then finds an empty bag) and the variant rows in id order
 *    (consistent lock order → no deadlocks between concurrent checkouts).
 * 2. Re-validates every line against live publication status and stock.
 * 3. Prices from the locked variant rows; shipping/tax via Pricing.
 * 4. Refuses if the total differs from what the client was shown.
 * 5. Writes the order + immutable line snapshots, decrements stock, empties
 *    the bag — all in one transaction.
 *
 * Payment is not taken here (provider not yet chosen): orders are created as
 * Pending / unpaid and the stock is held for them.
 */
class PlaceOrder
{
    /**
     * @param  array{fullName:string,line1:string,line2?:?string,city:string,state:string,postalCode:string,country:string,phone:string}  $address
     */
    public function handle(User $user, array $address, ?string $giftNote, string $expectedTotal): Order
    {
        return DB::transaction(function () use ($user, $address, $giftNote, $expectedTotal) {
            $lines = CartItem::query()->where('user_id', $user->id)
                ->orderBy('id')->lockForUpdate()->get(['id', 'product_variant_id', 'quantity']);

            if ($lines->isEmpty()) {
                throw new CheckoutException('Your bag is empty.');
            }

            $variants = ProductVariant::query()
                ->whereIn('id', $lines->pluck('product_variant_id'))
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $products = Product::withTrashed()
                ->whereIn('id', $variants->pluck('product_id'))->get()->keyBy('id');

            $subtotal = 0;
            $snapshots = [];
            foreach ($lines as $line) {
                $variant = $variants->get($line->product_variant_id);
                $product = $variant ? $products->get($variant->product_id) : null;

                if (! $variant || ! $product || $product->trashed() || $product->status !== Product::STATUS_PUBLISHED) {
                    throw new CheckoutException('A creation in your bag is no longer available. Please review your bag.');
                }
                if ($variant->stock < $line->quantity) {
                    throw new CheckoutException($variant->stock > 0
                        ? "Only {$variant->stock} of {$product->name} ({$variant->volume}) remain. Please adjust your bag."
                        : "{$product->name} ({$variant->volume}) has just sold out. Please review your bag.");
                }

                $unit = Money::toMinor((string) $variant->price);
                $lineTotal = $unit * $line->quantity;
                $subtotal += $lineTotal;
                $snapshots[] = [
                    'product_id' => $product->id,
                    'product_variant_id' => $variant->id,
                    'product_name' => $product->name,
                    'variant_volume' => $variant->volume,
                    'sku' => $variant->sku,
                    'unit_price' => Money::toDecimal($unit),
                    'quantity' => $line->quantity,
                    'line_total' => Money::toDecimal($lineTotal),
                    'image' => $product->main_image ?? '',
                ];
            }

            $totals = Pricing::totalsMinor($subtotal);
            if ($totals['total'] !== Money::toMinor($expectedTotal)) {
                throw new CheckoutException('Prices in your bag have changed since you opened checkout. Please review the updated total.');
            }

            $order = Order::create([
                'order_number' => $this->uniqueOrderNumber(),
                'user_id' => $user->id,
                'customer_name' => $user->fullName(),
                'customer_email' => $user->email,
                'status' => 'Pending',
                'payment_status' => 'unpaid',
                'currency' => 'INR',
                'subtotal' => Money::toDecimal($totals['subtotal']),
                'discount_total' => Money::toDecimal($totals['discount_total']),
                'shipping_fee' => Money::toDecimal($totals['shipping_fee']),
                'tax' => Money::toDecimal($totals['tax']),
                'total' => Money::toDecimal($totals['total']),
                'shipping_address' => $address,
                'gift_note' => $giftNote ?: null,
                'stock_reserved' => true,
            ]);
            $order->statusEvents()->create(['from_status' => null, 'to_status' => 'Pending', 'user_id' => $user->id, 'note' => 'Order placed at checkout']);
            $order->items()->createMany($snapshots);

            foreach ($snapshots as $snapshot) {
                // Guarded decrement: the CHECK (stock >= 0) constraint is the last line of defence.
                ProductVariant::whereKey($snapshot['product_variant_id'])->decrement('stock', $snapshot['quantity']);
                InventoryLedger::record($snapshot['product_variant_id'], -$snapshot['quantity'], 'sale', $order->id, $user->id);
            }
            \App\Services\Catalogue::flush();

            CartItem::query()->whereKey($lines->pluck('id'))->delete();

            // Queued only once this transaction commits; never for a rolled-back order.
            SendOrderConfirmation::dispatch($order->id)->afterCommit();

            return $order;
        });
    }

    /** Non-sequential, so order numbers can't be enumerated. e.g. MB-2026-7KQ4XD */
    private function uniqueOrderNumber(): string
    {
        $alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O/1/I
        do {
            $suffix = '';
            for ($i = 0; $i < 6; $i++) {
                $suffix .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $number = 'MB-'.now()->format('Y').'-'.$suffix;
        } while (Order::where('order_number', $number)->exists());

        return $number;
    }
}
