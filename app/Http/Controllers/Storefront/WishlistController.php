<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\Wishlist;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class WishlistController extends Controller
{
    /** Saves a published fragrance (idempotent). */
    public function store(Request $request, int $product): RedirectResponse
    {
        $model = Product::query()->published()->find($product);
        if (! $model) {
            return back()->with('error', 'This creation is not available.');
        }
        $this->wishlist($request)->add($model);

        return back();
    }

    public function destroy(Request $request, int $product): RedirectResponse
    {
        $this->wishlist($request)->remove($product);

        return back();
    }

    public function clear(Request $request): RedirectResponse
    {
        $this->wishlist($request)->clear();

        return back();
    }

    /** One-time import of a Phase 1 localStorage wishlist (current or legacy product ids). */
    public function import(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'productIds' => ['required', 'array', 'max:200'],
            'productIds.*' => ['required', 'string', 'max:100'],
        ]);
        $wishlist = $this->wishlist($request);
        $digits = array_map('intval', array_filter($data['productIds'], 'ctype_digit'));

        Product::query()->published()
            ->where(fn ($q) => $q->whereIn('legacy_id', $data['productIds'])->orWhereIn('id', $digits))
            ->get()
            ->each(fn (Product $p) => $wishlist->add($p));

        return back();
    }

    private function wishlist(Request $request): Wishlist
    {
        return Wishlist::for($request->user(), $request->session());
    }
}
