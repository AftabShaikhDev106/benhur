<?php

namespace App\Services;

use App\Support\Money;

/**
 * Server-side order pricing. The single place that turns a merchandise
 * subtotal into shipping, tax and the payable total.
 *
 * Tax: GST treatment is an open owner decision (see IMPLEMENTATION_ROADMAP.md).
 * Until confirmed, listed prices are treated as final and no separate tax line
 * is charged — the former client-side 8 % estimate was removed, not guessed.
 */
class Pricing
{
    /** @return array{subtotal:int, shipping_fee:int, tax:int, discount_total:int, total:int} minor units */
    public static function totalsMinor(int $subtotalMinor): array
    {
        $settings = app(Catalogue::class)->settings();
        $threshold = Money::toMinor($settings['complimentaryShippingThreshold'] ?? 0);
        $fee = Money::toMinor($settings['standardShippingFee'] ?? 0);

        $shipping = $subtotalMinor === 0 || $subtotalMinor >= $threshold ? 0 : $fee;
        $tax = 0;
        $discount = 0;

        return [
            'subtotal' => $subtotalMinor,
            'shipping_fee' => $shipping,
            'tax' => $tax,
            'discount_total' => $discount,
            'total' => $subtotalMinor - $discount + $shipping + $tax,
        ];
    }

    /** Same as totalsMinor() but as DECIMAL strings, e.g. "12500.00". */
    public static function totals(int $subtotalMinor): array
    {
        return array_map(fn (int $v) => Money::toDecimal($v), self::totalsMinor($subtotalMinor));
    }
}
