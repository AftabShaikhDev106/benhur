<?php

namespace App\Services;

use App\Http\Resources\CollectionResource;
use App\Http\Resources\ProductResource;
use App\Models\Collection;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Read model for the storefront and atelier. The catalogue of a haute
 * parfumerie is small (tens of fragrances), so it is shared with every page
 * and cached; the cache is flushed whenever catalogue rows change.
 */
class Catalogue
{
    private const PUBLIC_KEY = 'catalogue:public';

    private const VERSION_KEY = 'catalogue:version';

    /** @return array{products: list<array>, collections: list<array>} */
    public function forStorefront(): array
    {
        // Keyed by version: a request that read pre-commit rows can only ever cache
        // them under a version that is already superseded. Old keys expire.
        return Cache::remember(self::PUBLIC_KEY.':'.$this->version(), now()->addDay(), function () {
            $products = Product::query()->published()
                ->with(['variants', 'collection'])
                ->orderByDesc('created_at')->orderBy('id')
                ->get()
                ->map(fn (Product $p) => ProductResource::forPublic($p)->resolve())
                ->values()->all();

            $collections = Collection::query()->published()->ordered()->get()
                ->map(fn ($c) => (new CollectionResource($c))->resolve())
                ->values()->all();

            return ['products' => $products, 'collections' => $collections];
        });
    }

    /** Full catalogue including drafts — only ever shared with admins. */
    public function forAdmin(): array
    {
        $products = Product::query()
            ->with(['variants', 'collection'])
            ->orderByDesc('created_at')->orderBy('id')
            ->get()
            ->map(fn (Product $p) => (new ProductResource($p))->resolve())
            ->values()->all();

        $collections = Collection::query()->ordered()->get()
            ->map(fn ($c) => (new CollectionResource($c))->resolve())
            ->values()->all();

        return ['products' => $products, 'collections' => $collections];
    }

    public function settings(): array
    {
        return Setting::getValue(Setting::STORE, config('storefront.defaults'));
    }

    public function homepage(): array
    {
        return Setting::getValue(Setting::HOMEPAGE, []);
    }

    /**
     * Opaque token that changes whenever the public catalogue may have changed.
     * Browsers keep the storefront catalogue between visits under this key
     * (Inertia once-prop) and receive it again only when the token moves.
     */
    public function version(): string
    {
        return Cache::rememberForever(self::VERSION_KEY, fn () => Str::random(16));
    }

    /**
     * Moves the catalogue to a new version once the current write commits (or
     * immediately outside a transaction). Deferring it keeps the cache write out
     * of checkout's transaction, where it would serialise concurrent orders on
     * the cache row, and guarantees the new version only ever sees committed rows.
     */
    public static function flush(): void
    {
        DB::afterCommit(fn () => Cache::forever(self::VERSION_KEY, Str::random(16)));
    }
}
