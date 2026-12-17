<?php

namespace App\Services;

use App\Http\Resources\ProductResource;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Support\Money;
use Illuminate\Contracts\Session\Session;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection as SupportCollection;
use Illuminate\Support\Facades\DB;

/**
 * The shopping bag. Lines are (variant, quantity) references only: names,
 * prices and stock are read live from the catalogue every time, so a bag can
 * never carry a stale or client-supplied price.
 *
 * Rows belong to a signed-in client or to a guest token (see Shopper); on
 * sign-in the guest bag is merged into the account bag (mergeGuestInto).
 */
class Cart
{
    /** Sanity cap per line, independent of stock. */
    public const MAX_LINE_QUANTITY = 99;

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
        return $this->shopper->scope(CartItem::query());
    }

    /** @return array<int, int> variant id => quantity, in insertion order */
    public function lines(): array
    {
        return $this->query()->orderBy('id')->pluck('quantity', 'product_variant_id')
            ->mapWithKeys(fn ($q, $v) => [(int) $v => (int) $q])->all();
    }

    /**
     * Adds to a line, clamping the resulting quantity to live stock.
     * Returns the quantity now in the bag, or null if the variant cannot be sold.
     */
    public function add(ProductVariant $variant, int $quantity): ?int
    {
        if (! $this->isPurchasable($variant)) {
            return null;
        }
        $current = $this->lines()[$variant->id] ?? 0;
        $next = $this->clamp($variant, $current + max(1, $quantity));
        $this->write($variant->id, $next);

        return $next;
    }

    /** Sets a line quantity (0 removes), clamped to live stock. */
    public function update(ProductVariant $variant, int $quantity): int
    {
        $lines = $this->lines();
        if ($quantity <= 0 || ! array_key_exists($variant->id, $lines)) {
            $this->remove($variant->id);

            return 0;
        }
        // An unavailable line can be reduced but never increased.
        $next = $this->isPurchasable($variant)
            ? $this->clamp($variant, $quantity)
            : min($quantity, $lines[$variant->id]);
        $this->write($variant->id, $next);

        return $next;
    }

    public function remove(int $variantId): void
    {
        $this->query()->where('product_variant_id', $variantId)->delete();
    }

    public function clear(): void
    {
        $this->query()->delete();
    }

    /**
     * Moves the guest bag into the user's bag. Quantities for the same variant
     * are added, then clamped to stock. Called on sign-in.
     */
    public static function mergeGuestInto(User $user, Session $session): void
    {
        $guest = new Shopper(null, $session);
        if ($guest->guestToken() === null) {
            return;
        }
        $guestLines = $guest->scope(CartItem::query())->pluck('quantity', 'product_variant_id')->all();
        if ($guestLines === []) {
            return;
        }

        DB::transaction(function () use ($user, $session, $guest, $guestLines) {
            $cart = self::for($user, $session);
            $variants = ProductVariant::with('product')->whereIn('id', array_keys($guestLines))->get();
            foreach ($variants as $variant) {
                $cart->add($variant, (int) $guestLines[$variant->id]);
            }
            $guest->scope(CartItem::query())->delete();
        });
    }

    /**
     * Serialises the bag for the frontend (`cart` shared prop). Lines whose
     * fragrance is unpublished, deleted or out of stock are kept and flagged so
     * the client can see why they cannot be ordered.
     */
    public function summary(): array
    {
        $lines = $this->lines();
        $variants = $this->loadVariants(array_keys($lines));

        $items = [];
        $subtotalMinor = 0;
        $count = 0;
        foreach ($lines as $variantId => $quantity) {
            $variant = $variants->get($variantId);
            if (! $variant) {
                continue;
            }
            $item = $this->presentLine($variant, $quantity);
            $items[] = $item;
            $count += $quantity;
            if ($item['isAvailable']) {
                $subtotalMinor += Money::toMinor((string) $variant->price) * $quantity;
            }
        }

        $totals = Pricing::totals($subtotalMinor);

        return [
            'items' => $items,
            'itemCount' => $count,
            'subtotal' => (float) $totals['subtotal'],
            'shippingFee' => (float) $totals['shipping_fee'],
            'tax' => (float) $totals['tax'],
            'total' => (float) $totals['total'],
            'hasUnavailableItems' => collect($items)->contains(fn ($i) => ! $i['isAvailable'] || $i['exceedsStock']),
        ];
    }

    /** @return SupportCollection<int, ProductVariant> keyed by id */
    public function loadVariants(array $ids): SupportCollection
    {
        if ($ids === []) {
            return collect();
        }

        return ProductVariant::query()
            ->with(['product' => fn ($q) => $q->withTrashed()->with('collection')])
            ->whereIn('id', $ids)->get()->keyBy('id');
    }

    public function isPurchasable(ProductVariant $variant): bool
    {
        $product = $variant->product;

        return $product !== null
            && ! $product->trashed()
            && $product->status === Product::STATUS_PUBLISHED
            && $variant->stock > 0;
    }

    private function presentLine(ProductVariant $variant, int $quantity): array
    {
        $product = $variant->product;
        $published = $product && ! $product->trashed() && $product->status === Product::STATUS_PUBLISHED;
        $collection = $product?->collection;
        $reason = null;
        if (! $published) {
            $reason = 'This creation is no longer in the active repertoire.';
        } elseif ($variant->stock <= 0) {
            $reason = "The {$variant->volume} flacon is currently sold out.";
        } elseif ($quantity > $variant->stock) {
            $reason = "Only {$variant->stock} available — please adjust the quantity.";
        }

        return [
            'productId' => (string) $variant->product_id,
            'variantId' => (string) $variant->id,
            'name' => $product?->name ?? 'Archived creation',
            'slug' => $product?->slug ?? '',
            'collectionName' => $collection && $collection->status === 'published'
                ? $collection->name : ProductResource::UNASSIGNED_COLLECTION_LABEL,
            'concentration' => $product?->concentration ?? '',
            'volume' => $variant->volume,
            'sku' => $variant->sku,
            'unitPrice' => (float) $variant->price,
            'quantity' => $quantity,
            'image' => $product?->main_image ?? '',
            'availableStock' => $published ? max(0, (int) $variant->stock) : 0,
            'isPublished' => $published,
            'isAvailable' => $published && $variant->stock > 0,
            'exceedsStock' => ! $published || $quantity > $variant->stock,
            'unavailableReason' => $reason,
        ];
    }

    private function clamp(ProductVariant $variant, int $quantity): int
    {
        return max(1, min($quantity, (int) $variant->stock, self::MAX_LINE_QUANTITY));
    }

    private function write(int $variantId, int $quantity): void
    {
        DB::table('cart_items')->upsert([
            $this->shopper->owner() + [
                'product_variant_id' => $variantId,
                'quantity' => $quantity,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ], $this->shopper->uniqueBy('product_variant_id'), ['quantity', 'updated_at']);
    }
}
