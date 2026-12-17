<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Models\ProductVariant;
use App\Services\Cart;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Bag mutations. Every endpoint redirects back; the refreshed bag reaches the
 * client through the shared `cart` Inertia prop. Clients only ever send a
 * variant id and a quantity — never a price.
 */
class CartController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'variantId' => ['required', 'integer', 'min:1'],
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:'.Cart::MAX_LINE_QUANTITY],
        ]);
        $variant = ProductVariant::with('product')->find($data['variantId']);
        $cart = $this->cart($request);

        if (! $variant || ! $cart->isPurchasable($variant)) {
            return back()->with('error', 'This flacon is not available at the moment.');
        }

        $requested = (int) ($data['quantity'] ?? 1);
        $before = $cart->lines()[$variant->id] ?? 0;
        $now = $cart->add($variant, $requested);

        if ($now !== null && $now < $before + $requested) {
            return back()->with('error', "Only {$variant->stock} of the {$variant->volume} flacon available — your bag holds {$now}.");
        }

        return back()->with('success', "{$variant->product->name} ({$variant->volume}) added to your bag.");
    }

    public function update(Request $request, int $variant): RedirectResponse
    {
        $data = $request->validate([
            'quantity' => ['required', 'integer', 'min:0', 'max:'.Cart::MAX_LINE_QUANTITY],
        ]);
        $model = ProductVariant::with('product')->find($variant);
        $cart = $this->cart($request);

        if (! $model) {
            $cart->remove($variant);

            return back();
        }

        $now = $cart->update($model, (int) $data['quantity']);
        if ($now > 0 && $now < (int) $data['quantity']) {
            return back()->with('error', "Only {$model->stock} of the {$model->volume} flacon available.");
        }

        return back();
    }

    public function destroy(Request $request, int $variant): RedirectResponse
    {
        $this->cart($request)->remove($variant);

        return back();
    }

    public function clear(Request $request): RedirectResponse
    {
        $this->cart($request)->clear();

        return back();
    }

    /**
     * One-time import of a Phase 1 bag kept in the browser's localStorage.
     * Accepts current variant ids or legacy (Phase 1) variant ids; quantities
     * are re-validated against live stock. Prices are ignored entirely.
     */
    public function import(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'max:50'],
            'items.*.variantId' => ['required', 'string', 'max:100'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:'.Cart::MAX_LINE_QUANTITY],
        ]);
        $cart = $this->cart($request);

        foreach ($data['items'] as $line) {
            $ref = $line['variantId'];
            $variant = ProductVariant::with('product')
                ->where('legacy_id', $ref)
                ->when(ctype_digit($ref), fn ($q) => $q->orWhere('id', (int) $ref))
                ->first();
            if ($variant && $cart->isPurchasable($variant)) {
                $cart->add($variant, (int) $line['quantity']);
            }
        }

        return back();
    }

    private function cart(Request $request): Cart
    {
        return Cart::for($request->user(), $request->session());
    }
}
