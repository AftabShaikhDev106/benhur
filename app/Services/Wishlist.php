<?php

namespace App\Services;

use App\Models\Product;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Contracts\Session\Session;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Saved fragrances, owned by a signed-in client or a guest token (Shopper).
 * Only ids of currently published products are ever exposed.
 */
class Wishlist
{
    public const MAX_ITEMS = 200;

    private Shopper $shopper;

    public function __construct(?User $user, Session $session)
    {
        $this->shopper = new Shopper($user, $session);
    }

    public static function for(?User $user, Session $session): self
    {
        return new self($user, $session);
    }

    private function query(): Builder
    {
        return $this->shopper->scope(WishlistItem::query());
    }

    /** @return list<int> product ids, most recently saved first */
    public function productIds(): array
    {
        return $this->query()->orderByDesc('id')->pluck('product_id')->map(fn ($id) => (int) $id)->all();
    }

    /** Ids for the frontend: published products only, as strings. */
    public function visibleIds(): array
    {
        return $this->query()
            ->whereHas('product', fn ($q) => $q->published())
            ->orderByDesc('id')->pluck('product_id')->map(fn ($id) => (string) $id)->all();
    }

    public function add(Product $product): void
    {
        if ($this->query()->count() >= self::MAX_ITEMS) {
            return;
        }
        DB::table('wishlist_items')->insertOrIgnore([
            $this->shopper->owner() + ['product_id' => $product->id, 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    public function remove(int $productId): void
    {
        $this->query()->where('product_id', $productId)->delete();
    }

    public function clear(): void
    {
        $this->query()->delete();
    }

    public static function mergeGuestInto(User $user, Session $session): void
    {
        $guest = new Shopper(null, $session);
        if ($guest->guestToken() === null) {
            return;
        }
        DB::transaction(function () use ($user, $session, $guest) {
            $ids = $guest->scope(WishlistItem::query())->orderBy('id')->pluck('product_id')->all();
            $wishlist = self::for($user, $session);
            // Oldest first, so the most recently saved guest item ends up on top.
            $products = Product::query()->published()->whereIn('id', $ids)->get()->keyBy('id');
            foreach ($ids as $id) {
                if ($product = $products->get($id)) {
                    $wishlist->add($product);
                }
            }
            $guest->scope(WishlistItem::query())->delete();
        });
    }
}
